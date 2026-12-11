import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ROLE_PERMISSIONS } from "@/config/admin";
import { ImportRowSchema } from "@/lib/domain/import-csv";
import { mockAdminApi } from "@/lib/api/mock/provider";
import { requireAdminApi, runWithServerActor } from "@/lib/server/admin-gateway";

const BulkSchema = z.object({
  productIds: z.array(z.string()).min(1),
  action: z.enum(["publish", "draft", "archive", "price_percent", "stock_delta", "category"]),
  value: z.union([z.string(), z.number()]).optional(),
  reason: z.string().trim().min(1),
});

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageProducts");
  if ("errorResponse" in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  const parsed = BulkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid bulk update." }, { status: 400 });
  }
  if (
    parsed.data.action === "price_percent" &&
    !ROLE_PERMISSIONS[auth.user.role].canEditPrices
  ) {
    return NextResponse.json(
      { error: "Forbidden: insufficient permissions to edit prices." },
      { status: 403 }
    );
  }

  try {
    const res = await runWithServerActor(auth.user, () =>
      mockAdminApi.products.bulkUpdate(parsed.data)
    );
    return NextResponse.json(res);
  } catch (err) {
    const msg = (err as Error).message;
    const status = msg.toLowerCase().includes("permission") ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}

const ImportBodySchema = z.object({
  rows: z.array(ImportRowSchema).min(1),
});

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageProducts");
  if ("errorResponse" in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  const parsed = ImportBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid import rows." }, { status: 400 });
  }
  try {
    const res = await runWithServerActor(auth.user, () =>
      mockAdminApi.products.importRows(parsed.data.rows)
    );
    return NextResponse.json(res);
  } catch (err) {
    const msg = (err as Error).message;
    const status = msg.toLowerCase().includes("permission") ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
