"use client";
import { useEffect, useRef } from "react";
export default function StudioNotice({code,onClose}:{code:number;onClose:()=>void}) {
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{if(code)ref.current?.showModal();else ref.current?.close();},[code]);
  return <dialog ref={ref} onClose={onClose} className="m-auto max-w-sm rounded-2xl bg-slate-900 p-6 text-white backdrop:bg-black/70">
    <h2 className="text-xl font-bold">{code===401?"Hesabınla devam et":"Kullanım hakkı gerekli"}</h2>
    <p className="my-3">{code===401?"Maçın bu sekmede kalır. Giriş işlemini yeni sekmede tamamlayabilirsin.":"Paketlerini ve kalan haklarını inceleyebilirsin."}</p>
    <div className="flex flex-wrap gap-4 text-emerald-300">{code===401?<><a target="_blank" rel="noreferrer" href="/login">Giriş yap</a><a target="_blank" rel="noreferrer" href="/register">Kayıt ol</a></>:<><a href="/store">Mağaza</a><a href="/pricing">Üyelikler</a></>}
    <button onClick={onClose}>Kapat</button></div>
  </dialog>;
}
