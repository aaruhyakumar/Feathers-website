import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";

export async function GET(request: NextRequest) {
  const orderNumber =
    request.nextUrl.searchParams.get("orderNumber")?.trim().toUpperCase() ?? "";
  const contact =
    request.nextUrl.searchParams.get("contact")?.trim().toLowerCase() ?? "";

  if (!orderNumber || !contact) {
    return NextResponse.json(
      { error: "Enter both Order Number and Email or Phone." },
      { status: 400 }
    );
  }

  await ensureDbReady();
  const db = getDb();

  const [order] = await db
    .select()
    .from(schema.orders)
    .where(eq(schema.orders.orderNumber, orderNumber))
    .limit(1);

  const emailMatches = order?.customerEmail.toLowerCase() === contact;
  const cleanPhone = order ? order.customerPhone.replace(/\D/g, "").slice(-10) : "";
  const cleanContact = contact.replace(/\D/g, "").slice(-10);
  const phoneMatches =
    cleanContact.length >= 10 &&
    cleanPhone.length >= 10 &&
    cleanPhone === cleanContact;

  if (!order || (!emailMatches && !phoneMatches)) {
    return NextResponse.json(
      { error: "No matching order found for those details." },
      { status: 404 }
    );
  }

  const [items, returns] = await Promise.all([
    db
      .select()
      .from(schema.orderItems)
      .where(eq(schema.orderItems.orderId, order.id)),
    db
      .select()
      .from(schema.returnRequests)
      .where(eq(schema.returnRequests.orderId, order.id)),
  ]);

  return NextResponse.json({
    order: {
      id: order.id,
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      status: order.status,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      subtotalPaise: order.subtotalPaise,
      gstPaise: order.gstPaise,
      shippingPaise: order.shippingPaise,
      discountPaise: order.discountPaise,
      totalPaise: order.totalPaise,
      billingInvoiceNumber: order.billingInvoiceNumber,
      billingInvoiceUrl: order.billingInvoiceUrl,
      courierName: order.courierName,
      trackingNumber: order.trackingNumber,
      createdAt: order.createdAt,
      shippingAddress: order.shippingAddress,
      items: items.map((i) => ({
        id: i.id,
        sku: i.sku,
        productName: i.productName,
        variantLabel: i.variantLabel,
        hsnCode: i.hsnCode,
        gstRateBps: i.gstRateBps,
        quantity: i.quantity,
        unitPricePaise: i.unitPricePaise,
        totalPaise: i.totalPaise,
      })),
      returns: returns.map((r) => ({
        id: r.id,
        status: r.status,
        reason: r.reason,
        refundAmountPaise: r.refundAmountPaise,
        createdAt: r.createdAt,
      })),
    },
  });
}
