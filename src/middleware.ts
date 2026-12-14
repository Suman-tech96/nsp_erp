import { NextRequest, NextResponse } from "next/server";
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  verifyAccessToken,
  verifyRefreshToken,
} from "@/lib/auth/jwt";
import {
  SECURITY_HEADERS,
  checkRateLimit,
  isAllowedOrigin,
} from "@/lib/security/hardening";
import type { UserRole } from "@/types/auth";

const ROLE_HOME: Record<UserRole, string> = {
  super_admin: "/super-admin",
  admin: "/admin",
  teacher: "/teacher",
  normal_student: "/student",
  course_student: "/student",
  parent: "/student",
  management: "/management",
};

const PUBLIC_PATHS = ["/login", "/register", "/reset-password"];

function applySecurityHeaders(res: NextResponse): NextResponse {
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
    res.headers.set(k, v);
  }
  return res;
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/_next") || pathname === "/favicon.ico") {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    const method = req.method.toUpperCase();
    if (["POST", "PATCH", "PUT", "DELETE"].includes(method)) {
      if (!isAllowedOrigin(req.headers.get("origin"), req.headers.get("host"))) {
        return applySecurityHeaders(
          NextResponse.json(
            { success: false, error: { code: "FORBIDDEN_ORIGIN", message: "Cross-origin request blocked." } },
            { status: 403 }
          )
        );
      }
    }

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const isAuthEndpoint = pathname.startsWith("/api/v1/auth/");
    const limit = isAuthEndpoint ? 30 : 180;
    const rl = checkRateLimit(`${ip}:${isAuthEndpoint ? "auth" : "api"}`, limit, 60_000);
    if (!rl.allowed) {
      const res = NextResponse.json(
        { success: false, error: { code: "RATE_LIMITED", message: "Too many requests. Please retry shortly." } },
        { status: 429 }
      );
      res.headers.set("Retry-After", String(Math.max(1, Math.ceil((rl.resetAt - Date.now()) / 1000))));
      return applySecurityHeaders(res);
    }

    const res = NextResponse.next();
    res.headers.set("X-RateLimit-Limit", String(rl.limit));
    res.headers.set("X-RateLimit-Remaining", String(rl.remaining));
    return applySecurityHeaders(res);
  }

  const token = req.cookies.get(ACCESS_COOKIE)?.value;
  const refresh = req.cookies.get(REFRESH_COOKIE)?.value;
  const session =
    (token ? await verifyAccessToken(token) : null) ||
    (refresh ? await verifyRefreshToken(refresh) : null);

  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    if (session) {
      return applySecurityHeaders(NextResponse.redirect(new URL(ROLE_HOME[session.role], req.url)));
    }
    return applySecurityHeaders(NextResponse.next());
  }

  if (pathname === "/") {
    if (session) {
      return applySecurityHeaders(NextResponse.redirect(new URL(ROLE_HOME[session.role], req.url)));
    }
    return applySecurityHeaders(NextResponse.redirect(new URL("/login", req.url)));
  }

  if (!session) {
    return applySecurityHeaders(NextResponse.redirect(new URL("/login", req.url)));
  }

  if (pathname === "/parent") {
    return applySecurityHeaders(NextResponse.redirect(new URL("/student", req.url)));
  }
  if (pathname.startsWith("/parent/")) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL(pathname.replace("/parent/", "/student/"), req.url))
    );
  }

  const roleHome = ROLE_HOME[session.role];
  const protectedPrefixes = [
    "/student",
    "/teacher",
    "/admin",
    "/management",
    "/super-admin",
  ];
  const matchedPrefix = protectedPrefixes.find((p) => pathname.startsWith(p));

  // Super Admin can access Super Admin, Admin, and Management routes
  if (session.role === "super_admin") {
    if (matchedPrefix === "/super-admin" || matchedPrefix === "/admin" || matchedPrefix === "/management") {
      return applySecurityHeaders(NextResponse.next());
    }
  }

  if (matchedPrefix && matchedPrefix !== roleHome) {
    return applySecurityHeaders(NextResponse.redirect(new URL(roleHome, req.url)));
  }

  return applySecurityHeaders(NextResponse.next());
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
