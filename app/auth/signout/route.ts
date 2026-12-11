import { serverClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return new Response(null,{status:403});
  await (await serverClient()).auth.signOut({scope:"local"});
  return NextResponse.redirect(new URL("/",request.url),303);
}
