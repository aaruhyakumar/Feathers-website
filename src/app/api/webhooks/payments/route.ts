import { createHmac, timingSafeEqual } from "crypto";
import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { recordAuditLog } from "@/lib/audit";
import { queueNotification } from "@/lib/notifications";
import { getWebhookSecret } from "@/lib/server/secret";

const WebhookSchema = z.object({
  event: z.enum(["payment.captured", "payment.failed"]),
  orderNumber: z.string().trim().min(1),
  paymentId: z.string().trim().min(3),
  amountPaise: z.number().int().positive().optional(),
});

function verifySignature(rawBody: string, headerSig: string | null): boolean {
  const secret = getWebhookSecret();
  if (!secret || !headerSig) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(headerSig);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Also supports a dev/sandbox gateway completion call when `x-feathers-sandbox: 1`
 * is sent in non-production environments; production requires valid HMAC signature.
 */
export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const sigHeader = request.headers.get("x-feathers-signature");
  const isSandboxDev =
    process.env.NODE_ENV !== "production" &&
    request.headers.get("x-feathers-sandbox") === "1";

  if (!isSandboxDev && !verifySignature(rawBody, sigHeader)) {
    return NextResponse.json(
      { error: "Invalid webhook signature" },
      { status: 401 }
    );
  }

  const parsed = WebhookSchema.safeParse(
    (() => {
      try {
        return JSON.parse(rawBody);
      } catch {
        return null;
      }
    })()
  );

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid webhook payload" },
      { status: 400 }
    );
  }

  await ensureDbReady();
  const db = getDb();
  const { event, orderNumber, paymentId, amountPaise } = parsed.data;

  const [order] = await db
    .select()
    .from(schema.orders)
    .where(eq(schema.orders.orderNumber, orderNumber))
    .limit(1);

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  // Idempotent duplicate webhook guard
  if (order.paymentGatewayRef === paymentId) {
    return NextResponse.json({ ok: true, deduplicated: true, order });
  }

  if (
    event === "payment.captured" &&
    amountPaise !== undefined &&
    amountPaise !== order.totalPaise
  ) {
    return NextResponse.json(
      { error: "Captured amount mismatch against server order total." },
      { status: 400 }
    );
  }

  const items = await db
    .select()
    .from(schema.orderItems)
    .where(eq(schema.orderItems.orderId, order.id));

  if (event === "payment.captured") {
    if (order.paymentStatus === "paid") {
      return NextResponse.json({ ok: true, deduplicated: true, order });
    }
    if (order.status !== "pending_payment") {
      return NextResponse.json(
        { error: "Order is no longer awaiting payment." },
        { status: 409 }
      );
    }

    const [settings] = await db
      .select()
      .from(schema.storeSettings)
      .where(eq(schema.storeSettings.id, 1))
      .limit(1);

    const billingSyncStatus =
      settings?.billingMode === "case_b_allocated"
        ? "manual_pending"
        : "pending";

    const updatedOrder = await db.transaction(async (tx) => {
      const [claimed] = await tx
        .update(schema.orders)
        .set({
          status: "paid",
          paymentStatus: "paid",
          paymentGatewayRef: paymentId,
          billingSyncStatus,
          reservedUntil: null,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(schema.orders.id, order.id),
            eq(schema.orders.status, "pending_payment")
          )
        )
        .returning();

      if (!claimed) return null;

      for (const item of items) {
        if (!item.variantId) continue;
        const [variant] = await tx
          .select()
          .from(schema.productVariants)
          .where(eq(schema.productVariants.id, item.variantId))
          .limit(1);
        if (!variant) continue;

        const nextReserved = Math.max(0, variant.reservedStock - item.quantity);
        const nextOnline = Math.max(0, variant.onlineAllocation - item.quantity);
        const nextPhysical = Math.max(0, variant.physicalStock - item.quantity);
        const nextAvailable = Math.max(
          0,
          nextOnline - variant.safetyBuffer - nextReserved
        );

        await tx
          .update(schema.productVariants)
          .set({
            reservedStock: nextReserved,
            onlineAllocation: nextOnline,
            physicalStock: nextPhysical,
            inStock: nextAvailable > 0,
            updatedAt: new Date(),
          })
          .where(eq(schema.productVariants.id, variant.id));

        await tx.insert(schema.stockMovements).values({
          variantId: variant.id,
          delta: -item.quantity,
          reason: "order_commit",
          referenceId: order.orderNumber,
          note: `Payment captured (${paymentId})`,
        });
      }

      return claimed;
    });

    if (!updatedOrder) {
      return NextResponse.json(
        { error: "Order state changed concurrently." },
        { status: 409 }
      );
    }

    await queueNotification({
      orderId: order.id,
      channel: "email",
      recipient: order.customerEmail,
      eventType: "payment_confirmed",
      subject: `Payment confirmed for ${order.orderNumber}`,
      body: `We received your payment (${paymentId}) of ₹${Math.round(
        order.totalPaise / 100
      ).toLocaleString("en-IN")}. Your gear is queued for packing.`,
    });

    await queueNotification({
      orderId: order.id,
      channel: "whatsapp",
      recipient: order.customerPhone,
      eventType: "payment_confirmed",
      subject: `Feathers Badminton · Order ${order.orderNumber} Confirmed`,
      body: `Order ${order.orderNumber} confirmed! We will send tracking as soon as it dispatches.`,
    });

    await recordAuditLog({
      actor: null,
      action: "webhook.payment_captured",
      entityType: "order",
      entityId: order.id,
      afterData: { orderNumber: order.orderNumber, paymentId },
    });

    return NextResponse.json({ ok: true, order: updatedOrder });
  }

  // payment.failed -> only transition orders still pending_payment
  if (order.status === "payment_failed") {
    return NextResponse.json({ ok: true, deduplicated: true, order });
  }
  if (order.status !== "pending_payment") {
    return NextResponse.json(
      { error: "Cannot mark non-pending order as payment_failed." },
      { status: 409 }
    );
  }

  const failedOrder = await db.transaction(async (tx) => {
    const [claimed] = await tx
      .update(schema.orders)
      .set({
        status: "payment_failed",
        paymentStatus: "failed",
        paymentGatewayRef: paymentId,
        reservedUntil: null,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(schema.orders.id, order.id),
          eq(schema.orders.status, "pending_payment")
        )
      )
      .returning();

    if (!claimed) return null;

    for (const item of items) {
      if (!item.variantId) continue;
      const [variant] = await tx
        .select()
        .from(schema.productVariants)
        .where(eq(schema.productVariants.id, item.variantId))
        .limit(1);
      if (!variant) continue;

      const nextReserved = Math.max(0, variant.reservedStock - item.quantity);
      const nextAvailable = Math.max(
        0,
        variant.onlineAllocation - variant.safetyBuffer - nextReserved
      );

      await tx
        .update(schema.productVariants)
        .set({
          reservedStock: nextReserved,
          inStock: nextAvailable > 0,
          updatedAt: new Date(),
        })
        .where(eq(schema.productVariants.id, variant.id));

      await tx.insert(schema.stockMovements).values({
        variantId: variant.id,
        delta: item.quantity,
        reason: "checkout_release",
        referenceId: order.orderNumber,
        note: `Payment failed (${paymentId}) — reservation released`,
      });
    }

    return claimed;
  });

  if (!failedOrder) {
    return NextResponse.json(
      { error: "Order state changed concurrently." },
      { status: 409 }
    );
  }

  await queueNotification({
    orderId: order.id,
    channel: "email",
    recipient: order.customerEmail,
    eventType: "payment_failed",
    subject: `Payment failed for ${order.orderNumber}`,
    body: `Your payment attempt for order ${order.orderNumber} did not complete. Your stock reservation has been released; visit Feathers Badminton to retry.`,
  });

  await recordAuditLog({
    actor: null,
    action: "webhook.payment_failed",
    entityType: "order",
    entityId: order.id,
    afterData: { orderNumber: order.orderNumber, paymentId },
  });

  return NextResponse.json({ ok: true, order: failedOrder });
}
