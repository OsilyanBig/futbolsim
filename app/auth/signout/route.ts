import { serverClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import {sameOrigin} from "@/lib/sameOrigin";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return new Response(null,{status:403});
  await (await serverClient()).auth.signOut({scope:"local"});
  return NextResponse.redirect(new URL("/",request.url),303);
}
