import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { AuthTokenPayload, SessionUser } from "@/types/auth";

export const ACCESS_COOKIE = "erp_access_token";
export const REFRESH_COOKIE = "erp_refresh_token";

const ACCESS_TTL_SECONDS = 15 * 60; // 15 minutes (Section 8)
const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

function getSecret(envName: "JWT_ACCESS_SECRET" | "JWT_REFRESH_SECRET"): Uint8Array {
  const secret = process.env[envName] || `dev_${envName}_fallback_change_in_prod`;
  return new TextEncoder().encode(secret);
}

export async function signAccessToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    role: user.role,
    name: user.name,
    studentTypes: user.studentTypes,
    sessionVersion: user.sessionVersion,
    type: "access",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TTL_SECONDS}s`)
    .sign(getSecret("JWT_ACCESS_SECRET"));
}

export async function signRefreshToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    role: user.role,
    name: user.name,
    studentTypes: user.studentTypes,
    sessionVersion: user.sessionVersion,
    type: "refresh",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${REFRESH_TTL_SECONDS}s`)
    .sign(getSecret("JWT_REFRESH_SECRET"));
}

export async function verifyAccessToken(token: string): Promise<AuthTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret("JWT_ACCESS_SECRET"));
    if (payload.type !== "access" || !payload.sub) return null;
    return payload as unknown as AuthTokenPayload;
  } catch {
    return null;
  }
}

export async function verifyRefreshToken(token: string): Promise<AuthTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret("JWT_REFRESH_SECRET"));
    if (payload.type !== "refresh" || !payload.sub) return null;
    return payload as unknown as AuthTokenPayload;
  } catch {
    return null;
  }
}

export async function setAuthCookies(accessToken: string, refreshToken: string) {
  const jar = await cookies();
  const isProd = process.env.NODE_ENV === "production";

  jar.set(ACCESS_COOKIE, accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: ACCESS_TTL_SECONDS,
  });

  jar.set(REFRESH_COOKIE, refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: REFRESH_TTL_SECONDS,
  });
}

export async function clearAuthCookies() {
  const jar = await cookies();
  jar.delete(ACCESS_COOKIE);
  jar.delete(REFRESH_COOKIE);
}

export async function getSessionFromCookies(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(ACCESS_COOKIE)?.value;
  const refresh = jar.get(REFRESH_COOKIE)?.value;
  const payload =
    (token ? await verifyAccessToken(token) : null) ||
    (refresh ? await verifyRefreshToken(refresh) : null);
  if (!payload) return null;
  return {
    id: payload.sub,
    role: payload.role,
    name: payload.name,
    studentTypes: payload.studentTypes ?? [],
    sessionVersion: payload.sessionVersion,
  };
}
