import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "kt_session";
export const GUEST_CART_COOKIE_NAME = "kt_guest_cart";

const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getSecretKey() {
  const secret =
    process.env.NEXTAUTH_SECRET ||
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV !== "production"
      ? "dev-only-change-me-in-env-local-minimum-32-chars"
      : "");

  if (!secret || secret.length < 16) {
    throw new Error(
      "NEXTAUTH_SECRET must be set to a strong secret in production."
    );
  }

  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifySessionToken(token) {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    return payload;
  } catch {
    return null;
  }
}

export async function getSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload?.userId) return null;

  return {
    userId: String(payload.userId),
    email: String(payload.email || ""),
    name: String(payload.name || ""),
    role: payload.role === "admin" ? "admin" : "user",
  };
}

export function shouldUseSecureCookie() {
  if (process.env.VERCEL === "1" || process.env.VERCEL === "true") return true;
  const siteUrl = process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_SITE_URL || "";
  return siteUrl.startsWith("https://");
}

export function getSessionCookieOptions() {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  };
}

export function getClearedSessionCookieOptions() {
  return {
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: 0,
  };
}

export async function requireAuth() {
  const session = await getSession();
  if (!session) {
    return { session: null, error: { status: 401, message: "Please sign in to continue." } };
  }
  return { session, error: null };
}

export async function requireAdmin() {
  const session = await getSession();
  if (!session) {
    return { session: null, error: { status: 401, message: "Authentication required." } };
  }
  if (session.role !== "admin") {
    return { session: null, error: { status: 403, message: "Admin access required." } };
  }
  return { session, error: null };
}
