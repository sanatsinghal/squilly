import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// The edge host does no index-document resolution for "/", so redirect the
// bare root to the dynamic inbox at the worker level (runs before static assets).
export const config = { matcher: "/" };

export function middleware(req: NextRequest) {
  return NextResponse.redirect(new URL("/inbox", req.url));
}
