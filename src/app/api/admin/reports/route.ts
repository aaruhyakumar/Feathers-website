import { NextResponse, type NextRequest } from "next/server";
import { mockAdminApi } from "@/lib/api/mock/provider";
import { requireAdminApi, runWithServerActor } from "@/lib/server/admin-gateway";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canViewReports");
  if ("errorResponse" in auth) return auth.errorResponse;
  const from = request.nextUrl.searchParams.get("from") || "2026-11-10";
  const to = request.nextUrl.searchParams.get("to") || "2026-12-12";
  const res = await runWithServerActor(auth.user, () =>
    mockAdminApi.reports.getSummary(from, to)
  );
  return NextResponse.json(res);
}
