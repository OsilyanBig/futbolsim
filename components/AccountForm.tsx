"use client";
import Link from "next/link";
import {useState} from "react";
import {browserClient} from "@/lib/supabase/client";

const titles={login:"Giriş yap",register:"Hesap oluştur","forgot-password":"Şifremi unuttum","reset-password":"Yeni şifre belirle"};
export default function AccountForm({mode}:{mode:keyof typeof titles}) {
 const [status,setStatus]=useState(""),[busy,setBusy]=useState(false);
 async function submit(form:FormData){
  setBusy(true);setStatus("");
  try {
   const auth=browserClient().auth,email=String(form.get("email")||""),password=String(form.get("password")||"");
   const callback=location.origin+"/auth/callback";
   const ref=new URLSearchParams(location.search).get("ref")?.slice(0,63);
   if(form.get("provider")==="google"){
    const options={redirectTo:ref?callback+"?ref="+encodeURIComponent(ref):callback};
    const user=(await auth.getUser()).data.user;
    const {error}=user?.is_anonymous
      ?await auth.linkIdentity({provider:"google",options})
      :await auth.signInWithOAuth({provider:"google",options});
    if(error) throw error;return;
   }
   if(mode==="login"){const {error}=await auth.signInWithPassword({email,password});if(error)throw error;location.assign("/dashboard");}
   if(mode==="register"){
    const user=(await auth.getUser()).data.user;
    if(user?.is_anonymous){
     const {error}=await auth.updateUser({email,data:{referral_code:ref}},{emailRedirectTo:callback+"?next=password"});if(error)throw error;
    }else{
     const {error}=await auth.signUp({email,password,options:{emailRedirectTo:callback,data:{referral_code:ref}}});if(error)throw error;
    }
    setStatus("E-postandaki doğrulama bağlantısını aç.");
   }
   if(mode==="forgot-password"){const {error}=await auth.resetPasswordForEmail(email,{redirectTo:callback+"?next=password"});if(error)throw error;setStatus("Bu adres kayıtlıysa şifre yenileme bağlantısı gönderildi.");}
   if(mode==="reset-password"){const {error}=await auth.updateUser({password});if(error)throw error;location.assign("/dashboard");}
  }catch(e){setStatus(e instanceof Error?e.message:"İşlem tamamlanamadı.");}finally{setBusy(false);}
 }
 return <main className="mx-auto my-16 max-w-md rounded-3xl border border-slate-500/30 p-8"><h1 className="mb-6 text-3xl font-bold">{titles[mode]}</h1>
 <form action={submit} className="grid gap-4">{mode!=="reset-password"&&<label>E-posta<input className="block w-full rounded-lg border p-3" name="email" type="email" autoComplete="email" required/></label>}
 {mode!=="forgot-password"&&<label>Şifre<input className="block w-full rounded-lg border p-3" name="password" type="password" minLength={mode==="login"?1:8} autoComplete={mode==="login"?"current-password":"new-password"} required/></label>}
 <button disabled={busy} className="rounded-lg bg-emerald-400 p-3 font-bold text-black">{titles[mode]}</button></form>
 {(mode==="login"||mode==="register")&&<form action={submit}><button disabled={busy} name="provider" value="google" className="mt-4 w-full rounded-lg border p-3">Google ile devam et</button></form>}
 <p role="status" className="mt-3">{status}</p><nav className="mt-6 flex flex-wrap gap-4 text-sm"><Link href="/login">Giriş</Link><Link href="/register">Kayıt</Link><Link href="/forgot-password">Şifremi unuttum</Link></nav></main>;
}
