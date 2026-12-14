import { NextResponse, type NextRequest } from "next/server";
import { canAccessRoute, PROTECTED_PAGE_PATHS } from "@/lib/permissions";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session-token";

function isProtectedPage(pathname: string): boolean {
  return PROTECTED_PAGE_PATHS.some(
    (p) => pathname === p || pathname.startsWith(p + "/")
  );
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  // 1. Proteksi API endpoints (/api/admin/* dan /api/pos/*)
  if (pathname.startsWith("/api/admin") || pathname.startsWith("/api/pos")) {
    if (!session) {
      return NextResponse.json(
        { error: "Unauthorized: login diperlukan." },
        { status: 401 }
      );
    }
    if (pathname.startsWith("/api/admin") && session.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: khusus peran ADMIN." },
        { status: 403 }
      );
    }
    return NextResponse.next();
  }

  // 2. Redirect pengguna yang sudah login jika membuka /login atau /register
  if ((pathname === "/login" || pathname === "/register") && session) {
    const dest = session.role === "CASHIER" ? "/pos" : "/dashboard";
    return NextResponse.redirect(new URL(dest, request.url));
  }

  // 3. Proteksi halaman dashboard & operasional toko
  if (isProtectedPage(pathname)) {
    if (!session) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (!canAccessRoute(session.role, pathname)) {
      return NextResponse.redirect(new URL("/forbidden", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/login",
    "/register",
    "/dashboard/:path*",
    "/pos/:path*",
    "/products/:path*",
    "/categories/:path*",
    "/inventory/:path*",
    "/suppliers/:path*",
    "/purchases/:path*",
    "/transactions/:path*",
    "/receipts/:path*",
    "/reports/:path*",
    "/users/:path*",
    "/settings/:path*",
    "/api/admin/:path*",
    "/api/pos/:path*",
  ],
};
