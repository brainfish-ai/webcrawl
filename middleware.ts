import { NextResponse, type NextRequest } from "next/server";

/** Rewrite /path.md content mirrors to the markdown route handler. */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (!pathname.endsWith(".md") || pathname === "/auth.md" || pathname.startsWith("/.well-known/")) {
    return NextResponse.next();
  }

  const htmlPath = pathname.slice(0, -3) || "/";
  const url = request.nextUrl.clone();
  url.pathname = htmlPath === "/" ? "/md-mirror" : `/md-mirror${htmlPath}`;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ["/:path*.md"],
};
