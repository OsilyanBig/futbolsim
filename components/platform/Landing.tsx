import Link from "next/link";
import { ArrowRight, ArrowUpRight, Download, Layers3, MonitorPlay, Smartphone, Trophy, Video } from "lucide-react";
import ArenaSample from "./ArenaSample";

import {publicSettings} from "@/lib/platform/settings";
import {weeklyEntitlement} from "@/lib/platform/policy";
export default async function Landing(){const settings=await publicSettings();return <main className="portal landing">
  <section className="hero"><div className="hero-copy"><p className="eyebrow"><Video size={15}/> FUTBOL VİDEO STÜDYOSU</p>
    <h1>Maç senin.<br/><em>Yayın senin.</em></h1>
    <p className="lead">Futbol simülasyonları oluştur. Videolarını kaydet. İçeriklerini paylaş.</p>
    <p className="muted">Favori takımlarını dönen kalede karşılaştır. Tek maçtan turnuva finaline, kendi futbol yayınını tarayıcında hazırla.</p>
    <div className="actions"><Link className="button primary" href="/simulate">Ücretsiz simülasyon yap <ArrowUpRight size={18}/></Link><Link className="button" href="/pricing">Paketleri incele</Link></div>
  </div><div className="hero-preview"><div className="preview-top"><span className="status-dot"/> Saha ön izlemesi <span>CLASSIC ARENA</span></div><ArenaSample animated/><div className="preview-foot"><span><i/> Yeşiller</span><span className="mono">DÖNEN KALE</span><span>Mercan <i/></span></div></div></section>
  <section><div className="section-heading"><h2>Stüdyonu seç</h2><span className="muted">İki format, iki yayın akışı</span></div>
  <div className="tile-grid"><Link className="feature-card" href="/simulate"><Smartphone/><div><h3>Tek maç</h3><p>İki takım, bir arena. Shorts ve Reels için 9:16 maç videosu.</p></div><ArrowUpRight/></Link>
  <Link className="feature-card" href="/turnuva"><Trophy/><div><h3>Turnuva ve lig</h3><p>Eşleşmeleri, puan tablosunu ve finali tek yatay videoda izle.</p></div><ArrowUpRight/></Link></div></section>
  <section><h2>İlk videonu oluştur</h2><div className="three-grid">{[[Layers3,"Takımlarını seç","Ligini, takımlarını ve saha temasını belirle."],[MonitorPlay,"Maçı oynat","Canlı skor, sesler ve gol efektleri sahaya eşlik etsin."],[Download,"Videonu indir","Kaydı tamamla ve videoyu cihazına indir."]] .map(([Icon,title,desc])=>{const Symbol=Icon as typeof Layers3;return <article className="card" key={String(title)}><Symbol size={24}/><h3>{String(title)}</h3><p>{String(desc)}</p></article>})}</div></section>
  <section className="band"><div><p className="eyebrow">SAHA TASARIMI</p><h2>Yayınına uygun bir arena.</h2><p>Klasik çimden neon ışıklara, on iki sahanın görünümünü incele.</p></div><Link href="/themes" className="button">Temaları keşfet <ArrowRight size={16}/></Link></section>
  <section><div className="section-heading"><h2>Üyelik seçenekleri</h2><Link href="/pricing">Tüm hakları karşılaştır →</Link></div><div className="three-grid">{[["Free","0",weeklyEntitlement("free",settings)],["Plus","250",weeklyEntitlement("plus",settings)],["Pro","400","Sınırsız simülasyon ve indirme"]].map(([plan,price,desc])=><div className="card" key={plan}><h3>{plan}</h3><strong className="price">{price} TL <small>/ ay</small></strong><p>{desc}</p></div>)}</div></section>
  <section><h2>Sık sorulanlar</h2>{[["İlk maçımı nasıl denerim?","Bir Süper Lig maçını misafir olarak deneyebilirsin. Videoyu indirmek ve turnuva başlatmak için hesap gerekir."],["Videolar nerede saklanıyor?","Kayıt tarayıcında oluşturulur. Tamamlandığında dosyayı cihazına indirebilirsin."],["Krediler ne zaman yenilenir?","Haftalık haklar pazartesi Türkiye saatiyle 00.00’da yenilenir. Satın alınmış ve referans kredileri ayrı tutulur."]].map(([q,a])=><details className="faq" key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
</main>;}

