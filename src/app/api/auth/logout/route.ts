import { NextResponse, type NextRequest } from "next/server";
import { mockAdminApi } from "@/lib/api/mock/provider";
import {
  ADMIN_COOKIE_NAME,
  assertSameOrigin,
  revokeServerSession,
} from "@/lib/server/admin-gateway";

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  await revokeServerSession();
  await mockAdminApi.auth.logout();

  const isHttps =
    request.headers.get("x-forwarded-proto") === "https" ||
    request.nextUrl.protocol === "https:";

  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 0,
  });
  return response;
}
