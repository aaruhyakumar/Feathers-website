import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { LoginFormSchema } from "@/lib/api/types";
import { mockAdminApi } from "@/lib/api/mock/provider";
import {
  ADMIN_COOKIE_NAME,
  assertSameOrigin,
  checkLoginIpRateLimit,
  getClientIp,
  signAdminSessionCookie,
} from "@/lib/server/admin-gateway";

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const ip = getClientIp(request);
  if (!checkLoginIpRateLimit(ip)) {
    return NextResponse.json(
      { error: "Too many login attempts from this network. Try again in 1 minute." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = LoginFormSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Enter valid credentials." },
      { status: 400 }
    );
  }

  try {
    const session = await mockAdminApi.auth.login(parsed.data);
    const { token, expiresAt } = await signAdminSessionCookie(session.user);
    const isHttps =
      request.headers.get("x-forwarded-proto") === "https" ||
      request.nextUrl.protocol === "https:";

    const response = NextResponse.json({
      user: session.user,
      expiresAt: expiresAt.toISOString(),
    });
    response.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      expires: expiresAt,
    });
    return response;
  } catch (err) {
    const e = err as Error & { requiresTwoFactor?: boolean };
    const status = e.requiresTwoFactor
      ? 403
      : e.message.toLowerCase().includes("locked")
      ? 423
      : 401;
    return NextResponse.json(
      { error: e.message, requiresTwoFactor: Boolean(e.requiresTwoFactor) },
      { status }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const ip = getClientIp(request);
  if (!checkLoginIpRateLimit(ip)) {
    return NextResponse.json(
      { error: "Too many password reset requests. Try again in 1 minute." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = z.object({ email: z.string().email() }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Valid email required." }, { status: 400 });
  }
  const res = await mockAdminApi.auth.forgotPassword(parsed.data.email);
  return NextResponse.json(res);
}
