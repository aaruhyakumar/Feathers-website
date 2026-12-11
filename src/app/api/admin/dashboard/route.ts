import { NextResponse, type NextRequest } from "next/server";
import type { DashboardChartRange } from "@/lib/api/types";
import { mockAdminApi } from "@/lib/api/mock/provider";
import { requireAdminApi, runWithServerActor } from "@/lib/server/admin-gateway";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canViewDashboard");
  if ("errorResponse" in auth) return auth.errorResponse;
  const raw = request.nextUrl.searchParams.get("range");
  const range: DashboardChartRange =
    raw === "day" || raw === "month" ? raw : "week";
  const data = await runWithServerActor(auth.user, () =>
    mockAdminApi.dashboard.getSummary(range)
  );
  return NextResponse.json(data);
}
