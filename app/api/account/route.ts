import { NextResponse } from "next/server";
import {z} from "zod";
import {fromSite,viewer} from "@/lib/platform/access";
export async function GET(){const {user,account}=await viewer();return NextResponse.json({account:user?account:null},{headers:{"Cache-Control":"private, no-store"}})}
const input=z.discriminatedUnion("action",[
  z.object({action:z.literal("profile"),name:z.string().trim().min(1).max(64)}),
  z.object({action:z.literal("promo"),code:z.string().trim().min(1).max(80)})
]);
export async function POST(request:Request){
  if(!fromSite(request))return NextResponse.json({error:"İstek kaynağı geçersiz."},{status:403});
  const {user,account,db}=await viewer();
  if(!user||!account)return NextResponse.json({error:"Lütfen giriş yap."},{status:401});
  const parsed=input.safeParse(await request.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:"Alanları kontrol et."},{status:400});
  const v=parsed.data;
  const {error}=v.action==="profile"?await db.auth.updateUser({data:{display_name:v.name}}):await db.rpc("fs_promo",{p_code:v.code});
  return error?NextResponse.json({error:v.action==="profile"?"Profil kaydedilemedi.":"Promosyon kullanılamadı. Kodu, kullanım sayısını ve geçerlilik süresini kontrol et."},{status:400}):NextResponse.json({ok:true});
}

