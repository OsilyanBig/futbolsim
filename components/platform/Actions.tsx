"use client";
import { useEffect,useRef,useState } from "react";
import { Check, Clipboard, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

export function Purchase({name,productId}:{name:string;productId:string}){
  const [open,setOpen]=useState(false);
  const [message,setMessage]=useState(""),[busy,setBusy]=useState(false);
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{if(open)ref.current?.showModal();},[open]);
  return <><button className="button" disabled={busy} onClick={async()=>{
    setBusy(true);try{const response=await fetch("/api/orders",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({productId,requestId:crypto.randomUUID()})});const result=await response.json();setMessage(result.error??"Sipariş durumunu ödeme panelinden kontrol edebilirsin.");}catch{setMessage("Mağazaya bağlanılamadı. Tekrar dene.");}finally{setBusy(false);setOpen(true);}
  }}>{busy?"Kontrol ediliyor…":"Satın al"}</button>
    {open&&<dialog ref={ref} className="shop-dialog" aria-label="Ödeme bilgisi" onClose={()=>setOpen(false)}>
      <button className="icon-button close" aria-label="Kapat" onClick={()=>ref.current?.close()}><X size={17}/></button>
      <h3>{name}</h3><p>{message}</p><button className="button primary" onClick={()=>ref.current?.close()}>Tamam</button></dialog>}</>
}
export function CopyReferral({code}:{code:string}){
  const [link,setLink]=useState(""),[done,setDone]=useState(false),[error,setError]=useState(false);
  useEffect(()=>{setLink(new URL("/register?ref="+encodeURIComponent(code),window.location.origin).href)},[code]);
  return <div><label className="muted" htmlFor="referral-link">Davet bağlantın</label><div className="actions"><input className="input wide-input" id="referral-link" readOnly value={link} onFocus={e=>e.target.select()}/>
    <button className="button" onClick={async()=>{try{await navigator.clipboard.writeText(link);setDone(true);setError(false)}catch{setError(true)}}}>{done?<Check size={16}/>:<Clipboard size={16}/>} {done?"Kopyalandı":"Kopyala"}</button></div>{error&&<p role="status">Bağlantıyı seçip kopyalayabilirsin.</p>}</div>
}
export function ActionForm({action,children,label,admin=false,params={}}:{action:string;children?:React.ReactNode;label:string;admin?:boolean;params?:Record<string,unknown>}){
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(""); const router=useRouter(),reduce=useReducedMotion();const req=useRef<string>("");
  return <form onSubmit={async e=>{e.preventDefault();if(busy)return;const fields=Object.fromEntries(new FormData(e.currentTarget));setBusy(true);setMessage("");
    try{if(!req.current)req.current=crypto.randomUUID();const res=await fetch(admin?"/api/admin":"/api/account",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...fields,...params,action,requestId:req.current})});const data=await res.json();if(!res.ok)throw Error(data.error||"İşlem tamamlanamadı.");setMessage("Kaydedildi.");req.current="";router.refresh()}catch(err){setMessage(err instanceof Error?err.message:"Bağlantı kurulamadı.")}finally{setBusy(false)}
  }} onChange={()=>{req.current="";setMessage("")}}>{children}<button disabled={busy} className="button">{busy?"İşleniyor…":label}</button><AnimatePresence>{message&&<motion.p role="status" initial={reduce?false:{opacity:0}} animate={{opacity:1}}>{message}</motion.p>}</AnimatePresence></form>
}

