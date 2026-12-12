import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({request});
  if (!request.cookies.getAll().some(c => c.name.startsWith("sb-"))) {
    if (request.nextUrl.pathname === "/admin") return NextResponse.redirect(new URL("/login", request.url));
    return response;
  }
  const client = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(values) {
        for (const {name,value} of values) request.cookies.set(name,value);
        response = NextResponse.next({request});
        for (const {name,value,options} of values) response.cookies.set(name,value,options);
        response.headers.set("Cache-Control","private, no-store");
      }
    }
  });
  await client.auth.getClaims();
  return response;
}
export const config = { matcher: ["/((?!_next/|logos/|.*\\.(?:webp|png|jpg|ico|svg)$).*)"] };
