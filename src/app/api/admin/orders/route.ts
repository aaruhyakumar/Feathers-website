import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { mockAdminApi } from "@/lib/api/mock/provider";
import {
  parsePaginationQuery,
  requireAdminApi,
  runWithServerActor,
} from "@/lib/server/admin-gateway";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageOrders");
  if ("errorResponse" in auth) return auth.errorResponse;
  const query = parsePaginationQuery(request);
  const data = await runWithServerActor(auth.user, () =>
    mockAdminApi.orders.list(query)
  );
  return NextResponse.json(data);
}

const BulkOrderSchema = z.object({
  action: z.literal("bulkMarkPacked"),
  ids: z.array(z.string()).min(1),
});

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminApi(request, "canPackOrders");
  if ("errorResponse" in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  const parsed = BulkOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid bulk action payload." }, { status: 400 });
  }
  const res = await runWithServerActor(auth.user, () =>
    mockAdminApi.orders.bulkMarkPacked(parsed.data.ids)
  );
  return NextResponse.json(res);
}
