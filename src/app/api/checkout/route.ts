import { createHmac, randomBytes } from "crypto";
import { and, eq, sql } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { recordAuditLog } from "@/lib/audit";
import { validateCouponForOrder } from "@/lib/coupons";
import { queueNotification } from "@/lib/notifications";
import { getWebhookSecret } from "@/lib/server/secret";

const CheckoutSchema = z.object({
  idempotencyKey: z.string().trim().min(6).max(128).optional(),
  customerName: z.string().trim().min(2),
  customerEmail: z.string().trim().email(),
  customerPhone: z.string().trim().min(8).max(20),
  paymentMethod: z.enum(["upi", "netbanking", "card", "cod"]),
  couponCode: z.string().trim().optional(),
  shippingAddress: z.object({
    fullName: z.string().trim().min(2),
    phone: z.string().trim().min(8).max(20),
    line1: z.string().trim().min(4),
    line2: z.string().trim().optional(),
    city: z.string().trim().min(2),
    state: z.string().trim().min(2),
    pincode: z.string().trim().regex(/^\d{6}$/, "Enter a valid 6-digit PIN code"),
    gstin: z.string().trim().optional(),
  }),
  items: z
    .array(
      z.object({
        sku: z.string().trim().optional(),
        slug: z.string().trim().optional(),
        colour: z.string().trim().optional(),
        size: z.string().trim().optional(),
        quantity: z.number().int().min(1).max(20),
      })
    )
    .min(1),
});

export function signWebhookPayload(rawBody: string): string {
  const secret = getWebhookSecret();
  if (!secret) {
    throw new Error("Payment webhook secret is not configured.");
  }
  return createHmac("sha256", secret).update(rawBody).digest("hex");
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = CheckoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid checkout details", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  await ensureDbReady();
  const db = getDb();
  const data = parsed.data;

  if (data.idempotencyKey) {
    const [existingOrder] = await db
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.idempotencyKey, data.idempotencyKey))
      .limit(1);
    if (existingOrder) {
      if (
        existingOrder.customerEmail.toLowerCase() !==
        data.customerEmail.toLowerCase()
      ) {
        return NextResponse.json(
          { error: "Idempotency key conflict." },
          { status: 409 }
        );
      }
      return NextResponse.json({ order: existingOrder, idempotent: true });
    }
  }

  const [settings] = await db
    .select()
    .from(schema.storeSettings)
    .where(eq(schema.storeSettings.id, 1))
    .limit(1);

  if (data.paymentMethod === "cod") {
    if (settings && !settings.codEnabled) {
      return NextResponse.json(
        { error: "Cash on Delivery is currently disabled by store policy." },
        { status: 400 }
      );
    }
    if (
      settings &&
      settings.codAllowedPincodes.length > 0 &&
      !settings.codAllowedPincodes.includes(data.shippingAddress.pincode)
    ) {
      return NextResponse.json(
        { error: `COD is not available for PIN ${data.shippingAddress.pincode}.` },
        { status: 400 }
      );
    }
  }

  let grossItemsTotalPaise = 0;
  let totalGstPaise = 0;
  const categories: string[] = [];

  const resolvedItems: Array<{
    variant: typeof schema.productVariants.$inferSelect;
    product: typeof schema.products.$inferSelect;
    quantity: number;
    lineTotalPaise: number;
    lineGstPaise: number;
  }> = [];

  for (const reqItem of data.items) {
    let variant: typeof schema.productVariants.$inferSelect | undefined;
    let product: typeof schema.products.$inferSelect | undefined;

    if (reqItem.sku) {
      const [v] = await db
        .select()
        .from(schema.productVariants)
        .where(eq(schema.productVariants.sku, reqItem.sku))
        .limit(1);
      variant = v;
      if (v) {
        const [p] = await db
          .select()
          .from(schema.products)
          .where(eq(schema.products.id, v.productId))
          .limit(1);
        product = p;
      }
    } else if (reqItem.slug) {
      const [p] = await db
        .select()
        .from(schema.products)
        .where(eq(schema.products.slug, reqItem.slug))
        .limit(1);
      product = p;
      if (p) {
        const vars = await db
          .select()
          .from(schema.productVariants)
          .where(eq(schema.productVariants.productId, p.id));
        variant =
          vars.find(
            (v) =>
              (!reqItem.colour || v.colourName === reqItem.colour) &&
              (!reqItem.size || v.sizeLabel === reqItem.size)
          ) ??
          vars.find((v) => !reqItem.size || v.sizeLabel === reqItem.size) ??
          vars[0];
      }
    }

    if (!variant || !product || product.status !== "published") {
      return NextResponse.json(
        {
          error: `Requested item (${reqItem.sku || reqItem.slug}) is unavailable.`,
        },
        { status: 404 }
      );
    }

    const availableOnline = Math.max(
      0,
      variant.onlineAllocation - variant.safetyBuffer - variant.reservedStock
    );
    if (availableOnline < reqItem.quantity) {
      return NextResponse.json(
        {
          error: `Insufficient stock for ${product.name} (${variant.title}). Available: ${availableOnline}.`,
        },
        { status: 409 }
      );
    }

    const lineTotalPaise = variant.pricePaise * reqItem.quantity;
    const lineGstPaise = Math.round(
      (lineTotalPaise * product.gstRateBps) / (10000 + product.gstRateBps)
    );

    grossItemsTotalPaise += lineTotalPaise;
    totalGstPaise += lineGstPaise;
    categories.push(product.category);

    resolvedItems.push({
      variant,
      product,
      quantity: reqItem.quantity,
      lineTotalPaise,
      lineGstPaise,
    });
  }

  let discountPaise = 0;
  let appliedCouponId: string | null = null;
  if (data.couponCode?.trim()) {
    const couponCheck = await validateCouponForOrder({
      code: data.couponCode,
      eligibleSubtotalPaise: grossItemsTotalPaise,
      categories,
      items: resolvedItems.map((i) => ({
        category: i.product.category,
        lineTotalPaise: i.lineTotalPaise,
      })),
    });
    if (!couponCheck.valid) {
      return NextResponse.json(
        { error: couponCheck.error || "Invalid coupon code" },
        { status: 400 }
      );
    }
    discountPaise = couponCheck.discountPaise;
    appliedCouponId = couponCheck.couponId ?? null;
  }

  const discountedItemsTotal = Math.max(0, grossItemsTotalPaise - discountPaise);
  const freeShippingThreshold =
    settings?.freeShippingThresholdPaise ?? 499900;
  const defaultShipping = settings?.defaultShippingPaise ?? 14900;
  const shippingPaise =
    discountedItemsTotal >= freeShippingThreshold ? 0 : defaultShipping;

  const adjustedGstPaise =
    grossItemsTotalPaise > 0
      ? Math.round((totalGstPaise * discountedItemsTotal) / grossItemsTotalPaise)
      : 0;
  const totalPaise = discountedItemsTotal + shippingPaise;
  const subtotalPaise = discountedItemsTotal - adjustedGstPaise;

  if (
    data.paymentMethod === "cod" &&
    settings &&
    settings.codMaxOrderPaise > 0 &&
    totalPaise > settings.codMaxOrderPaise
  ) {
    return NextResponse.json(
      {
        error: `COD orders are capped at ₹${(
          settings.codMaxOrderPaise / 100
        ).toLocaleString("en-IN")}. Please use UPI or Net Banking.`,
      },
      { status: 400 }
    );
  }

  const reservationMinutes = settings?.reservationMinutes ?? 15;
  const reservedUntil = new Date(Date.now() + reservationMinutes * 60 * 1000);
  const orderNumber = `FB-${new Date().getFullYear()}-${randomBytes(4)
    .toString("hex")
    .toUpperCase()}`;

  const billingSyncStatus =
    settings?.billingMode === "case_b_allocated"
      ? "manual_pending"
      : "pending";

  let createdOrder: typeof schema.orders.$inferSelect;
  try {
    createdOrder = await db.transaction(async (tx) => {
      for (const item of resolvedItems) {
        const updatedRows = await tx
          .update(schema.productVariants)
          .set({
            reservedStock: sql`${schema.productVariants.reservedStock} + ${item.quantity}`,
            inStock: sql`(${schema.productVariants.onlineAllocation} - ${schema.productVariants.safetyBuffer} - (${schema.productVariants.reservedStock} + ${item.quantity})) > 0`,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(schema.productVariants.id, item.variant.id),
              sql`(${schema.productVariants.onlineAllocation} - ${schema.productVariants.safetyBuffer} - ${schema.productVariants.reservedStock}) >= ${item.quantity}`
            )
          )
          .returning({ id: schema.productVariants.id });

        if (updatedRows.length === 0) {
          throw new Error(
            `CONFLICT:Just sold out: ${item.product.name} (${item.variant.title}) was claimed by another shopper.`
          );
        }
      }

      if (appliedCouponId) {
        const couponRows = await tx
          .update(schema.coupons)
          .set({ usageCount: sql`${schema.coupons.usageCount} + 1` })
          .where(
            and(
              eq(schema.coupons.id, appliedCouponId),
              sql`(${schema.coupons.maxUsageCount} IS NULL OR ${schema.coupons.usageCount} < ${schema.coupons.maxUsageCount})`
            )
          )
          .returning({ id: schema.coupons.id });
        if (couponRows.length === 0) {
          throw new Error("CONFLICT:Coupon usage limit reached.");
        }
      }

      const [insertedOrder] = await tx
        .insert(schema.orders)
        .values({
          orderNumber,
          idempotencyKey: data.idempotencyKey ?? null,
          customerName: data.customerName,
          customerEmail: data.customerEmail,
          customerPhone: data.customerPhone,
          shippingAddress: data.shippingAddress,
          billingAddress: data.shippingAddress,
          status: "pending_payment",
          paymentMethod: data.paymentMethod,
          paymentStatus: "pending",
          subtotalPaise,
          gstPaise: adjustedGstPaise,
          shippingPaise,
          discountPaise,
          totalPaise,
          billingSyncStatus,
          reservedUntil,
        })
        .returning();

      for (const item of resolvedItems) {
        await tx.insert(schema.orderItems).values({
          orderId: insertedOrder.id,
          variantId: item.variant.id,
          sku: item.variant.sku,
          productName: item.product.name,
          variantLabel: item.variant.title,
          hsnCode: item.product.hsnCode,
          gstRateBps: item.product.gstRateBps,
          quantity: item.quantity,
          unitPricePaise: item.variant.pricePaise,
          gstPaise: item.lineGstPaise,
          totalPaise: item.lineTotalPaise,
        });

        await tx.insert(schema.stockMovements).values({
          variantId: item.variant.id,
          delta: -item.quantity,
          reason: "checkout_reserve",
          referenceId: insertedOrder.orderNumber,
          note: `Reserved for ${reservationMinutes}m during checkout`,
        });
      }

      return insertedOrder;
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Checkout failed.";
    if (msg.startsWith("CONFLICT:")) {
      return NextResponse.json({ error: msg.slice("CONFLICT:".length) }, { status: 409 });
    }
    throw err;
  }

  await queueNotification({
    orderId: createdOrder.id,
    channel: "email",
    recipient: createdOrder.customerEmail,
    eventType: "order_placed",
    subject: `Order ${createdOrder.orderNumber} created`,
    body: `Hi ${createdOrder.customerName}, your order ${createdOrder.orderNumber} for ₹${Math.round(
      createdOrder.totalPaise / 100
    ).toLocaleString("en-IN")} has been created (${createdOrder.paymentMethod.toUpperCase()}).`,
  });

  await recordAuditLog({
    actor: null,
    action: "order.checkout_created",
    entityType: "order",
    entityId: createdOrder.id,
    afterData: {
      orderNumber: createdOrder.orderNumber,
      paymentMethod: createdOrder.paymentMethod,
      totalPaise: createdOrder.totalPaise,
      discountPaise,
    },
  });

  return NextResponse.json(
    {
      order: createdOrder,
      gatewayOrderId: `gw_${createdOrder.orderNumber}`,
    },
    { status: 201 }
  );
}
