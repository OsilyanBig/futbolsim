"use client";
import Link from "next/link";
import { useEffect,useRef,useState } from "react";
import { MatchEngine } from "@/lib/sim/engine";
import { drawBroadcast } from "@/lib/sim/cup";
import { W,H } from "@/lib/sim/constants";
import { drawRoster,organizations } from "@/lib/catalogIds";
import { loadImageFromUrl } from "@/lib/logo";
import { SoundEngine } from "@/lib/audio/soundEngine";
import { SeasonRecorder,type SeasonVideo } from "@/lib/recorder/seasonRecorder";
import { downloadBlob,safeFileName } from "@/lib/recorder/videoRecorder";
import { loadWatermark } from "@/lib/sim/watermark";
import { runCup } from "@/lib/sim/runCup";
import { themes } from "@/lib/sim/themes";
import { Competition,standings } from "@/lib/sim/fixtures";
import { useAccess,studio,useStartSession,finishSession,exportSession,StudioError } from "@/lib/sim/studioClient";
import StudioNotice from "@/components/StudioNotice";

const button="rounded-xl border border-emerald-400/40 px-4 py-3 font-semibold disabled:opacity-40";
export default function Tournament(){
  const {access,error:accessError,setAccess}=useAccess();
  const startSession=useStartSession();
  const [leagueId,setLeague]=useState("super-lig"),[themeId,setTheme]=useState("classic");
  const org=organizations.find(o=>o.id===leagueId)!;
  const [roster,setRoster]=useState<string[]>(()=>organizations[0].teamIds.slice(0,organizations[0].slots));
  const [state,setState]=useState("idle"),[message,say]=useState(""),[notice,setNotice]=useState(0);
  const [result,setResult]=useState<{cup:Competition;names:string[]}|null>(null);
  const [file,setFile]=useState<{video:SeasonVideo;session:string;name:string;summary:Record<string,unknown>}|null>(null);
  const canvas=useRef<HTMLCanvasElement>(null),active=useRef<AbortController|null>(null);
  const sound=useRef<SoundEngine|null>(null);
  const model={total:org.format==="league"?org.slots*(org.slots-1):org.format==="groups"?31:org.slots-1};
  const busy=["prepare","play","save"].includes(state);
  const cost=access?.guest?"Hesap gerekli":access?.unlimited?"Sınırsız":`${access?.tournamentCost??15} kredi`;
  useEffect(()=>{
    if(state!=="idle" || !canvas.current)return;
    let disposed=false;
    const target=canvas.current;
    async function preview(){
      const cup=new Competition(org.format,roster.length);
      const first=cup.games[0];
      const teams=roster.map(id=>{
        const team=org.teams.find(t=>t.id===id)!;
        return {...team,logo:null as HTMLImageElement|null};
      });
      const load=(path:string)=>loadImageFromUrl(new URL(path,location.origin).href);
      const [logo,left,right]=await Promise.all([load(org.logo),load(org.teams.find(t=>t.id===roster[first.home])!.logo),load(org.teams.find(t=>t.id===roster[first.away])!.logo)]);
      if(disposed)return;
      teams[first.home].logo=left;teams[first.away].logo=right;
      const pitch=document.createElement("canvas");pitch.width=W;pitch.height=H;
      const engine=new MatchEngine(pitch,new SoundEngine(),{title:org.name,caption:"",teams:[teams[first.home],teams[first.away]],themeId,
        simulationSpeed:5,extraTime:false,goldenGoal:false,goalSpeed:1});
      drawBroadcast(target.getContext("2d")!,org,logo,cup,teams,pitch,undefined,0,standings(cup.groups[first.group??0]??cup.ids,[]));
      engine.destroy();
    }
    void preview().catch(()=>{if(!disposed)say("Ön izleme yüklenemedi.");});
    return()=>{disposed=true;};
  },[org,roster,themeId,state]);
  function error(e:unknown){say(e instanceof Error?e.message:"İşlem tamamlanamadı.");if(e instanceof StudioError && [401,402,403,429].includes(e.status))setNotice(e.status);}
  function select(id:string){
    const next=organizations.find(o=>o.id===id)!;
    setLeague(id);setRoster(drawRoster(next).map(t=>t.id));setState("idle");setResult(null);
  }
  useEffect(()=>{
    const id=new URLSearchParams(location.search).get("replay");
    if(id && access)studio<{leagueId:string;themeId:string;teamIds:string[]}>(undefined,"?replay="+encodeURIComponent(id)).then(r=>{
      const next=organizations.find(o=>o.id===r.leagueId);
      if(!next || !access.leagues.includes(next.id) || r.teamIds.length!==next.slots)return;
      setLeague(next.id);setRoster(r.teamIds);setTheme(access.themes.includes(r.themeId)?r.themeId:"classic");
    }).catch(error);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[!!access]);
  useEffect(()=>()=>{active.current?.abort();sound.current?.dispose();},[]);
  useEffect(()=>()=>{if(file)void file.video.release();},[file]);

  async function start(record:boolean) {
    if(!canvas.current || active.current || !access)return;
    if(access.guest){setNotice(401);return;}
    const ctrl=new AbortController();active.current=ctrl;
    const rec=record?new SeasonRecorder():null;
    let id:string|undefined,completed=false;
    setState("prepare");say("Yayın hazırlanıyor…");setResult(null);
    try{
      const audio=sound.current??=new SoundEngine();
      await audio.init();
      await rec?.prepare(model.total,e=>ctrl.abort(e));
      const [logo,mark,teams]=await Promise.all([
        loadImageFromUrl(new URL(org.logo,location.origin).href),loadWatermark(),
        Promise.all(roster.map(async id=>{const t=org.teams.find(t=>t.id===id)!;return {...t,logo:await loadImageFromUrl(new URL(t.logo,location.origin).href)};}))]);
      ctrl.signal.throwIfAborted();
      const ticket=await startSession("tournament",leagueId,roster,themeId);
      id=ticket.sessionId;ctrl.signal.throwIfAborted();
      setState("play");
      const cup=await runCup({canvas:canvas.current,sound:audio,org,logo,mark:ticket.watermark?mark:null,
        teams,signal:ctrl.signal,themeId,onStatus:say,onStart:()=>rec?.start(canvas.current!,audio.getStream())});
      setState("save");
      const names=teams.map(t=>t.name),champion=names[cup.champion!];
      setResult({cup,names});
      const video=await rec?.stop(true);
      const summary={champion,matches:cup.total,teams:names,fixtures:cup.games,recorded:!!video,
        table:cup.format==="league"?standings(cup.ids,cup.games):undefined,
        groups:cup.groups.map(g=>standings(g,cup.games))};
      completed=true;
      if(video)setFile({video,session:ticket.sessionId,name:safeFileName(org.name)+"."+video.extension,summary});
      await finishSession(ticket.sessionId,summary);
      setState("done");say("Şampiyon · "+champion);
    }catch(e){
      if(!completed)await rec?.stop(false).catch(()=>{});
      if(id && !completed)await studio({action:"cancel",sessionId:id}).catch(()=>{});
      setState("idle");
      if(ctrl.signal.aborted && ctrl.signal.reason?.name==="AbortError")say("Turnuva durduruldu.");else error(e);
    }finally{active.current=null;}
  }
  async function download(){
    if(!file)return;
    try{await finishSession(file.session,file.summary);const r=await exportSession(file.session);setAccess(a=>a?{...a,remainingDownloads:r.remainingDownloads}:a);downloadBlob(file.video.blob,file.name);}
    catch(e){error(e);}
  }
  const format=org.format==="league"?"Çift devreli lig":org.format==="groups"?"4 grup · İlk iki takım çeyrek finale çıkar":"Tek maçlı eleme";
  return <main className="mx-auto max-w-6xl space-y-5 px-4 py-8">
    <header><p className="text-xs font-bold tracking-widest text-emerald-400">YATAY YAYIN · 1920 × 1080</p><h1 className="mt-2 text-4xl font-black">Turnuva stüdyosu</h1></header>
    <div className="relative overflow-hidden rounded-2xl bg-slate-900 text-white">
      <canvas ref={canvas} width={1920} height={1080} className="block aspect-video w-full" aria-label="Turnuva yayını"/>
      {state==="prepare" && <span className="absolute bottom-5 left-5 rounded-lg bg-black/80 px-3 py-2">Yayın hazırlanıyor…</span>}
    </div>
    <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
      <label>Organizasyon<select className="block w-full rounded-xl bg-slate-900 p-3 text-white" value={leagueId} onChange={e=>select(e.target.value)}>{organizations.map(o=><option key={o.id} value={o.id} disabled={!access?.leagues.includes(o.id)}>{access?.leagues.includes(o.id)?"":"Kilitli · "}{o.name}</option>)}</select></label>
      <label>Saha teması<select className="block w-full rounded-xl bg-slate-900 p-3 text-white" value={themeId} onChange={e=>setTheme(e.target.value)}>{Object.entries(themes).map(([id,t])=><option key={id} value={id} disabled={!access?.themes.includes(id)}>{access?.themes.includes(id)?"":"Kilitli · "}{t.name}</option>)}</select></label>
      <div><strong>{format}</strong><p className="text-sm">Özel simülasyon formatı · {org.format==="knockout"?"Eşitlikte penaltı serisi.":"Sıralama puan, averaj, atılan gol ve kura sırasına göre belirlenir."}</p>
      {org.group==="Millî takımlar" && <p className="text-sm">Katılımcılar ortak millî takım havuzundan seçilir.</p>}</div>
      <div className="flex items-center gap-4"><button className={button} onClick={()=>select(leagueId)}>Yeni kura çek</button><Link href="/store" className="text-sm underline">Lig paketleri</Link></div>
    </fieldset>
    <details><summary>Kura ve katılımcılar ({roster.length})</summary><p className="mt-2">{roster.map(id=>org.teams.find(t=>t.id===id)?.name).join(" · ")}</p></details>
    <p role="status">{message||accessError}</p>
    <div className="flex flex-wrap gap-3"><button disabled={busy||!access} className={button+" bg-emerald-400 text-slate-950"} onClick={()=>start(true)}>Simüle et ve kaydet · {cost}</button>
      <button disabled={busy||!access} className={button} onClick={()=>start(false)}>Kayıtsız simüle et · {cost}</button>
      {busy && <button disabled={state==="save"} className={button} onClick={()=>active.current?.abort()}>İptal et</button>}
      {file && <button disabled={busy} className={button} onClick={download}>Videoyu indir · {access?.remainingDownloads??"∞"} hak</button>}
    </div>
    <p className="text-sm">Tahmini yayın süresi {Math.ceil(model.total*11/60)} dk. Kayıt boyunca sekmeyi ön planda tut. Uzun kayıtlar desteklenen tarayıcılarda yerel diske yazılır.</p>
    {result && <section><h2 className="text-xl font-bold">Şampiyon · {result.names[result.cup.champion!]}</h2>
      {result.cup.format==="league" && <details><summary>Nihai puan durumu</summary>{standings(result.cup.ids,result.cup.games).map((r,i)=><p key={r.id}>{i+1}. {result.names[r.id]} · {r.points} puan · {r.gd} averaj</p>)}</details>}
      <details><summary>Tüm sonuçlar ({result.cup.total})</summary>{result.cup.games.map((g,i)=><p key={i}>{g.round} · {result.names[g.home]} {g.score?.join(" – ")} {result.names[g.away]} {g.penalties && "(pen. "+g.penalties.join(" – ")+")"}</p>)}</details>
    </section>}
    <StudioNotice code={notice} onClose={()=>setNotice(0)}/>
  </main>;
}
