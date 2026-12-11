import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { mockAdminApi } from "@/lib/api/mock/provider";
import { requireAdminApi, runWithServerActor } from "@/lib/server/admin-gateway";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request, "canManageProducts");
  if ("errorResponse" in auth) return auth.errorResponse;
  const { id } = await context.params;
  const prod = await runWithServerActor(auth.user, () =>
    mockAdminApi.products.getById(id)
  );
  if (!prod) return NextResponse.json({ error: "Product not found" }, { status: 404 });
  return NextResponse.json(prod);
}

const ProductPatchSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("duplicate") }),
  z.object({ action: z.literal("archive"), reason: z.string().trim().min(2) }),
]);

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request, "canManageProducts");
  if ("errorResponse" in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  const parsed = ProductPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid product action." }, { status: 400 });
  }
  const { id } = await context.params;
  try {
    const res = await runWithServerActor(auth.user, () =>
      parsed.data.action === "duplicate"
        ? mockAdminApi.products.duplicate(id)
        : mockAdminApi.products.archive(id, parsed.data.reason)
    );
    return NextResponse.json(res);
  } catch (err) {
    const msg = (err as Error).message;
    const status = msg.toLowerCase().includes("not found") ? 404 : msg.toLowerCase().includes("permission") ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
