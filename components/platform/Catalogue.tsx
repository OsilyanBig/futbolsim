import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import ArenaSample from "./ArenaSample";
import { Purchase } from "./Actions";
import { themes } from "@/lib/sim/themes";
import { leagueName,money, type Product,type Account } from "@/lib/platform/models";

const categories=[["credits","Krediler"],["league","Lig paketleri"],["video","Video hakları"],["plan","Üyelikler"],["theme","Temalar"]];
import {benefits,type SitePolicy} from "@/lib/platform/policy";
export default function Catalogue({section,products,account,category,settings}:{settings:SitePolicy;section:string;products:Product[];account:Account|null;category:string}){
  const planBenefits=benefits(settings);
  const kind=section==="pricing"?"plan":section==="themes"?"theme":categories.some(([k])=>k===category)?category:"credits";
  const filtered=products.filter(item=>item.kind===kind).sort((a,b)=>a.price_kurus-b.price_kurus||a.name.localeCompare(b.name,"tr"));
  return <>
    {section==="store"&&<nav className="tabs" aria-label="Ürün kategorisi">{categories.map(([id,name])=><Link key={id} href={"/store?category="+id} aria-current={id===kind?"page":undefined}>{name}</Link>)}</nav>}
    <div className="product-grid">{filtered.map(p=>{
      const id=p.access_ids[0], theme=themes[id], included=p.kind==="plan"?account?.plan===p.id:
        p.kind==="theme"?(!p.price_kurus||account?.themes.includes(id)):p.kind==="league"?(!p.price_kurus||p.access_ids.every(l=>account?.leagues.includes(l))):false;
      return <article key={p.id} className="card product-card">
        {p.kind==="theme"&&<ArenaSample themeId={id}/>}
        {p.id==="credits-500"&&<span className="pill">Popüler Paket</span>}{p.id==="credits-1000"&&<span className="pill">Avantajlı Paket</span>}
        {p.kind==="theme"&&theme&&<span className="pill">{theme.tier}</span>}
        <h3>{p.name}</h3><strong className="price">{p.price_kurus?money(p.price_kurus):"Ücretsiz"} {(p.kind==="plan"&&p.price_kurus>0||p.id==="daily-video")&&<small>/ ay</small>}</strong>
        {p.kind==="plan"&&<ul>{planBenefits[p.id]?.map(x=><li key={x}>{x}</li>)}</ul>}
        {p.kind==="credits"&&<><p>Kredi başına {money(p.price_kurus/p.quantity)} · Süresiz</p>{p.quantity>100&&(()=>{const base=products.find(x=>x.id==="credits-100");if(!base||!base.price_kurus)return null;const saving=Math.round(100*(1-p.price_kurus/p.quantity/(base.price_kurus/base.quantity)));return saving>0?<p>100 kredi paketine göre birim fiyat %{saving} daha düşük.</p>:null})()}</>}
        {p.kind==="league"&&<p>{p.access_ids.map(leagueName).join(" · ")}</p>}
        {p.id==="watermark"&&<p>Haftalık indirme hakkını koruyarak tüm videolarından filigranı kalıcı olarak kaldır.</p>}
        {p.id==="daily-video"&&<p>Free üyelikte günlük bir filigransız indirme. Kullanılmayan günlük haklar birikmez.</p>}
        {p.description&&<p>{p.description}</p>}
        {p.kind==="theme"&&<p>Kalıcı saha erişimi. Maç ve turnuva modlarında kullanılabilir.</p>}
        {included?<Link className="button" href={p.kind==="theme"?"/simulate?theme="+id:p.kind==="league"?"/simulate?league="+id:"/dashboard"}>{p.kind==="plan"?"Panelime git":"Stüdyoda aç"}</Link>
          :p.id==="free"?<Link className="button primary" href="/register">Ücretsiz başla</Link>:<>{(p.kind==="league"||p.kind==="theme")&&<span className="muted flex items-center gap-2"><LockKeyhole size={14}/> Kilitli</span>}<Purchase name={p.name} productId={p.id}/></>}
      </article>})}</div>
    {kind==="plan"&&<p className="notice">Free ve Plus maçları {settings.match_cost} kredi, turnuvaları {settings.tournament_cost} kredi kullanır.</p>}{!filtered.length&&<p className="empty">Bu kategoride gösterilecek ürün bulunmuyor.</p>}
  </>;
}
