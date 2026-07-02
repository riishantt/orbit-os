import "server-only";
import { createHmac, timingSafeEqual } from "crypto";

const SESSION_COOKIE_NAME = "orbit_session";
const PIN_PATTERN = /^\d{4,8}$/;

function getSessionSecret() {
  const secret = process.env.PIN_SESSION_SECRET;
  if (!secret) {
    throw new Error("Missing PIN_SESSION_SECRET environment variable.");
  }
  return secret;
}

function base64url(input: Buffer | string) {
  return Buffer.from(input).toString("base64url");
}

export function isValidPinFormat(pin: string): boolean {
  return PIN_PATTERN.test(pin);
}

/** Signs a session token: `<base64url payload>.<base64url hmac signature>`. */
export function createSessionToken(expiresAt: number): string {
  const payload = base64url(JSON.stringify({ exp: expiresAt }));
  const signature = base64url(
    createHmac("sha256", getSessionSecret()).update(payload).digest()
  );
  return `${payload}.${signature}`;
}

export function verifySessionToken(token: string | undefined | null): boolean {
  if (!token) return false;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return false;

  const expectedSignature = base64url(
    createHmac("sha256", getSessionSecret()).update(payload).digest()
  );

  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSignature);
  if (sigBuf.length !== expectedBuf.length) return false;
  if (!timingSafeEqual(sigBuf, expectedBuf)) return false;

  try {
    const { exp } = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return typeof exp === "number" && exp > Date.now();
  } catch {
    return false;
  }
}

export { SESSION_COOKIE_NAME };

/**
 * Lockout backoff tiers, keyed by how many groups of 5 consecutive failures
 * have accumulated: 5-9 fails -> 15min, 10-14 -> 30min, 15+ -> 60min (§7).
 */
export function computeLockoutMs(failedAttempts: number): number | null {
  if (failedAttempts < 5) return null;
  const tier = Math.floor((failedAttempts - 5) / 5);
  const minutes = [15, 30, 60][Math.min(tier, 2)];
  return minutes * 60 * 1000;
}
