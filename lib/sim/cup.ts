import { drawBadge } from "./renderer";
import type { Team } from "./types";
import type { EngineStatus } from "./engine";
import { Competition, standings, type Game } from "./fixtures";
import type { Organization } from "../catalogIds";
export function shootout(): [number, number][] {
  let a = 0, b = 0;
  const kicks: [number, number][] = [];
  for (let pair = 1; ; pair++) {
    a += Number(Math.random() < 0.75);
    kicks.push([a, b]);
    if (pair <= 5 && (a > b + 6 - pair || b > a + 5 - pair)) break;
    b += Number(Math.random() < 0.75);
    kicks.push([a, b]);
    if (pair < 5 ? Math.abs(a - b) > 5 - pair : a !== b) break;
  }
  return kicks;
}

export function drawBroadcast(ctx:CanvasRenderingContext2D,org:Organization,logo:HTMLImageElement,cup:Competition,
  teams:Team[],pitch:HTMLCanvasElement,status:EngineStatus|undefined,elapsed:number,penalties?:[number,number]) {
  ctx.save(); ctx.scale(1.5,1.5);
  const gold="#84f1c2",dim="#a4b9bd",white="#f4fbf9";
  const final=cup.champion!==undefined,m=cup.games[Math.min(cup.completed,cup.total-1)];
  function label(value:string,x:number,y:number,size:number,color=white,width=675,weight=650){
    ctx.fillStyle=color; ctx.font=weight+" "+size+"px system-ui";ctx.fillText(value,x,y,width);
  }
  function smallGame(g:Game,y:number) {
    label(teams[g.home].name+" – "+teams[g.away].name,827,y,16,white,270);
    label(g.score?g.score.join(" – ")+(g.penalties?" p":""):"—",1120,y,17,gold,118);
  }
  const bg=ctx.createLinearGradient(0,0,1280,720);bg.addColorStop(0,"#122c32");bg.addColorStop(1,"#08171d");
  ctx.fillStyle=bg;ctx.fillRect(0,0,1280,720);
  ctx.drawImage(logo,30,20,42,42);label(org.name,87,52,29);label(m.round+"   ·   5×",820,50,21,gold);
  ctx.fillStyle="#305153";ctx.fillRect(30,76,1220,2);ctx.fillRect(785,95,2,536);
  ctx.textAlign="center";
  if(final){
    const champion=teams[cup.champion!];label("ŞAMPİYON",397,167,25,gold);
    drawBadge(ctx,champion,397,308,89);label(champion.name,397,497,57,white,670);
    for(let i=0;i<78;i++){
      const x=(i*277+Math.sin(elapsed+i)*17)%740,y=(i*131+elapsed*72)%570+78;
      ctx.fillStyle=i%2?gold:"#e5bd77";ctx.fillRect(x,y,4+(i%4),8);
    }
  }else{
    [m.home,m.away].forEach((id,side)=>{const x=side?612:176; drawBadge(ctx,teams[id],x,120,23);label(teams[id].name,x,169,23,white,240);});
    label((status?.score??[0,0]).join(" – "),395,132,48,gold);
    label(penalties?"Penaltılar "+penalties.join(" – "):(status?.clockLabel??"0′")+" · "+(status?.phaseLabel??"Başlama"),395,166,19,dim);
    ctx.drawImage(pitch,0,610,1080,1080,158,178,469,469);
  }
  ctx.textAlign="left";
  if(cup.format==="league" || (!m.knockout && cup.format==="groups")){
    const ids=m.group===undefined?cup.ids:cup.groups[m.group];
    label(m.group===undefined?"PUAN DURUMU":m.round.split(" · ")[0].toLocaleUpperCase("tr")+" · SIRALAMA",827,112,19,gold);
    label("O      AV       P",1093,112,15,dim);
    standings(ids,cup.games).slice(0,8).forEach((row,i)=>{
      const y=147+i*33;label(String(i+1),827,y,16,dim);drawBadge(ctx,teams[row.id],865,y-6,12);
      label(teams[row.id].name,888,y,16,white,191);label(String(row.played),1099,y,16);label(String(row.gd),1143,y,16);label(String(row.points),1204,y,16,gold);
    });
  }else{
    label("ELEME TABLOSU",827,112,19,gold);
    cup.games.filter(g=>g.round===m.round).slice(0,8).forEach((g,i)=>smallGame(g,151+i*32));
  }
  label("SON SONUÇLAR",827,433,16,gold);
  cup.games.slice(Math.max(0,cup.completed-3),cup.completed).forEach((g,i)=>smallGame(g,462+i*25));
  if(!final){
    label("SIRADAKİ MAÇLAR",827,557,16,gold);
    cup.games.slice(cup.completed+1,cup.completed+3).forEach((g,i)=>smallGame(g,586+i*26));
  }
  ctx.fillStyle="#25413e";ctx.fillRect(30,662,1220,6);ctx.fillStyle=gold;ctx.fillRect(30,662,1220*cup.completed/cup.total,6);
  label(cup.completed+" / "+cup.total+" maç tamamlandı",30,698,17,dim);
  const avg=cup.completed?elapsed/cup.completed:11;
  ctx.textAlign="right";label(final?"Turnuva tamamlandı":"Tahmini kalan · "+Math.ceil((cup.total-cup.completed)*avg/60)+" dk",1248,698,17,dim);
  ctx.restore();
}
