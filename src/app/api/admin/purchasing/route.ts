import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { mockAdminApi } from "@/lib/api/mock/provider";
import {
  parsePaginationQuery,
  requireAdminApi,
  runWithServerActor,
} from "@/lib/server/admin-gateway";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManagePurchasing");
  if ("errorResponse" in auth) return auth.errorResponse;
  const kind = request.nextUrl.searchParams.get("kind") || "pos";
  const query = parsePaginationQuery(request);
  const data = await runWithServerActor<unknown>(auth.user, () =>
    kind === "suppliers"
      ? mockAdminApi.purchasing.listSuppliers()
      : mockAdminApi.purchasing.listPurchaseOrders(query)
  );
  return NextResponse.json(data);
}

const PurchasingPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("createSupplier"),
    name: z.string().min(2),
    gstin: z.string().min(10),
    phone: z.string().min(5),
    email: z.string().email(),
    city: z.string().min(2),
  }),
  z.object({
    action: z.literal("createPo"),
    supplierId: z.string(),
    items: z
      .array(
        z.object({
          variantId: z.string(),
          quantity: z.number().int().positive(),
          unitCostPaise: z.number().int().nonnegative(),
        })
      )
      .min(1),
  }),
  z.object({
    action: z.literal("receive"),
    poId: z.string(),
    supplierInvoiceNo: z.string().min(2),
    supplierGstin: z.string().min(10),
  }),
]);

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManagePurchasing");
  if ("errorResponse" in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  const parsed = PurchasingPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid purchasing payload." }, { status: 400 });
  }
  const res = await runWithServerActor<unknown>(auth.user, () => {
    const d = parsed.data;
    if (d.action === "createSupplier") return mockAdminApi.purchasing.createSupplier(d);
    if (d.action === "createPo") return mockAdminApi.purchasing.createPurchaseOrder(d);
    return mockAdminApi.purchasing.receiveGoods(d.poId, d.supplierInvoiceNo, d.supplierGstin);
  });
  return NextResponse.json(res);
}
