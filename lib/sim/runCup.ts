import { SoundEngine } from "../audio/soundEngine";
import { MatchEngine,type EngineStatus } from "./engine";
import { H,W } from "./constants";
import { drawBroadcast,shootout } from "./cup";
import { Competition,standings } from "./fixtures";
import type { Team,MatchResult } from "./types";
import { drawWatermark } from "./watermark";
import type { Organization } from "../catalogIds";

interface Options {
  canvas:HTMLCanvasElement;sound:SoundEngine;org:Organization;teams:Team[];logo:HTMLImageElement;
  themeId:string;mark:HTMLImageElement|null;signal:AbortSignal;onStatus:(text:string)=>void;onStart:()=>void;
}
export async function runCup({canvas,sound,org,teams,logo,themeId,mark,signal,onStatus,onStart}:Options) {
  const ctx=canvas.getContext("2d")!;
  const pitch=document.createElement("canvas"); pitch.width=W;pitch.height=H;
  const cup=new Competition(org.format,teams.length);
  const start=performance.now();
  let engine:MatchEngine|undefined,status:EngineStatus|undefined,penalties:[number,number]|undefined;
  let tableKey="",table:ReturnType<typeof standings>=[];
  const draw=(now:number)=>{
    const current=cup.games[Math.min(cup.completed,cup.total-1)];
    const key=cup.completed+"|"+(status?.score.join("-")??"");
    if(!current.knockout && key!==tableKey) {
      tableKey=key;
      const ids=current.group===undefined?cup.ids:cup.groups[current.group];
      const games=cup.games.slice(0,cup.completed);
      if(cup.champion===undefined && status)games.push({...current,score:status.score});
      table=standings(ids,games);
    }
    drawBroadcast(ctx,org,logo,cup,teams,pitch,status,(now-start)/1000,table,penalties);
    if(mark)drawWatermark(ctx,mark);
  };
  function playUntil(done:(seconds:number)=>boolean) {
    return new Promise<void>((resolve,reject)=>{
      signal.throwIfAborted();
      const from=performance.now();let frame=0,last=-Infinity;
      const abort=()=>{cancelAnimationFrame(frame);reject(signal.reason);};
      signal.addEventListener("abort",abort,{once:true});
      function tick(now:number) {
        try{
          if(now-last>=30){draw(now);last=now;}
          if(done((now-from)/1000)){signal.removeEventListener("abort",abort);resolve();}
          else frame=requestAnimationFrame(tick);
        }catch(e){signal.removeEventListener("abort",abort);reject(e);}
      }
      tick(from);
    });
  }
  try {
    draw(start);onStart();
    while(cup.completed<cup.total){
      const m=cup.games[cup.completed];status=undefined;penalties=undefined;
      onStatus(`${cup.completed+1}/${cup.total} · ${m.round} · ${teams[m.home].name} – ${teams[m.away].name}`);
      let result:MatchResult|undefined;
      engine=new MatchEngine(pitch,sound,{teams:[teams[m.home],teams[m.away]],themeId,simulationSpeed:5,
        title:org.name,caption:"",extraTime:false,goldenGoal:false,goalSpeed:1},
        {onStatus:s=>{status=s;},onFinished:r=>{result=r;}});
      engine.start(); await playUntil(()=>!!result); engine.destroy();
      if(m.knockout && result!.winner===null){
        const kicks=shootout();
        await playUntil(t=>{const n=Math.floor(t*3);penalties=n?kicks[Math.min(n,kicks.length)-1]:[0,0];return n>kicks.length;});
      }
      cup.finish(result!.score,penalties);
    }
    onStatus("Şampiyon · "+teams[cup.champion!].name);
    await playUntil(t=>t>=4);
    return cup;
  } finally {engine?.destroy();}
}
