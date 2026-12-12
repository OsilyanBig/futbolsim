import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createContext,runInContext} from "node:vm";
import ts from "typescript";

function load(path,imports,globals={}){
  const src=readFileSync(new URL("../lib/"+path+".ts",import.meta.url),"utf8");
  const js=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const exports={};
  runInContext(js,createContext({exports,require:key=>{assert.ok(key in imports,key);return imports[key];},...globals}));
  return exports;
}
test("5× tournament traverses identical fixed physics steps and match outcome in one fifth of the frames",()=>{
  function run(speed){
    let time=0,frame,steps=0,result,seed=13;
    const math=Object.create(Math);
    math.random=()=>((seed=(seed*1664525+1013904223)>>>0)/2**32);
    const globals={Math:math,performance:{now:()=>time},requestAnimationFrame:cb=>{frame=cb;return 1;},cancelAnimationFrame:()=>{}};
    const constants=load("sim/constants",{},globals);
    const phys=load("sim/physics",{"./constants":constants},globals);
    const {MatchEngine}=load("sim/engine",{"./constants":constants,"./physics":{...phys,stepWorld:(world,dt,events)=>{
      steps++;assert.equal(dt,constants.FIXED_DT);phys.stepWorld(world,dt,events);
    }},"./renderer":{render(){}}},globals);
    const sound=new Proxy({},{get:()=>()=>{}});
    const engine=new MatchEngine({getContext:()=>({})},sound,{title:"",caption:"",teams:[{name:"A",color:"#ff0000"},{name:"B",color:"#00ff00"}],
      simulationSpeed:speed,extraTime:false,goldenGoal:false,goalSpeed:1},{onFinished:r=>result=r});
    engine.start();let frames=0;
    while(!result && frames<6000){time+=25;frame(time);frames++;}
    assert.ok(result);return{frames,steps,score:[...result.score]};
  }
  const normal=run(1),fast=run(5);
  assert.equal(fast.frames,Math.ceil(normal.frames/5));assert.equal(fast.steps,normal.steps);assert.deepEqual(fast.score,normal.score);
});
test("Chunk recorder flushes pending writes before export, leaves mixed audio alone, and cleans up on release",async()=>{
  let media,closed=false,removed=false,videoStopped=false,audioStopped=false;
  const output=[],track={stop(){videoStopped=true;}},audioTrack={stop(){audioStopped=true;}};
  const disk={async getFileHandle(){return {async createWritable(){return {async write(b){await Promise.resolve();output.push(b);},async close(){closed=true;}};},async getFile(){assert.ok(closed);return new Blob(output);}};},async removeEntry(){removed=true;}};
  class Recorder{
    state="inactive";mimeType="video/mp4";
    constructor(stream){assert.equal(stream.tracks.length,2);media=this;}
    start(ms){assert.equal(ms,1000);this.state="recording";}
    stop(){this.state="inactive";queueMicrotask(()=>{this.ondataavailable({data:new Blob(["c"])});this.onstop();});}
  }
  const {SeasonRecorder}=load("recorder/seasonRecorder",{"./videoRecorder":{detectRecorderSupport:()=>({supported:true,mimeType:"video/mp4"})}},
    {Blob,crypto,MediaRecorder:Recorder,MediaStream:class{constructor(tracks){this.tracks=tracks;}},navigator:{storage:{getDirectory:async()=>disk,estimate:async()=>({quota:10e9,usage:0})}}});
  const rec=new SeasonRecorder();await rec.prepare(380,assert.fail);
  rec.start({captureStream:()=>({getVideoTracks:()=>[track],getTracks:()=>[track]})},{getAudioTracks:()=>[audioTrack]});
  for(const content of ["aaa","bb"])media.ondataavailable({data:new Blob([content])});
  const file=await rec.stop(true);assert.equal(await file.blob.text(),"aaabbc");assert.equal(file.extension,"mp4");
  assert.equal(videoStopped,true);assert.equal(audioStopped,false);assert.equal(removed,false);
  await file.release();assert.equal(removed,true);
});
test("Long recording is refused before charging when local storage is unavailable",async()=>{
  const {SeasonRecorder}=load("recorder/seasonRecorder",{"./videoRecorder":{detectRecorderSupport:()=>({supported:true})}},{crypto,navigator:{}});
  await assert.rejects(new SeasonRecorder().prepare(380,()=>{}),/kayıt alanı/);
});

test("Full-HD idle broadcast draws the arena, score and fixture; watermark stays above the progress bar and left of the pitch",()=>{
  const {drawBroadcast}=load("sim/cup",{"./renderer":{drawBadge(){}}});
  const {drawWatermark}=load("sim/watermark",{});
  const {Competition,standings}=load("sim/fixtures",{});
  const cup=new Competition("league",4);
  const teams=cup.ids.map(id=>({name:"Takım "+id}));
  const rects=[],texts=[];
  let sx=1,sy=1;
  const ctx={
    canvas:{width:1920,height:1080},
    save(){},restore(){sx=1;sy=1;},scale(x,y){sx*=x;sy*=y;},
    createLinearGradient:()=>({addColorStop(){}}),
    fillRect(x,y,w,h){rects.push({kind:"fill",x:x*sx,y:y*sy,w:w*sx,h:h*sy});},
    drawImage(img,...args){const [x,y,w,h]=args.slice(-4);rects.push({kind:img.kind,x:x*sx,y:y*sy,w:w*sx,h:h*sy});},
    fillText(t){texts.push(t);}
  };
  drawBroadcast(ctx,{name:"Test ligi"},{kind:"logo"},cup,teams,{kind:"pitch"},undefined,0,standings(cup.ids,[]));
  drawWatermark(ctx,{kind:"watermark",naturalWidth:320,naturalHeight:275});
  const pitch=rects.find(r=>r.kind==="pitch"),mark=rects.find(r=>r.kind==="watermark");
  const progress=rects.find(r=>r.kind==="fill"&&r.h===9&&r.w>100);
  assert.ok(pitch && progress && mark);
  assert.ok(mark.y+mark.h<progress.y && mark.x+mark.w<pitch.x);
  assert.ok(texts.includes("0 – 0") && texts.includes("PUAN DURUMU") && texts.includes("0 / 12 maç tamamlandı"));
});
