import { AsyncLocalStorage } from "node:async_hooks";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { SignJWT, jwtVerify } from "jose";
import {
  ADMIN_SESSION_CONFIG,
  ROLE_PERMISSIONS,
  type AdminRole,
  type RolePermissionSet,
} from "@/config/admin";
import type { User } from "@/lib/api/types";
import { getMockStore } from "@/lib/api/mock/seed";
import { getRuntimeSecret, getRuntimeSecretKey } from "@/lib/server/secret";

export const ADMIN_COOKIE_NAME = "feathers_session";

interface ServerSessionEntry {
  userId: string;
  expiresAt: number;
  lastActivityAt: number;
}

const actorStorage = new AsyncLocalStorage<User>();
const g = globalThis as unknown as {
  __feathersGetServerActor?: () => User | null;
  __feathersIpRateMap?: Map<string, number[]>;
  __feathersSessionMap?: Map<string, ServerSessionEntry>;
};
g.__feathersGetServerActor = () => actorStorage.getStore() ?? null;

function getSessionMap(): Map<string, ServerSessionEntry> {
  if (!g.__feathersSessionMap) {
    g.__feathersSessionMap = new Map();
  }
  return g.__feathersSessionMap;
}

export function runWithServerActor<T>(actor: User, fn: () => Promise<T>): Promise<T> {
  return actorStorage.run(actor, fn);
}

/**
 * Extracts best-effort client IP without trusting spoofable leftmost X-Forwarded-For values.
 */
export function getClientIp(request: NextRequest): string {
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const parts = xff
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }
  return "local";
}

/**
 * Verifies same-origin for CSRF protection on state-changing requests (POST/PATCH/DELETE).
 */
export function assertSameOrigin(request: NextRequest): NextResponse | null {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite.toLowerCase() === "cross-site") {
    return NextResponse.json(
      { error: "Forbidden: cross-site request rejected (CSRF check)." },
      { status: 403 }
    );
  }

  const origin = request.headers.get("origin");
  if (!origin) return null;
  try {
    const originHost = new URL(origin).host;
    const reqHost = request.headers.get("host") || request.nextUrl.host;
    if (reqHost && originHost !== reqHost) {
      return NextResponse.json(
        { error: "Forbidden: cross-origin request rejected (CSRF check)." },
        { status: 403 }
      );
    }
  } catch {
    return NextResponse.json({ error: "Invalid Origin header." }, { status: 403 });
  }
  return null;
}

/**
 * Sliding-window IP rate limit with expired entry cleanup to prevent unbounded growth.
 */
export function checkLoginIpRateLimit(ip: string): boolean {
  if (!g.__feathersIpRateMap) g.__feathersIpRateMap = new Map();
  const now = Date.now();
  const windowMs = 60_000;
  const maxPerMin = 25;

  if (g.__feathersIpRateMap.size > 500) {
    for (const [key, timestamps] of g.__feathersIpRateMap.entries()) {
      const fresh = timestamps.filter((ts) => now - ts < windowMs);
      if (fresh.length === 0) g.__feathersIpRateMap.delete(key);
      else g.__feathersIpRateMap.set(key, fresh);
    }
  }

  const list = (g.__feathersIpRateMap.get(ip) ?? []).filter((ts) => now - ts < windowMs);
  if (list.length >= maxPerMin) {
    g.__feathersIpRateMap.set(ip, list);
    return false;
  }
  list.push(now);
  g.__feathersIpRateMap.set(ip, list);
  return true;
}

export async function signAdminSessionCookie(user: User): Promise<{
  token: string;
  expiresAt: Date;
}> {
  const now = Date.now();
  const jti = randomUUID();
  const expiresAt = new Date(now + ADMIN_SESSION_CONFIG.inactivityTimeoutMs * 24);
  const sessions = getSessionMap();
  sessions.set(jti, {
    userId: user.id,
    expiresAt: expiresAt.getTime(),
    lastActivityAt: now,
  });

  const token = await new SignJWT({
    sub: user.id,
    role: user.role,
    email: user.email,
    name: user.name,
    jti,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expiresAt)
    .sign(getRuntimeSecretKey());
  return { token, expiresAt };
}

export async function revokeServerSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  if (!token) return;
  try {
    const { payload } = await jwtVerify(token, getRuntimeSecretKey());
    if (typeof payload.jti === "string") {
      getSessionMap().delete(payload.jti);
    }
  } catch {
    // Ignore expired/invalid cookie during logout
  }
}

export async function getServerSessionUser(): Promise<{
  user: User;
  expiresAt: string;
} | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getRuntimeSecretKey());
    const userId = String(payload.sub || "");
    const jti = typeof payload.jti === "string" ? payload.jti : "";
    if (!jti) return null;

    const sessions = getSessionMap();
    const record = sessions.get(jti);
    if (!record || record.userId !== userId) {
      return null;
    }

    const now = Date.now();
    if (
      record.expiresAt <= now ||
      now - record.lastActivityAt > ADMIN_SESSION_CONFIG.inactivityTimeoutMs
    ) {
      sessions.delete(jti);
      return null;
    }

    const store = getMockStore();
    const found = store.users.find((u) => u.id === userId);
    if (!found || !found.isActive) {
      sessions.delete(jti);
      return null;
    }

    record.lastActivityAt = now;

    const publicUser: User = {
      id: found.id,
      name: found.name,
      email: found.email,
      phone: found.phone,
      role: found.role as AdminRole,
      twoFactorEnabled: found.twoFactorEnabled,
      isActive: found.isActive,
      lastLoginAt: found.lastLoginAt,
    };
    return {
      user: publicUser,
      expiresAt: new Date(record.expiresAt).toISOString(),
    };
  } catch {
    return null;
  }
}

export async function requireAdminApi(
  request: NextRequest,
  requiredPerm?: keyof RolePermissionSet
): Promise<{ user: User } | { errorResponse: NextResponse }> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    const csrfErr = assertSameOrigin(request);
    if (csrfErr) return { errorResponse: csrfErr };
  }

  const session = await getServerSessionUser();
  if (!session) {
    return {
      errorResponse: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  if (requiredPerm) {
    const perms = ROLE_PERMISSIONS[session.user.role];
    if (!perms[requiredPerm]) {
      return {
        errorResponse: NextResponse.json(
          {
            error: `Forbidden: "${perms.label}" lacks permission (${String(requiredPerm)}).`,
          },
          { status: 403 }
        ),
      };
    }
  }

  return { user: session.user };
}

/**
 * Signed Invoice PDF URL token creation and timing-safe verification.
 */
export function signInvoicePdfUrl(invoiceId: string, ttlMs = 300_000): string {
  const exp = Date.now() + ttlMs;
  const sig = createHmac("sha256", getRuntimeSecret())
    .update(`${invoiceId}:${exp}`)
    .digest("hex");
  return `/api/admin/invoices/${encodeURIComponent(invoiceId)}/pdf?exp=${exp}&sig=${sig}`;
}

export function verifyInvoicePdfSignature(
  invoiceId: string,
  expStr: string | null,
  sig: string | null
): boolean {
  if (!expStr || !sig) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Date.now()) return false;
  const expected = createHmac("sha256", getRuntimeSecret())
    .update(`${invoiceId}:${exp}`)
    .digest("hex");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function parsePaginationQuery(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const filters: Record<string, string | undefined> = {};
  sp.forEach((v, k) => {
    if (!["page", "pageSize", "sort", "search"].includes(k)) {
      filters[k] = v;
    }
  });
  const rawPage = Number(sp.get("page") || 1);
  const rawSize = Number(sp.get("pageSize") || 20);
  return {
    page: Math.max(1, Number.isFinite(rawPage) ? Math.floor(rawPage) : 1),
    pageSize: Math.min(
      150,
      Math.max(1, Number.isFinite(rawSize) ? Math.floor(rawSize) : 20)
    ),
    sort: sp.get("sort") || undefined,
    search: (sp.get("search") || "").slice(0, 120) || undefined,
    filters,
  };
}
