"use client";

import { useEffect, useRef, useState } from "react";
import catalog from "@/lib/catalog.json";
import { loadImageFromUrl } from "@/lib/logo";
import { SoundEngine } from "@/lib/audio/soundEngine";
import { detectRecorderSupport, safeFileName, VideoRecorder } from "@/lib/recorder/videoRecorder";
import { runCup } from "@/lib/sim/runCup";

const pool = catalog.groups["Şampiyonlar Ligi"];
const starting = ["Galatasaray", "Real Madrid", "Bayern Münih", "Liverpool", "Barcelona", "Inter", "Fenerbahçe", "Manchester City"];
const button = "rounded-lg border border-white/20 px-4 py-2 font-semibold hover:border-amber-300 disabled:opacity-40";
function drawTeams() {
  const names = pool.map(t => t.name);
  for (let i = names.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [names[i], names[j]] = [names[j], names[i]];
  }
  return names.slice(0, 8);
}

export default function Tournament() {
  const [names, setNames] = useState(starting);
  const [name, setName] = useState("Şampiyonlar Kupası");
  const [state, setState] = useState("idle");
  const [message, setMessage] = useState("");
  const [file, setFile] = useState<{url: string; name: string} | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const active = useRef<AbortController | null>(null);
  const sound = useRef<SoundEngine | null>(null);
  const busy = ["prepare", "play", "save"].includes(state);
  useEffect(() => () => { active.current?.abort(); sound.current?.dispose(); }, []);
  useEffect(() => () => { if (file) URL.revokeObjectURL(file.url); }, [file]);

  async function start(record: boolean) {
    if (active.current || !canvas.current) return;
    const controller = new AbortController();
    active.current = controller;
    const rec = new VideoRecorder();
    const title = name.trim() || "Şampiyonlar Kupası";
    setState("prepare"); setMessage("Takımlar hazırlanıyor…");
    try {
      if (record) {
        const support = detectRecorderSupport();
        if (!support.supported) throw new Error(support.reason);
      }
      const audio = sound.current ??= new SoundEngine();
      await audio.init();
      const teams = await Promise.all(names.map(async n => {
        const t = pool.find(team => team.name === n)!;
        return { ...t, logo: await loadImageFromUrl(new URL(t.logo, location.origin).href) };
      }));
      controller.signal.throwIfAborted();
      setState("play");
      const champion = await runCup(canvas.current, audio, title, teams, controller.signal, setMessage, () => {
        if (record) rec.start(canvas.current!, audio.getStream(), 30);
      });
      setState("save");
      if (record) {
        setMessage("Video hazırlanıyor…");
        const blob = await rec.stop();
        controller.signal.throwIfAborted();
        if (!blob?.size) throw new Error("Video oluşturulamadı.");
        setFile({url: URL.createObjectURL(blob), name: safeFileName(title) + "." + rec.extension});
      }
      setState("done"); setMessage("Şampiyon · " + champion);
    } catch (e) {
      if (rec.isRecording) await rec.stop();
      if (!controller.signal.aborted) { setState("idle"); setMessage(e instanceof Error ? e.message : "Turnuva başlatılamadı."); }
      else if (canvas.current) { setState("idle"); setMessage("Turnuva durduruldu."); }
    } finally { active.current = null; }
  }
  return <main className="mx-auto max-w-6xl space-y-6 px-5 py-8">
    <a className="text-sm text-cyan-300" href="/">← Shorts stüdyosu</a>
    <header><p className="mt-5 text-xs font-bold tracking-widest text-amber-300">UZUN VİDEO · 16:9</p>
      <h1 className="mt-2 text-4xl font-black">Turnuva stüdyosu</h1>
      <p className="mt-2 text-slate-400">Sekiz takımı eşleştir. Çeyrek finalden kupa törenine kadar yaklaşık 10 dakikalık tek video kaydet.</p></header>
    <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-slate-900">
      <canvas className="block aspect-video w-full" ref={canvas} width={1280} height={720} aria-label="Turnuva yayını"/>
      {state === "idle" && <div className="absolute inset-0 flex flex-col items-center justify-center bg-linear-to-br from-slate-800 to-slate-950">
        <span className="text-xs font-bold tracking-widest text-amber-300">ÇEYREK FİNAL · AÇILIŞ MAÇI</span>
        <strong className="mt-3 text-center text-xl sm:text-4xl">{names[0]} – {names[1]}</strong></div>}
    </div>
    <p role="status" className="text-amber-200">{message}</p>
    <fieldset disabled={busy} className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3"><label className="grid gap-1 text-sm">Turnuva adı
        <input className="rounded-lg bg-slate-800 px-3 py-2" value={name} maxLength={48} onChange={e => setName(e.target.value)}/></label>
        <button className={button} onClick={() => setNames(drawTeams())}>Yeni kura çek</button></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[0,1,2,3].map(pair =>
        <div key={pair} className="space-y-2 rounded-xl border border-white/10 p-3">
          <h2 className="text-xs font-bold text-amber-300">ÇEYREK FİNAL {pair + 1}</h2>
          {[pair * 2, pair * 2 + 1].map(i => <select key={i} aria-label={`Çeyrek final ${pair + 1}, takım ${i % 2 + 1}`} value={names[i]}
            onChange={e => setNames(names.map((n, j) => j === i ? e.target.value : n))} className="w-full rounded bg-slate-800 p-2">
            {pool.map(t => <option key={t.name} disabled={names.includes(t.name) && names[i] !== t.name}>{t.name}</option>)}</select>)}
        </div>)}</div>
    </fieldset>
    <div className="flex flex-wrap gap-3">
      <button disabled={busy} className={button + " bg-amber-300 text-slate-950"} onClick={() => start(true)}>Turnuvayı kaydet</button>
      <button disabled={busy} className={button} onClick={() => start(false)}>Kayıtsız oynat</button>
      {busy && <button disabled={state === "save"} className={button} onClick={() => active.current?.abort()}>İptal et</button>}
      {file && <a href={file.url} download={file.name} className={button}>Son videoyu indir · {file.name}</a>}
    </div><p className="text-sm text-slate-400">Kayıt gerçek zamanlıdır. Sekmeyi açık ve ön planda tut. Berabere biten maçlarda penaltı serisi süreyi uzatabilir.</p>
  </main>;
}
