import { and, eq, lt } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { recordAuditLog } from "@/lib/audit";
import { queueNotification } from "@/lib/notifications";
import { requireAdminApi } from "@/lib/server/admin-gateway";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageOrders");
  if ("errorResponse" in auth) return auth.errorResponse;
  const actor = auth.user;

  await ensureDbReady();
  const db = getDb();

  const now = new Date();
  const expiredOrders = await db
    .select()
    .from(schema.orders)
    .where(
      and(
        eq(schema.orders.status, "pending_payment"),
        lt(schema.orders.reservedUntil, now)
      )
    );

  let releasedCount = 0;
  for (const order of expiredOrders) {
    // Only auto-expire prepaid abandoned checkouts (not COD)
    if (order.paymentMethod === "cod") continue;

    const items = await db
      .select()
      .from(schema.orderItems)
      .where(eq(schema.orderItems.orderId, order.id));

    for (const item of items) {
      if (!item.variantId) continue;
      const [variant] = await db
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
      await db
        .update(schema.productVariants)
        .set({
          reservedStock: nextReserved,
          inStock: nextAvailable > 0,
          updatedAt: now,
        })
        .where(eq(schema.productVariants.id, variant.id));

      await db.insert(schema.stockMovements).values({
        variantId: variant.id,
        delta: item.quantity,
        reason: "checkout_release",
        referenceId: order.orderNumber,
        actorUserId: UUID_RE.test(actor.id) ? actor.id : null,
        note: `15-min checkout reservation expired (${order.orderNumber})`,
      });
    }

    await db
      .update(schema.orders)
      .set({
        status: "payment_failed",
        paymentStatus: "failed",
        reservedUntil: null,
        updatedAt: now,
      })
      .where(eq(schema.orders.id, order.id));

    await queueNotification({
      orderId: order.id,
      channel: "email",
      recipient: order.customerEmail,
      eventType: "reservation_expired",
      subject: `Complete your order ${order.orderNumber}`,
      body: `Your checkout reservation for ${order.orderNumber} expired. Re-open Feathers Badminton to complete your purchase while stock remains.`,
    });

    releasedCount += 1;
  }

  // Reconciliation check: flag variants where onlineAllocation > physicalStock
  const variants = await db.select().from(schema.productVariants);
  const allocationMismatches = variants.filter(
    (v) => v.onlineAllocation > v.physicalStock
  );

  await recordAuditLog({
    actor,
    action: "jobs.sweep_reconcile",
    entityType: "system",
    entityId: "sweep",
    afterData: {
      releasedExpiredOrders: releasedCount,
      allocationMismatches: allocationMismatches.length,
    },
  });

  return NextResponse.json({
    releasedExpiredOrders: releasedCount,
    allocationMismatches: allocationMismatches.map((v) => ({
      sku: v.sku,
      physicalStock: v.physicalStock,
      onlineAllocation: v.onlineAllocation,
    })),
  });
}
