import { desc } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { csvCell } from "@/lib/security/sanitize";
import { requireAdminApi } from "@/lib/server/admin-gateway";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageOrders");
  if ("errorResponse" in auth) return auth.errorResponse;

  await ensureDbReady();
  const db = getDb();

  const [orders, items] = await Promise.all([
    db.select().from(schema.orders).orderBy(desc(schema.orders.createdAt)),
    db.select().from(schema.orderItems),
  ]);

  const itemsByOrder = new Map<string, typeof items>();
  for (const item of items) {
    const arr = itemsByOrder.get(item.orderId) ?? [];
    arr.push(item);
    itemsByOrder.set(item.orderId, arr);
  }

  const lines = [
    [
      "order_number",
      "date",
      "customer_name",
      "phone",
      "email",
      "city",
      "pincode",
      "gstin",
      "payment_method",
      "payment_status",
      "sku",
      "item_name",
      "hsn",
      "gst_pct",
      "qty",
      "line_total_inr",
      "invoice_number",
    ].join(","),
  ];

  for (const o of orders) {
    if (o.status === "cancelled" || o.status === "payment_failed") continue;
    const oItems = itemsByOrder.get(o.id) ?? [];
    for (const item of oItems) {
      lines.push(
        [
          o.orderNumber,
          o.createdAt.toISOString().slice(0, 10),
          o.customerName,
          o.customerPhone,
          o.customerEmail,
          o.shippingAddress.city,
          o.shippingAddress.pincode,
          o.shippingAddress.gstin ?? "",
          o.paymentMethod,
          o.paymentStatus,
          item.sku,
          item.productName,
          item.hsnCode,
          Math.round(item.gstRateBps / 100),
          item.quantity,
          (item.totalPaise / 100).toFixed(2),
          o.billingInvoiceNumber ?? "",
        ]
          .map(csvCell)
          .join(",")
      );
    }
  }

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="feathers-billing-export.csv"',
    },
  });
}
