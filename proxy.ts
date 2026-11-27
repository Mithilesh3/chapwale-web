import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { ADMIN_FEATURES } from "./lib/admin/features";

const ADMIN_LOGIN_PATH = "/admin/login";
const ADMIN_HOME_PATH = "/admin/dashboard";
const ADMIN_SESSION_COOKIE = "admin_session";
const ADMIN_KITCHEN_PATH = "/admin/kitchen";
const ADMIN_ORDERS_PATH = "/admin/orders";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isLoginRoute = pathname === ADMIN_LOGIN_PATH;
  const hasSession = request.cookies.get(ADMIN_SESSION_COOKIE)?.value === "1";

  if (hasSession && isLoginRoute) {
    return NextResponse.redirect(new URL(ADMIN_HOME_PATH, request.url));
  }

  // Kitchen is switched off for now (lib/admin/features.ts); send its old links to Orders.
  if (!ADMIN_FEATURES.kitchen && (pathname === ADMIN_KITCHEN_PATH || pathname.startsWith(`${ADMIN_KITCHEN_PATH}/`))) {
    return NextResponse.redirect(new URL(ADMIN_ORDERS_PATH, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
