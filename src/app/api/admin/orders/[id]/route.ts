import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ROLE_PERMISSIONS } from "@/config/admin";
import { mockAdminApi } from "@/lib/api/mock/provider";
import { requireAdminApi, runWithServerActor } from "@/lib/server/admin-gateway";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request, "canManageOrders");
  if ("errorResponse" in auth) return auth.errorResponse;
  const { id } = await context.params;
  if (request.nextUrl.searchParams.get("notifications") === "1") {
    const logs = await runWithServerActor(auth.user, () =>
      mockAdminApi.orders.getNotifications(id)
    );
    return NextResponse.json(logs);
  }
  const order = await runWithServerActor(auth.user, () =>
    mockAdminApi.orders.getById(id)
  );
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  return NextResponse.json(order);
}

const OrderActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("confirm") }),
  z.object({ action: z.literal("pack"), scannedSkus: z.array(z.string()).min(1) }),
  z.object({ action: z.literal("createLabel"), courier: z.string().min(1) }),
  z.object({
    action: z.literal("markShipped"),
    courier: z.string().min(1),
    trackingNumber: z.string().min(2),
  }),
  z.object({ action: z.literal("markDelivered") }),
  z.object({ action: z.literal("markCodCollected") }),
  z.object({ action: z.literal("cancel"), reason: z.string().trim().min(2) }),
  z.object({
    action: z.literal("refund"),
    amountPaise: z.number().int().positive(),
    reason: z.string().trim().min(2),
  }),
  z.object({ action: z.literal("requestReturn"), reason: z.string().trim().min(2) }),
  z.object({ action: z.literal("addNote"), note: z.string().trim().min(1) }),
  z.object({ action: z.literal("resendInvoice") }),
  z.object({
    action: z.literal("resendNotification"),
    channel: z.enum(["email", "sms", "whatsapp"]),
  }),
]);

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request);
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = OrderActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid order action." },
      { status: 400 }
    );
  }
  const requiredPerm =
    parsed.data.action === "refund"
      ? "canRefund"
      : parsed.data.action === "pack" || parsed.data.action === "createLabel"
      ? "canPackOrders"
      : "canManageOrders";

  if (!ROLE_PERMISSIONS[auth.user.role][requiredPerm]) {
    return NextResponse.json(
      { error: `Forbidden: insufficient permissions (${requiredPerm}).` },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  try {
    const result = await runWithServerActor(auth.user, async () => {
      const a = parsed.data;
      switch (a.action) {
        case "confirm":
          return mockAdminApi.orders.confirm(id);
        case "pack":
          return mockAdminApi.orders.pack(id, a.scannedSkus);
        case "createLabel":
          return mockAdminApi.orders.createLabel(id, a.courier);
        case "markShipped":
          return mockAdminApi.orders.markShipped(id, a.courier, a.trackingNumber);
        case "markDelivered":
          return mockAdminApi.orders.markDelivered(id);
        case "markCodCollected":
          return mockAdminApi.orders.markCodCollected(id);
        case "cancel":
          return mockAdminApi.orders.cancel(id, a.reason);
        case "refund":
          return mockAdminApi.orders.refund(id, a.amountPaise, a.reason);
        case "requestReturn":
          return mockAdminApi.orders.requestReturn(id, a.reason);
        case "addNote":
          return mockAdminApi.orders.addNote(id, a.note);
        case "resendInvoice":
          return mockAdminApi.orders.resendInvoice(id);
        case "resendNotification":
          return mockAdminApi.orders.resendNotification(id, a.channel);
      }
    });
    return NextResponse.json(result);
  } catch (err) {
    const msg = (err as Error).message;
    const status = msg.toLowerCase().includes("permission") || msg.toLowerCase().includes("limit") ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
