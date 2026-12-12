import {notFound,redirect} from "next/navigation";
import Catalogue from "@/components/platform/Catalogue";
import Member,{AccountNav} from "@/components/platform/Member";
import Legal from "@/components/platform/Legal";
import Admin from "@/components/platform/Admin";
import Link from "next/link";
import {viewer} from "@/lib/platform/access";
import {publicSettings} from "@/lib/platform/settings";
import {titles,type Session,type Product,type Order} from "@/lib/platform/models";

type Props={params:Promise<{section:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>};
export const dynamic="force-dynamic";
export async function generateMetadata({params}:Props){const {section}=await params;return {title:titles[section]??"Sayfa bulunamadı",robots:["dashboard","admin","history","profile","settings","referrals","billing"].includes(section)?{index:false,follow:false}:undefined}}
const intros:Record<string,string>={store:"Kalıcı lig ve tema erişimleri, kredi paketleri ve video hakları.",pricing:"Haftalık haklarını ve ihtiyacın olan saha erişimini karşılaştır.",themes:"Ön izlemeler gerçek maç çizim motoruyla hazırlanır. Her sahanın renklerini ve kale ışıklarını keşfet.",history:"Geçmiş maçlarının ve turnuvalarının sonuçlarını incele.",billing:"Aktif üyeliğini ve sipariş kayıtlarını incele."};
export default async function Section({params,searchParams}:Props){
  const {section}=await params;if(!Object.hasOwn(titles,section))notFound();
  const q=await searchParams,query=Object.fromEntries(Object.entries(q).map(([k,v])=>[k,Array.isArray(v)?v[0]:v]));
  const header=<header className="page-intro"><h1>{titles[section]}</h1>{intros[section]&&<p>{intros[section]}</p>}</header>;
  if(["terms","privacy","refund-policy","contact"].includes(section))return <main className="portal">{header}<Legal section={section}/></main>;
  const {db,user,account}=await viewer();
  const publicPage=["store","pricing","themes"].includes(section);
  if(section==="store"&&!(await publicSettings()).store_visible&&!account?.is_admin)return <main className="portal">{header}<p className="notice">Mağaza geçici olarak kapalı.</p></main>;
  if(!publicPage&&!user)redirect("/login?next="+encodeURIComponent("/"+section));
  if(section==="admin"&&!account?.is_admin)notFound();
  if(!publicPage&&!account)return <main className="portal">{header}<p className="notice">Hesap hakların şu anda yüklenemiyor. Biraz sonra tekrar dene.</p></main>;
  const needProducts=publicPage||section==="billing"||section==="admin";
  const catalog=needProducts?await db.from("fs_products").select("*").order("price_kurus"):{data:[],error:null};
  const products=(catalog.data??[]) as Product[];
  if(publicPage)return <main className="portal">{header}{catalog.error?<p className="notice">Mağaza kataloğuna şu anda ulaşılamıyor.</p>:<Catalogue settings={await publicSettings()} section={section} products={products} account={account} category={query.category??""}/>}</main>;
  if(!account||!user)notFound();
  const p=Math.max(0,Math.min(20000,Math.floor(Number(query.p)||0)));
  const sessions=(section==="history"||section==="dashboard")?await db.from("fs_sessions").select("id,mode,league,theme,status,cost,teams:summary->teams,score:summary->score,champion:summary->champion,exported_at,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).range(p*25,p*25+(section==="history"?24:3)):{data:[],error:null};
  const orders=section==="billing"?await db.from("fs_orders").select("id,product_id,price_kurus,status,source,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).range(p*25,p*25+24):{data:[],error:null};
  const invites=section==="referrals"?await Promise.all([db.from("fs_referrals").select("invitee",{head:true,count:"exact"}).eq("inviter",user.id),db.from("fs_referrals").select("invitee",{head:true,count:"exact"}).eq("inviter",user.id).not("rewarded_at","is",null)]):[];
  const readError=sessions.error||orders.error||catalog.error||invites.some(r=>r.error);
  return <main className="portal">{header}<AccountNav section={section} admin={account.is_admin}/>
    {section==="admin"?<Admin db={db} query={query} products={products}/>:readError?<p className="notice">Kayıtlar yüklenemedi. Sayfayı yenileyerek tekrar deneyebilirsin.</p>:<Member section={section} account={account} items={(sessions.data??[]).map(s=>({...s,summary:{teams:s.teams,score:s.score,champion:s.champion}})) as Session[]} orders={orders.data as Order[]??[]} products={products} email={user.email??""} name={typeof user.user_metadata?.display_name==="string"?user.user_metadata.display_name:""} created={user.created_at} invites={{total:invites[0]?.count??0,rewarded:invites[1]?.count??0}}/>}
    {["history","billing"].includes(section)&&<div className="actions">{p>0&&<Link className="button" href={"/"+section+"?p="+(p-1)}>Önceki</Link>}{(sessions.data?.length===25||orders.data?.length===25)&&<Link className="button" href={"/"+section+"?p="+(p+1)}>Sonraki</Link>}</div>}
  </main>;
}

