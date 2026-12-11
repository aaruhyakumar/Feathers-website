import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { queueNotification } from "@/lib/notifications";

const ReturnSchema = z.object({
  orderNumber: z.string().trim().min(3),
  contact: z.string().trim().min(4),
  reason: z.string().trim().min(5).max(400),
});

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = ReturnSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter order number, contact, and a return reason." },
      { status: 400 }
    );
  }

  await ensureDbReady();
  const db = getDb();
  const orderNum = parsed.data.orderNumber.toUpperCase();
  const contact = parsed.data.contact.toLowerCase();

  const [order] = await db
    .select()
    .from(schema.orders)
    .where(eq(schema.orders.orderNumber, orderNum))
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

  if (order.status !== "shipped" && order.status !== "delivered") {
    return NextResponse.json(
      { error: "Returns can only be requested once an order has shipped or been delivered." },
      { status: 400 }
    );
  }

  const existingReturns = await db
    .select()
    .from(schema.returnRequests)
    .where(eq(schema.returnRequests.orderId, order.id));
  if (existingReturns.some((r) => r.status !== "rejected")) {
    return NextResponse.json(
      { error: "A return request for this order is already in progress." },
      { status: 409 }
    );
  }

  const createdReturn = await db.transaction(async (tx) => {
    const [inserted] = await tx
      .insert(schema.returnRequests)
      .values({
        orderId: order.id,
        orderNumber: order.orderNumber,
        customerEmail: order.customerEmail,
        reason: parsed.data.reason,
        status: "requested",
        refundAmountPaise: order.totalPaise,
      })
      .returning();

    await tx
      .update(schema.orders)
      .set({ status: "return_requested", updatedAt: new Date() })
      .where(eq(schema.orders.id, order.id));

    return inserted;
  });

  await queueNotification({
    orderId: order.id,
    channel: "email",
    recipient: order.customerEmail,
    eventType: "return_requested",
    subject: `Return request received for ${order.orderNumber}`,
    body: `We received your return request for ${order.orderNumber}. Our team will review and schedule pickup shortly.`,
  });

  return NextResponse.json({ returnRequest: createdReturn }, { status: 201 });
}
