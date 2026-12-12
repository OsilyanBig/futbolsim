import {z} from "zod";
import {serverClient} from "@/lib/supabase/server";
export async function GET(_:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 if(!z.string().uuid().safeParse(id).success)return Response.json({error:"Geçersiz sipariş."},{status:400});
 const db=await serverClient();const {data:{user}}=await db.auth.getUser();
 if(!user||user.is_anonymous)return Response.json({error:"Oturum gerekli."},{status:401});
 const {data,error}=await db.from("fs_orders").select("id,product_id,price_kurus,status,created_at").eq("id",id).eq("user_id",user.id).maybeSingle();
 if(error)return Response.json({error:"Sipariş okunamadı."},{status:503});
 return data?Response.json(data,{headers:{"Cache-Control":"private, no-store"}}):Response.json({error:"Sipariş bulunamadı."},{status:404});
}
