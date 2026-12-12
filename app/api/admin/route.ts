import {NextResponse} from "next/server";
import {revalidateTag} from "next/cache";
import {z} from "zod";
import {numericSettings} from "@/lib/platform/policy";
import {viewer,fromSite} from "@/lib/platform/access";
const reason=z.string().trim().min(3).max(400),uid=z.string().uuid(),product=z.string().min(1).max(80);
const common={reason,requestId:uid};
const integer=(min:number,max:number)=>z.coerce.number().int().min(min).max(max);
const schema=z.discriminatedUnion("action",[
  z.object({...common,action:z.literal("grant"),user:uid,product}),
  z.object({...common,action:z.literal("manage"),user:uid,operation:z.enum(["block","unblock","credits","downloads","end_plan"]),value:integer(-1000000,1000000)}),
  z.object({...common,action:z.literal("refund"),session:uid}),
  z.object({...common,action:z.literal("product"),id:z.string().regex(/^[a-z0-9-]{1,80}$/),name:z.string().trim().min(1).max(100),description:z.string().max(600),price:integer(0,100000000),quantity:integer(1,1000000),enabled:z.enum(["true","false"])}),
  z.object({...common,action:z.literal("setting"),key:z.enum(["maintenance","signups_open","payments_enabled","announcement","store_visible","free_watermark",...numericSettings]),value:z.string().trim().max(1000)}),
  z.object({...common,action:z.literal("promo"),code:z.string().trim().min(2).max(80),kind:z.enum(["credits","percent","fixed","theme","league","membership"]),value:integer(1,10000000),product:z.string().max(80),start:z.string().date(),end:z.string().date(),limit:integer(1,10000000)})
]);
export async function POST(req:Request){
  if(!fromSite(req))return NextResponse.json({error:"İstek kaynağı geçersiz."},{status:403});
  const {account,db}=await viewer();if(!account?.is_admin)return NextResponse.json({error:"Yönetici yetkisi gerekiyor."},{status:403});
  const parsed=schema.safeParse(await req.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:"Girdi değerlerini kontrol et."},{status:400});
  const v=parsed.data;
  let name:string,args:Record<string,unknown>;
  switch(v.action){
    case "grant":name="fs_admin_grant";args={p_user:v.user,p_product:v.product,p_request:v.requestId,p_reason:v.reason};break;
    case "manage":name="fs_admin_action";args={p_user:v.user,p_action:v.operation,p_value:v.value,p_request:v.requestId,p_reason:v.reason};break;
    case "refund":name="fs_admin_refund";args={p_session:v.session,p_reason:v.reason};break;
    case "product":name="fs_admin_product";args={p_id:v.id,p_name:v.name,p_description:v.description,p_price:v.price,p_quantity:v.quantity,p_enabled:v.enabled==="true",p_reason:v.reason};break;
    case "setting":{
      let value:string|number|boolean=v.value;
      if(numericSettings.some(key=>key===v.key)){
        if(!/^\d{1,6}$/.test(v.value)||Number(v.value)>100000)return NextResponse.json({error:"0 ile 100.000 arasında bir tam sayı gir."},{status:400});
        value=Number(v.value);
      }else if(v.key!=="announcement"){
        if(!["true","false"].includes(v.value)||v.key==="payments_enabled"&&v.value==="true")return NextResponse.json({error:"Ayar değeri geçersiz veya canlı ödeme kapalı."},{status:400});
        value=v.value==="true";
      }
      name="fs_admin_setting";args={p_key:v.key,p_value:value,p_reason:v.reason};break;
    }
    case "promo":if(v.start>v.end)return NextResponse.json({error:"Tarih aralığını kontrol et."},{status:400});name="fs_admin_promo";args={p_code:v.code,p_kind:v.kind,p_value:v.value,p_product:v.product||null,p_start:v.start+"T00:00:00+03:00",p_end:v.end+"T23:59:59+03:00",p_limit:v.limit,p_reason:v.reason};break;
  }
  const {error}=await db.rpc(name,args);
  if(error){console.error("Yönetim işlemi",name,error.code);return NextResponse.json({error:"Değişiklik uygulanamadı. İşlem türünü, gerekçeyi ve hedef kaydı kontrol et."},{status:400})}
  if(v.action==="setting")revalidateTag("fs-public-settings");
  return NextResponse.json({ok:true});
}

