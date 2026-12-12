import {z} from "zod";
import {sameOrigin} from "@/lib/sameOrigin";
import {serverClient} from "@/lib/supabase/server";
import {organizations} from "@/lib/catalogIds";

const uuid=z.string().uuid();
const input=z.discriminatedUnion("action",[
 z.object({action:z.literal("start"),requestId:uuid,kind:z.enum(["match","tournament"]),leagueId:z.string(),themeId:z.string(),teamIds:z.array(z.string()).min(2).max(64)}),
 z.object({action:z.literal("finish"),sessionId:uuid,result:z.record(z.string(),z.unknown())}),
 z.object({action:z.literal("export"),sessionId:uuid}),
 z.object({action:z.literal("cancel"),sessionId:uuid})
]);
const fail=(error:string,status:number)=>Response.json({error},{status});
export async function GET(req:Request){
 const db=await serverClient(),user=(await db.auth.getUser()).data.user;
 const replay=new URL(req.url).searchParams.get("replay");
 if(replay){
  if(!user||!uuid.safeParse(replay).success)return fail("Oturum gerekli.",401);
  const {data}=await db.from("fs_sessions").select("league,theme,team_ids").eq("id",replay).eq("user_id",user.id).maybeSingle();
  return data?Response.json({leagueId:data.league,themeId:data.theme,teamIds:data.team_ids}):fail("Maç bulunamadı.",404);
 }
 if(!user)return Response.json({guest:true,matchCost:0,tournamentCost:0,isAdmin:false,unlimited:false,remainingDownloads:0,leagues:["super-lig"],themes:["classic"]});
 const {data,error}=await db.rpc("fs_account");
 if(error)return fail("Hesap bilgileri alınamadı.",403);
 return Response.json({guest:data.is_guest,matchCost:data.match_cost,tournamentCost:data.tournament_cost,isAdmin:data.is_admin,unlimited:data.unlimited,remainingDownloads:data.downloads,leagues:data.leagues,themes:data.themes,credits:data.credits});
}
export async function POST(req:Request){
 if(!sameOrigin(req))return fail("Geçersiz kaynak.",403);
 const raw=await req.text();if(raw.length>2000000)return fail("Sonuç çok büyük.",413);
 let body;try{body=input.parse(JSON.parse(raw));}catch{return fail("Geçersiz istek.",400);}
 const db=await serverClient();let user=(await db.auth.getUser()).data.user;
 if(!user&&body.action==="start"&&body.kind==="match"&&body.leagueId==="super-lig"&&body.themeId==="classic"){
  const guest=await db.auth.signInAnonymously();if(guest.error)return fail("Misafir oturumu açılamadı. Giriş yaparak devam edebilirsin.",401);user=guest.data.user;
 }
 if(!user)return fail("Giriş yapman gerekiyor.",401);
 if(body.action==="start"){
  const org=organizations.find(o=>o.id===body.leagueId);
  if(!org||body.teamIds.some(id=>!org.teamIds.includes(id))||new Set(body.teamIds).size!==body.teamIds.length)return fail("Takım seçimi geçersiz.",400);
  const {data,error}=await db.rpc("fs_start",{p_request:body.requestId,p_mode:body.kind,p_league:org.id,p_theme:body.themeId,p_teams:body.teamIds});
  if(error)return fail(error.code==="P0001"?error.message:"Oturum başlatılamadı.",user.is_anonymous?401:error.message.includes("kredi")?402:403);
  return Response.json({sessionId:data.id,watermark:data.watermark});
 }
 const {error}=await db.rpc(body.action==="finish"?"fs_finish":body.action==="cancel"?"fs_cancel":"fs_export",body.action==="finish"?{p_session:body.sessionId,p_summary:body.result}:{p_session:body.sessionId});
 if(error)return fail(error.code==="P0001"?error.message:"İşlem tamamlanamadı.",user.is_anonymous?401:403);
 if(body.action==="export"){const {data}=await db.rpc("fs_account");return Response.json({remainingDownloads:data?.downloads});}
 return Response.json({ok:true});
}
