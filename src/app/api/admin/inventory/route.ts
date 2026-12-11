import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { mockAdminApi } from "@/lib/api/mock/provider";
import {
  parsePaginationQuery,
  requireAdminApi,
  runWithServerActor,
} from "@/lib/server/admin-gateway";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canAdjustStock");
  if ("errorResponse" in auth) return auth.errorResponse;

  if (request.nextUrl.searchParams.get("movements") === "1") {
    const variantId = request.nextUrl.searchParams.get("variantId") || undefined;
    const movs = await runWithServerActor(auth.user, () =>
      mockAdminApi.inventory.listMovements(variantId)
    );
    return NextResponse.json(movs);
  }

  const query = parsePaginationQuery(request);
  const res = await runWithServerActor(auth.user, () =>
    mockAdminApi.inventory.listVariants(query)
  );
  return NextResponse.json(res);
}

const InventoryPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("adjust"),
    variantId: z.string(),
    mode: z.enum(["add", "remove", "set"]),
    quantity: z.number().int().nonnegative(),
    reason: z.enum(["damage", "loss", "count_correction", "supplier_return"]),
    note: z.string().trim().min(1),
  }),
  z.object({
    action: z.literal("stockTake"),
    entries: z.array(z.object({ variantId: z.string(), countedQty: z.number().int().nonnegative() })).min(1),
    note: z.string().trim().min(1),
  }),
]);

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canAdjustStock");
  if ("errorResponse" in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  const parsed = InventoryPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid inventory request." }, { status: 400 });
  }
  try {
    const res = await runWithServerActor<unknown>(auth.user, () =>
      parsed.data.action === "adjust"
        ? mockAdminApi.inventory.adjustStock(parsed.data)
        : mockAdminApi.inventory.applyStockTake(parsed.data.entries, parsed.data.note)
    );
    return NextResponse.json(res);
  } catch (err) {
    const msg = (err as Error).message;
    const status = msg.toLowerCase().includes("not found") ? 404 : msg.toLowerCase().includes("permission") ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
