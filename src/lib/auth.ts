import crypto from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE_NAME = "liga_admin_session";
export const DEMO_ADMIN_USER = process.env.ADMIN_USER || "admin";
export const DEMO_ADMIN_PASS = process.env.ADMIN_PASS || "liga2026";

const SECRET = process.env.ADMIN_SECRET || "liga-computer-local-demo-secret-key";

function signToken(username: string): string {
  const payload = `${username}.${Date.now()}`;
  const sig = crypto.createHmac("sha256", SECRET).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

const SESSION_TTL_MS = 1000 * 60 * 60 * 12;

export function verifyToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [username, issuedAt, sig] = parts;
  if (!username || !issuedAt || !sig) return false;
  const issuedMs = Number(issuedAt);
  if (!Number.isFinite(issuedMs) || Date.now() - issuedMs > SESSION_TTL_MS) {
    return false;
  }
  const expected = crypto
    .createHmac("sha256", SECRET)
    .update(`${username}.${issuedAt}`)
    .digest("hex");
  if (sig.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

export function createAdminSessionValue(username: string): string {
  return signToken(username);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const store = await cookies();
  return verifyToken(store.get(ADMIN_COOKIE_NAME)?.value);
}
