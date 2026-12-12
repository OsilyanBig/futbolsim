"use client";
import { useEffect, useRef } from "react";
import { createBall } from "@/lib/sim/physics";
import { render, type RenderState } from "@/lib/sim/renderer";
import { H, W, ARENA } from "@/lib/sim/constants";

export default function ArenaSample({themeId="classic",animated=false}:{themeId?:string;animated?:boolean}){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=ref.current;if(!canvas)return;
    const ctx=canvas.getContext("2d");if(!ctx)return;
    let frame=0, visible=false, last=0;
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    const pitch=document.createElement("canvas");
    const field=pitch.getContext("2d");if(!field)return;
    const config={title:"Ön izleme",caption:"",themeId,extraTime:false,goldenGoal:false,goalSpeed:1,
      teams:[{name:"Yeşiller",color:"#21b99a",logo:null},{name:"Mercan",color:"#ec685b",logo:null}] as RenderState["config"]["teams"]};
    const balls=[createBall(0),createBall(1)];
    function paint(now:number){
      if(!ctx||!field||!canvas)return;
      if(pitch.width!==W){pitch.width=W;pitch.height=H;}
      const t=now/1600;
      for(const [i,b] of balls.entries()){b.x=ARENA.cx+Math.cos(t+i*3.5)*ARENA.R*.5;b.y=ARENA.cy+Math.sin(t*.8+i*3)*ARENA.R*.44;b.angle=t+i;}
      render(field,{config,balls,goalAngle:t*.4-1.3,score:[0,0],phase:"first",clockLabel:"0′",phaseLabel:"ÖN İZLEME",particles:[],overlays:[],shake:0,postFlash:[0,0],scorePulse:[0,0],netFlash:0,netFlashColor:"#fff",time:t});
      ctx.drawImage(pitch, 0, ARENA.cy-W/2, W,W,0,0,canvas.width,canvas.height);
      if(!animated){pitch.width=0;pitch.height=0;}
    }
    function tick(ts:number){if(!visible||document.hidden)return;if(ts-last>100){paint(ts);last=ts;}frame=requestAnimationFrame(tick);}
    function refresh(){cancelAnimationFrame(frame);if(!visible||document.hidden){pitch.width=0;pitch.height=0;return;}paint(0);if(animated&&!reduced.matches)frame=requestAnimationFrame(tick);}
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;refresh()});observer.observe(canvas);
    document.addEventListener("visibilitychange",refresh);reduced.addEventListener("change",refresh);
    return ()=>{observer.disconnect();document.removeEventListener("visibilitychange",refresh);reduced.removeEventListener("change",refresh);cancelAnimationFrame(frame);pitch.width=pitch.height=0;};
  },[themeId,animated]);
  return <canvas ref={ref} width={animated?540:300} height={animated?540:300} role="img" aria-label={themeId+" saha ön izlemesi"} className="arena-sample"/>;
}

