"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Activity, ArrowUpRight, CircleUserRound, House, Menu, Moon, ShoppingBag, Sun, Trophy, X, Monitor } from "lucide-react";

const links = [
  {href:"/",text:"Ana sayfa", icon:House},{href:"/simulate",text:"Simülasyon",icon:Activity},
  {href:"/turnuva",text:"Turnuva",icon:Trophy},{href:"/store",text:"Mağaza",icon:ShoppingBag},{href:"/profile",text:"Profil",icon:CircleUserRound}
];
export function ThemeControl() {
  const [mode,setMode]=useState("system");
  useEffect(()=>{setMode(localStorage.getItem("fs-appearance") || "system");},[]);
  const next = mode==="system"?"light":mode==="light"?"dark":"system";
  const labels: Record<string,string> = {system:"Sistem",light:"Açık",dark:"Koyu"};
  const Icon=mode==="system"?Monitor:mode==="light"?Sun:Moon;
  return <button className="icon-button" title={labels[mode]+" görünüm · "+labels[next]+" görünüme geç"} aria-label={labels[next]+" görünüme geç"} onClick={()=>{
    document.documentElement.dataset.appearance=next;localStorage.setItem("fs-appearance",next);setMode(next);
  }}><Icon size={18}/></button>;
}
export function Shell(){
  const path=usePathname(), [open,setOpen]=useState(false);
  useEffect(()=>{setOpen(false)},[path]);
  return <>
    <a className="skip" href="#content">İçeriğe geç</a>
    <header className="sitebar"><nav className="navrow" aria-label="Ana gezinme"><Link href="/" className="brand"><span className="brand-mark"><Activity size={22} strokeWidth={3}/></span>Futbol<span>sim</span></Link>
      <div className="desktop-nav">{[...links.slice(1,4),{href:"/themes",text:"Temalar"},{href:"/pricing",text:"Paketler"}].map(item=><Link key={item.href} aria-current={path===item.href?"page":undefined} href={item.href}>{item.text}</Link>)}</div>
      <div className="nav-end"><ThemeControl/><Link href="/dashboard" className="small-link">Panelim <ArrowUpRight size={15}/></Link><button className="icon-button mobile-menu" aria-label="Gezinme menüsü" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?<X size={19}/>:<Menu size={19}/>}</button></div>
    </nav>{open&&<div className="extra-nav">{[["/dashboard","Panelim"],["/themes","Temalar"],["/pricing","Paketler"],["/history","Geçmiş"],["/settings","Ayarlar"]].map(([href,label])=><Link key={href} href={href}>{label}</Link>)}</div>}</header>
    <nav aria-label="Mobil gezinme" className="bottomnav">{links.map(({href,text,icon:Icon})=><Link key={href} href={href} aria-current={path===href?"page":undefined}><Icon size={19}/>{text}</Link>)}</nav>
  </>;
}
export function Footer(){return <footer className="sitefooter"><Link href="/" className="brand">Futbol<span>sim</span></Link><div>{[["/terms","Koşullar"],["/privacy","Gizlilik"],["/refund-policy","İade"],["/contact","İletişim"]].map(([href,text])=><Link key={href} href={href}>{text}</Link>)}</div></footer>}

