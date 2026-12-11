import { randomBytes } from "node:crypto";

const globalForSecrets = globalThis as unknown as {
  __feathersRuntimeSecret?: string;
};

/**
 * Returns the runtime HMAC/JWT signing secret.
 * Uses process.env.AUTH_SECRET when configured; otherwise generates a per-process
 * CSPRNG secret instead of a predictable hardcoded literal fallback.
 */
export function getRuntimeSecret(): string {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (!globalForSecrets.__feathersRuntimeSecret) {
    globalForSecrets.__feathersRuntimeSecret = randomBytes(32).toString("hex");
  }
  return globalForSecrets.__feathersRuntimeSecret;
}

export function getRuntimeSecretKey(): Uint8Array {
  return new TextEncoder().encode(getRuntimeSecret());
}

/**
 * Returns webhook HMAC verification secret.
 * In production requires explicit PAYMENT_WEBHOOK_SECRET or AUTH_SECRET; never falls back to a public literal.
 */
export function getWebhookSecret(): string | null {
  const explicit = process.env.PAYMENT_WEBHOOK_SECRET?.trim();
  if (explicit && explicit.length >= 16) return explicit;
  const auth = process.env.AUTH_SECRET?.trim();
  if (auth && auth.length >= 16) return auth;
  if (process.env.NODE_ENV === "production") {
    return null;
  }
  return getRuntimeSecret();
}
