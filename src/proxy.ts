import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { getRuntimeSecretKey } from "@/lib/server/secret";

const SESSION_COOKIE_NAME = "feathers_session";
const ADMIN_ROLES = new Set(["owner", "manager", "staff", "viewer"]);

async function hasValidAdminCookie(request: NextRequest): Promise<boolean> {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, getRuntimeSecretKey());
    return (
      typeof payload.role === "string" &&
      ADMIN_ROLES.has(payload.role) &&
      typeof payload.jti === "string" &&
      payload.jti.length > 0
    );
  } catch {
    return false;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/admin/login") {
    return NextResponse.next();
  }

  // Signed invoice PDF downloads authenticate via HMAC signature + expiry in the route handler
  if (/^\/api\/admin\/invoices\/[^/]+\/pdf$/.test(pathname)) {
    return NextResponse.next();
  }

  if (
    process.env.NEXT_PUBLIC_ADMIN_API_MODE === "mock" &&
    !pathname.startsWith("/api/admin")
  ) {
    return NextResponse.next();
  }

  const authorized = await hasValidAdminCookie(request);
  if (authorized) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/admin")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const loginUrl = new URL("/admin/login", request.url);
  loginUrl.searchParams.set("next", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
