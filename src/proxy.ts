import { NextResponse, type NextRequest } from "next/server";

/** Filtro rápido: sin cookie de sesión no se entra al panel ni al super admin.
 *  La verificación real (firma, rol, tenant) se hace en el servidor con requireStaff/requireSuperAdmin. */
export function proxy(req: NextRequest) {
  if (!req.cookies.has("nc_session")) {
    const url = new URL("/login", req.url);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/dashboard/:path*", "/admin/:path*"] };
