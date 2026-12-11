import { NextResponse, type NextRequest } from "next/server";
import { mockAdminApi } from "@/lib/api/mock/provider";
import { requireAdminApi, runWithServerActor } from "@/lib/server/admin-gateway";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canViewDashboard");
  if ("errorResponse" in auth) return auth.errorResponse;
  const q = request.nextUrl.searchParams.get("q") || "";
  try {
    const data = await runWithServerActor(auth.user, () =>
      mockAdminApi.shell.globalSearch(q)
    );
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 403 });
  }
}
