import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { mockAdminApi } from "@/lib/api/mock/provider";
import {
  parsePaginationQuery,
  requireAdminApi,
  runWithServerActor,
} from "@/lib/server/admin-gateway";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageCoupons");
  if ("errorResponse" in auth) return auth.errorResponse;
  const query = parsePaginationQuery(request);
  const res = await runWithServerActor(auth.user, () =>
    mockAdminApi.coupons.list(query)
  );
  return NextResponse.json(res);
}

const CouponUpsertSchema = z
  .object({
    id: z.string().optional(),
    code: z.string().trim().min(2),
    discountType: z.enum(["percent", "flat"]),
    discountValue: z.number().int().positive(),
    minOrderPaise: z.number().int().nonnegative(),
    categoryLimit: z.string().nullable(),
    usageLimit: z.number().int().positive().nullable(),
    isActive: z.boolean(),
    startsAt: z.string(),
    endsAt: z.string().nullable(),
  })
  .refine(
    (d) => d.discountType !== "percent" || d.discountValue <= 100,
    "Percentage discount cannot exceed 100%."
  );

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageCoupons");
  if ("errorResponse" in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  const parsed = CouponUpsertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid coupon payload." },
      { status: 400 }
    );
  }
  try {
    const res = await runWithServerActor(auth.user, () =>
      mockAdminApi.coupons.upsert(parsed.data)
    );
    return NextResponse.json(res);
  } catch (err) {
    const msg = (err as Error).message;
    const status = msg.toLowerCase().includes("permission") ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageCoupons");
  if ("errorResponse" in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  const parsed = z.object({ id: z.string() }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid coupon ID." }, { status: 400 });
  }
  try {
    const res = await runWithServerActor(auth.user, () =>
      mockAdminApi.coupons.toggleActive(parsed.data.id)
    );
    return NextResponse.json(res);
  } catch (err) {
    const msg = (err as Error).message;
    const status = msg.toLowerCase().includes("not found") ? 404 : msg.toLowerCase().includes("permission") ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
