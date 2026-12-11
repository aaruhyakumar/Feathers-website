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
  const res = await runWithServerActor(auth.user, () =>
    mockAdminApi.returns.list(query)
  );
  return NextResponse.json(res);
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageOrders");
  if ("errorResponse" in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  const parsed = z
    .object({
      id: z.string(),
      nextStatus: z.enum(["approved", "received", "refunded"]),
      restock: z.boolean(),
    })
    .safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid return transition." }, { status: 400 });
  }
  try {
    const res = await runWithServerActor(auth.user, () =>
      mockAdminApi.returns.advanceStatus(
        parsed.data.id,
        parsed.data.nextStatus,
        parsed.data.restock
      )
    );
    return NextResponse.json(res);
  } catch (err) {
    const msg = (err as Error).message;
    const status = msg.toLowerCase().includes("not found") ? 404 : msg.toLowerCase().includes("permission") || msg.toLowerCase().includes("limit") ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
