import { NextResponse } from "next/server";
import { serverClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  if (code) {
    const client = await serverClient();
    const {data,error} = await client.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      const ref = data.user.user_metadata.referral_code || url.searchParams.get("ref");
      if (typeof ref === "string" && ref.length < 64) await client.rpc("fs_referral",{p_code:ref});
      const dest = url.searchParams.get("next") === "password" ? "/reset-password" : "/dashboard";
      return NextResponse.redirect(new URL(dest,url.origin));
    }
  }
  return NextResponse.redirect(new URL("/login?notice=callback",url.origin));
}
