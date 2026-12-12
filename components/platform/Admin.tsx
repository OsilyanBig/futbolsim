import Link from "next/link";
import {numericSettings,readSettings} from "@/lib/platform/policy";
import type {SupabaseClient} from "@supabase/supabase-js";
import { ActionForm } from "./Actions";
import { Metrics } from "./Member";
import UsageChart from "./UsageChart";
import { periods,rangeFor } from "@/lib/platform/ranges";
import { date,money,planName,statusName,leagueName,themeName,type Product } from "@/lib/platform/models";

type Query=Record<string,string|undefined>;
type Scalar=string|number|boolean|null|Record<string,number>;
type Row=Record<string,unknown>;
const modules:Record<string,string>={overview:"Özet",users:"Kullanıcılar",products:"Ürünler",memberships:"Üyelikler",orders:"Ödemeler",sessions:"Simülasyonlar",referrals:"Davetler",promos:"Promosyonlar",settings:"Site",audit:"İşlem günlüğü"};
const dataSources:Record<string,[string,string][]>={memberships:[["fs_memberships","user_id,plan,starts_at,expires_at,ended_at,ending"]],orders:[["fs_orders","id,user_id,product_id,price_kurus,status,source,provider_ref,created_at"]],sessions:[["fs_sessions","id,user_id,mode,league,status,cost,exported_at,created_at"],["fs_ledger","user_id,amount,reason,created_at"]],referrals:[["fs_referrals","inviter,invitee,rewarded_at,created_at"]],promos:[["fs_promos","code,kind,value,starts_at,ends_at,uses,usage_limit"]],audit:[["fs_audit","actor,action,details,created_at"]],settings:[["fs_settings","key,value"]]};
const captions:Record<string,string>={id:"Kimlik",user_id:"Kullanıcı",product_id:"Ürün",price_kurus:"Tutar",status:"Durum",source:"Kaynak",provider_ref:"Sağlayıcı no",created_at:"Tarih",mode:"Tür",league:"Lig",cost:"Maliyet",exported_at:"İndirme",amount:"Miktar",reason:"Gerekçe",inviter:"Davet eden",invitee:"Davet edilen",rewarded_at:"Ödül tarihi",code:"Kod",kind:"Tür",value:"Değer",starts_at:"Başlangıç",ends_at:"Bitiş",uses:"Kullanım",usage_limit:"Limit",actor:"Yönetici",action:"İşlem",details:"Ayrıntılar",key:"Ayar",email:"E-posta",plan:"Üyelik",blocked:"Engel",expires_at:"Üyelik bitişi",is_admin:"Yönetici"};
function display(key:string,value:unknown){
  if(value===null||value===undefined)return "—";
  if(key.endsWith("_at")&&typeof value==="string")return date(value);
  if(key==="price_kurus"&&typeof value==="number")return money(value);
  if(key==="status")return statusName(String(value));
  if(key==="plan")return planName(String(value));
  if(typeof value==="object")return JSON.stringify(value);
  if(typeof value==="boolean")return value?"Evet":"Hayır";
  return String(value);
}
function List({rows}:{rows:Row[]}){if(!rows.length)return <p className="empty">Gösterilecek kayıt bulunmuyor.</p>;const keys=Object.keys(rows[0]);return <div className="data-table"><table><thead><tr>{keys.map(k=><th key={k}>{captions[k]??k}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{keys.map(k=><td className="table-id" key={k}>{display(k,r[k])}</td>)}</tr>)}</tbody></table></div>}
function Why(){return <label>İşlem gerekçesi<input name="reason" required minLength={3} maxLength={400}/></label>}
function GrantOptions({products}:{products:Product[]}){return <>{products.filter(p=>p.enabled).map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</>}
export default async function Admin({db,query,products}:{db:SupabaseClient;query:Query;products:Product[]}){
  const tab=Object.hasOwn(modules,query.tab||"")?query.tab!:"overview",p=Math.max(0,Math.min(20000,Math.floor(Number(query.p)||0)));
  const period=Object.hasOwn(periods,query.period||"")?query.period!:"month",range=rangeFor(period,query.from,query.to);
  const search=(query.search||"").slice(0,100);let report:Record<string,Scalar>={},users:Row[]=[],errors=false;const groups:{name:string;rows:Row[]}[]=[];
  if(tab==="overview"&&range){const r=await db.rpc("fs_admin_report",{p_from:range.from,p_to:range.to});errors=!!r.error;report=r.data??{};}
  if(tab==="users"){const r=await db.rpc("fs_admin_users",{p_search:search,p_offset:p*50});users=(r.data??[]).map((u:Row)=>({user_id:u.user_id,email:u.email,plan:u.plan,blocked:u.blocked,is_admin:u.is_admin,expires_at:u.expires_at,created_at:u.created_at}));errors=!!r.error;
    if(query.user&&/^[\da-f-]{36}$/i.test(query.user)){const res=await db.from("fs_sessions").select("id,mode,league,cost,status,created_at").eq("user_id",query.user).order("created_at",{ascending:false}).limit(50);groups.push({name:"Kullanıcının son simülasyonları",rows:res.data??[]});errors||=!!res.error}}
  if(dataSources[tab]){await Promise.all(dataSources[tab].map(async([table,columns])=>{
    let request=db.from(table).select(columns);
    if(columns.includes("created_at")&&range)request=request.gte("created_at",range.from).lt("created_at",range.to).order("created_at",{ascending:false});
    else request=request.order(columns.split(",")[0]);
    const r=await request.range(p*25,p*25+24);errors||=!!r.error;groups.push({name:table==="fs_ledger"?"Kredi hareketleri":modules[tab],rows:(r.data??[]) as unknown as Row[]});}));}
  const settings=readSettings(groups.find(g=>g.name===modules.settings)?.rows);
  const selected=products.find(x=>x.id===query.product);
  const queryLink=(fields:Query)=>{const q=new URLSearchParams();for(const [k,v] of Object.entries({...query,...fields}))if(v)q.set(k,v);return "/admin?"+q.toString()};
  return <><nav className="tabs" aria-label="Yönetim modülleri">{Object.entries(modules).map(([id,label])=><Link key={id} href={"/admin?tab="+id} aria-current={id===tab?"page":undefined}>{label}</Link>)}</nav>
    {["overview","orders","sessions","audit","referrals"].includes(tab)&&<form method="get" className="filter-form"><input type="hidden" name="tab" value={tab}/><label>Dönem<select name="period" defaultValue={period}>{Object.entries(periods).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>Özel başlangıç<input type="date" name="from" defaultValue={query.from}/></label><label>Özel bitiş<input type="date" name="to" defaultValue={query.to}/></label><button className="button">Filtrele</button></form>}
    {(!range||errors)&&<p className="notice" role="status">{!range?"Geçerli bir tarih aralığı seç.":"Bazı yönetim verileri yüklenemedi."}</p>}
    {tab==="overview"&&range&&!errors&&<><Metrics items={Object.entries({...report,one_time_revenue_kurus:Number(report.revenue_kurus??0)-Number(report.membership_revenue_kurus??0),active_value_kurus:Number(report.plus??0)*(products.find(x=>x.id==="plus")?.price_kurus??0)+Number(report.pro??0)*(products.find(x=>x.id==="pro")?.price_kurus??0),conversion:report.users?Math.round(10000*Number(report.paying_users)/Number(report.users))/100:0}).filter(([,v])=>typeof v==="number").map(([k,v])=>[({users:"Kullanıcı",active_users:"Aktif kullanıcı",new_users:"Yeni kayıt",free:"Free",plus:"Plus",pro:"Pro",expired_memberships:"Süresi dolan üyelik",matches:"Maç",tournaments:"Turnuva",exports:"İndirme",revenue_kurus:"Gelir",orders:"Sipariş",conversion:"Ücretli dönüşüm (%)",active_value_kurus:"Aktif üyeliklerin aylık karşılığı",one_time_revenue_kurus:"Tek seferlik satışlar",membership_revenue_kurus:"Üyelik gelirleri",cancelled_memberships:"İptal edilen üyelikler",average_order_kurus:"Ortalama sipariş",paying_users:"Ödeme yapan kullanıcı",failed_payments:"Başarısız ödemeler",refunded_payments:"İade edilen ödemeler",referrals:"Davetler",rewarded_referrals:"Ödüllendirilen davetler"}[k]??k),k.includes("kurus")?money(Number(v)):Number(v)])}/><section><h2>Stüdyo kullanımı</h2><UsageChart items={[["Maç",report.matches],["Turnuva",report.tournaments],["İndirme",report.exports]].map(([n,v])=>({name:String(n),value:Number(v)||0}))}/></section><div className="three-grid">{[["leagues","Lig kullanımı"],["themes","Tema kullanımı"],["products","Satılan ürünler"]].map(([k,title])=>{const counts=report[k];const sorted=counts&&typeof counts==="object"?Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,10):[];return <article className="card" key={k}><h3>{title}</h3>{sorted.length?<ul>{sorted.map(([id,n])=><li key={id}>{k==="leagues"?leagueName(id):k==="themes"?themeName(id):products.find(p=>p.id===id)?.name??id} · {n}</li>)}</ul>:<p>Henüz kayıt yok.</p>}</article>})}</div></>}
    {tab==="users"&&<><form className="filter-form"><input type="hidden" name="tab" value="users"/><label>E-posta veya hesap kimliği<input name="search" defaultValue={search} maxLength={100}/></label><button className="button">Ara</button></form>
      <List rows={users}/><div className="tile-grid admin-block"><div className="card"><h3>Hak tanımla</h3><ActionForm action="grant" label="Ürünü tanımla" admin><label>Hedef kullanıcı UUID<input name="user" required defaultValue={query.user}/></label><label>Ürün<select name="product"><GrantOptions products={products}/></select></label><Why/></ActionForm></div>
      <div className="card"><h3>Hesap işlemi</h3><ActionForm action="manage" label="Uygula" admin><label>Hedef kullanıcı UUID<input name="user" required defaultValue={query.user}/></label><label>İşlem<select name="operation">{[["credits","Kredi ekle / çıkar"],["downloads","Ek indirme hakkı"],["block","Engelle"],["unblock","Engeli kaldır"],["end_plan","Üyeliği sonlandır"]].map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>Miktar<input name="value" type="number" required defaultValue="0"/></label><Why/></ActionForm></div></div>
      <form className="filter-form"><input type="hidden" name="tab" value="users"/><label>Kullanıcı geçmişi · UUID<input required name="user" defaultValue={query.user}/></label><button className="button">Geçmişi getir</button></form></>}
    {tab==="products"&&<><form className="filter-form"><input type="hidden" name="tab" value="products"/><label>Ürün<select name="product" defaultValue={selected?.id??""}><option value="">Yeni kredi paketi</option>{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><button className="button">Düzenle</button></form>
      <div className="card narrow" key={selected?.id??"new"}><ActionForm action="product" label="Ürünü kaydet" admin><label>Ürün kimliği<input required name="id" pattern="[a-z0-9-]+" readOnly={!!selected} defaultValue={selected?.id}/></label><label>Ad<input required name="name" defaultValue={selected?.name}/></label><label>Açıklama<textarea name="description" defaultValue={selected?.description}/></label><label>Fiyat (kuruş)<input required min="0" type="number" name="price" defaultValue={selected?.price_kurus}/></label><label>Miktar<input name="quantity" type="number" min="1" defaultValue={selected?.quantity??1}/></label><label>Durum<select name="enabled" defaultValue={String(selected?.enabled??true)}><option value="true">Aktif</option><option value="false">Pasif</option></select></label><Why/></ActionForm></div></>}
    {groups.filter(g=>g.name!==modules.settings).map(({name,rows})=><section className="admin-block" key={name}><h2>{name}</h2><List rows={rows}/></section>)}
    {(tab==="users"||dataSources[tab])&&<div className="actions">{p>0&&<Link className="button" href={queryLink({p:String(p-1)})}>Önceki</Link>}{(users.length===50||groups.some(g=>g.rows.length===25))&&<Link className="button" href={queryLink({p:String(p+1)})}>Sonraki</Link>}</div>}
    {tab==="sessions"&&<div className="card narrow admin-block"><h3>Teknik hata iadesi</h3><ActionForm action="refund" label="İadeyi işle" admin><label>Simülasyon UUID<input required name="session"/></label><Why/></ActionForm></div>}
    {tab==="promos"&&<div className="card narrow admin-block"><h3>Promosyon oluştur</h3><ActionForm admin action="promo" label="Promosyonu oluştur"><label>Kod<input required name="code"/></label><label>Tür<select name="kind">{[["credits","Kredi"],["percent","Yüzdesel indirim"],["fixed","Sabit indirim (kuruş)"],["theme","Tema"],["league","Geçici lig"],["membership","Geçici üyelik"]].map(([k,n])=><option key={k} value={k}>{n}</option>)}</select></label><label>Değer<input required name="value" type="number" min={1}/></label><label>Ürün<select name="product"><option value="">Gerekmiyor</option><GrantOptions products={products}/></select></label><label>Başlangıç tarihi<input name="start" type="date" required/></label><label>Bitiş tarihi<input name="end" type="date" required/></label><label>Kullanım limiti<input name="limit" type="number" min={1} required/></label><Why/></ActionForm></div>}
    {tab==="settings"&&<div className="three-grid admin-block">{Object.entries({
      maintenance:"Bakım modu",signups_open:"Yeni kayıtlar",store_visible:"Mağaza görünürlüğü",announcement:"Duyuru",
      free_weekly_credits:"Free · haftalık kredi",plus_weekly_credits:"Plus · haftalık kredi",
      free_weekly_downloads:"Free · haftalık indirme",plus_weekly_downloads:"Plus · haftalık indirme",
      match_cost:"Maç başına kredi",tournament_cost:"Turnuva başına kredi",free_watermark:"Free · video filigranı",
    }).map(([key,label])=>{
      const value=settings[key as keyof typeof settings];
      return <article className="card" key={key}><h3>{label}</h3><ActionForm action="setting" admin params={{key}} label="Ayarı kaydet">
        <label>{label}{numericSettings.some(k=>k===key)?<input required name="value" type="number" min={0} max={1000000} defaultValue={String(value)}/>:key==="announcement"?<textarea name="value" maxLength={1000} defaultValue={String(value)}/>:<select name="value" defaultValue={String(value)}><option value="true">Açık</option><option value="false">Kapalı</option></select>}</label><Why/></ActionForm></article>
    })}<article className="card"><h3>Ödeme sistemi</h3><p>Shopier doğrulaması ve canlı entegrasyon tamamlanana kadar ödemeler kapalı.</p></article></div>}
  </>;
}

