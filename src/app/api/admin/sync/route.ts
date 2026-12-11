import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { mockAdminApi } from "@/lib/api/mock/provider";
import { requireAdminApi, runWithServerActor } from "@/lib/server/admin-gateway";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canViewSyncLogs");
  if ("errorResponse" in auth) return auth.errorResponse;
  const jobs = await runWithServerActor(auth.user, () => mockAdminApi.sync.listJobs());
  return NextResponse.json(jobs);
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canViewSyncLogs");
  if ("errorResponse" in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  const parsed = z
    .union([
      z.object({ jobId: z.string() }),
      z.object({ retryAll: z.literal(true) }),
    ])
    .safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid sync action." }, { status: 400 });
  }
  const res = await runWithServerActor<unknown>(auth.user, () =>
    "jobId" in parsed.data
      ? mockAdminApi.sync.retryJob(parsed.data.jobId)
      : mockAdminApi.sync.retryAllFailed()
  );
  return NextResponse.json(res);
}
