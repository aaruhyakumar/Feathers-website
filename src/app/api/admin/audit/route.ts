import { NextResponse, type NextRequest } from "next/server";
import { mockAdminApi } from "@/lib/api/mock/provider";
import {
  parsePaginationQuery,
  requireAdminApi,
  runWithServerActor,
} from "@/lib/server/admin-gateway";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canViewSyncLogs");
  if ("errorResponse" in auth) return auth.errorResponse;
  const query = parsePaginationQuery(request);
  const res = await runWithServerActor(auth.user, () =>
    mockAdminApi.auditLogs.list(query)
  );
  return NextResponse.json(res);
}
