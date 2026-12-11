import { createHash, randomBytes } from "crypto";
import { and, eq, gt } from "drizzle-orm";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { ensureDbReady } from "@/db/bootstrap";
import { getDb, schema } from "@/db";
import type { UserRole } from "@/db/schema";
import { getRuntimeSecretKey } from "@/lib/server/secret";

export const SESSION_COOKIE_NAME = "feathers_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours
export const ADMIN_ROLES: readonly UserRole[] = [
  "owner",
  "manager",
  "staff",
  "viewer",
];

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
}

export function getJwtSecretKey(): Uint8Array {
  return getRuntimeSecretKey();
}

export function isAdminRole(role: string | undefined): role is UserRole {
  return Boolean(role && (ADMIN_ROLES as readonly string[]).includes(role));
}

export const PERMISSIONS = {
  canManageProducts: (role: UserRole) =>
    role === "owner" || role === "manager",
  canEditPrices: (role: UserRole) => role === "owner" || role === "manager",
  canEditStock: (role: UserRole) =>
    role === "owner" || role === "manager" || role === "staff",
  canManageOrders: (role: UserRole) =>
    role === "owner" || role === "manager" || role === "staff",
  canEditSettings: (role: UserRole) => role === "owner",
  canViewAuditLogs: (role: UserRole) =>
    role === "owner" || role === "manager",
};

function hashSessionToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export async function createUserSession(
  user: AuthUser,
  meta?: { ipAddress?: string | null; userAgent?: string | null }
): Promise<{ cookieValue: string; expiresAt: Date }> {
  await ensureDbReady();
  const db = getDb();

  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);

  await db.insert(schema.sessions).values({
    userId: user.id,
    tokenHash,
    expiresAt,
    ipAddress: meta?.ipAddress ?? null,
    userAgent: meta?.userAgent ?? null,
  });

  const cookieValue = await new SignJWT({
    sub: user.id,
    role: user.role,
    name: user.name,
    email: user.email,
    jti: rawToken,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expiresAt)
    .sign(getJwtSecretKey());

  return { cookieValue, expiresAt };
}

export async function revokeCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return;

  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey());
    const rawToken = typeof payload.jti === "string" ? payload.jti : null;
    if (rawToken) {
      await ensureDbReady();
      const db = getDb();
      await db
        .delete(schema.sessions)
        .where(eq(schema.sessions.tokenHash, hashSessionToken(rawToken)));
    }
  } catch {
    // Ignore invalid/expired tokens during logout
  }
}

export async function getCurrentSessionUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey());
    const rawToken = typeof payload.jti === "string" ? payload.jti : null;
    const userId = typeof payload.sub === "string" ? payload.sub : null;
    if (!rawToken || !userId) return null;

    await ensureDbReady();
    const db = getDb();

    const rows = await db
      .select({
        id: schema.users.id,
        name: schema.users.name,
        email: schema.users.email,
        role: schema.users.role,
        isActive: schema.users.isActive,
      })
      .from(schema.sessions)
      .innerJoin(schema.users, eq(schema.sessions.userId, schema.users.id))
      .where(
        and(
          eq(schema.sessions.tokenHash, hashSessionToken(rawToken)),
          eq(schema.users.id, userId),
          gt(schema.sessions.expiresAt, new Date())
        )
      )
      .limit(1);

    const user = rows[0];
    if (!user || !user.isActive) return null;
    return user;
  } catch {
    return null;
  }
}

export async function requireAdminUser(): Promise<AuthUser | null> {
  const user = await getCurrentSessionUser();
  if (!user || !isAdminRole(user.role)) return null;
  return user;
}
