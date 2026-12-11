import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { RoleSchema } from "@/lib/api/types";
import { mockAdminApi } from "@/lib/api/mock/provider";
import { requireAdminApi, runWithServerActor } from "@/lib/server/admin-gateway";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageStaff");
  if ("errorResponse" in auth) return auth.errorResponse;
  const res = await runWithServerActor(auth.user, () =>
    mockAdminApi.settings.listStaff()
  );
  return NextResponse.json(res);
}

const StaffUpsertSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2),
  email: z.string().trim().email(),
  phone: z.string().trim().min(5),
  role: RoleSchema,
  isActive: z.boolean(),
  twoFactorEnabled: z.boolean(),
});

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageStaff");
  if ("errorResponse" in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  const parsed = StaffUpsertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid staff payload." }, { status: 400 });
  }
  try {
    const res = await runWithServerActor(auth.user, () =>
      mockAdminApi.settings.upsertStaff(parsed.data)
    );
    return NextResponse.json(res);
  } catch (err) {
    const msg = (err as Error).message;
    const status = msg.toLowerCase().includes("permission") ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
