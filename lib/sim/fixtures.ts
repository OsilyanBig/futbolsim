export type Format = "league" | "groups" | "knockout";
export interface Game {
  home:number; away:number; round:string; knockout:boolean; group?:number;
  score?: [number,number]; penalties?:[number,number]; winner?:number;
}
export function roundRobin(ids:number[], doubles:boolean, group?:number):Game[] {
  const wheel=[...ids];
  if (wheel.length%2) wheel.push(-1);
  const first:Game[]=[];
  for(let r=0;r<wheel.length-1;r++) {
    for(let i=0;i<wheel.length/2;i++) {
      let a=wheel[i], b=wheel[wheel.length-1-i];
      if (a<0 || b<0) continue;
      if ((r+i)%2) [a,b]=[b,a];
      first.push({home:a,away:b,round:group===undefined?`${r+1}. hafta`:`Grup ${String.fromCharCode(65+group)} · ${r+1}. maç günü`,knockout:false,group});
    }
    wheel.splice(1,0,wheel.pop()!);
  }
  return doubles ? [...first,...first.map((m,i)=>({...m,home:m.away,away:m.home,round:`${wheel.length+Math.floor(i/Math.floor(ids.length/2))}. hafta`}))]:first;
}
export function standings(ids:number[],games:Game[]) {
  const rows=new Map(ids.map(id=>[id,{id,points:0,gd:0,gf:0,played:0}]));
  for(const m of games) {
    if(!m.score || !rows.has(m.home) || !rows.has(m.away) || m.knockout) continue;
    const [h,a]=m.score;
    for(const [id,forGoals,against] of [[m.home,h,a],[m.away,a,h]]) {
      const row=rows.get(id)!;
      row.played++; row.gf+=forGoals; row.gd+=forGoals-against; row.points+=forGoals>against?3:forGoals===against?1:0;
    }
  }
  return [...rows.values()].sort((a,b)=>b.points-a.points || b.gd-a.gd || b.gf-a.gf || a.id-b.id);
}
function knockout(ids:number[]) {
  const round=ids.length===2?"Final":ids.length===4?"Yarı final":ids.length===8?"Çeyrek final":`Son ${ids.length}`;
  return ids.filter((_,i)=>i%2===0).map((home,i)=>({home,away:ids[2*i+1],round,knockout:true}));
}
export class Competition {
  ids:number[]; groups:number[][]=[]; games:Game[]; total:number; completed=0; champion?:number;
  private roundStart=0;
  constructor(readonly format:Format,count:number) {
    this.ids=Array.from({length:count},(_,i)=>i);
    if(format==="groups") {
      if (count!==16) throw new Error("Grup formatı için 16 takım gerekli.");
      this.groups=Array.from({length:4},(_,i)=>this.ids.slice(i*4,i*4+4));
      this.games=this.groups.flatMap((g,i)=>roundRobin(g,false,i));
      this.total=this.games.length+7;
    } else if(format==="league") {
      this.games=roundRobin(this.ids,true); this.total=this.games.length;
    } else {
      if(count<2 || (count & (count-1))!==0) throw new Error("Geçersiz eleme tablosu.");
      this.games=knockout(this.ids); this.total=count-1;
    }
  }
  finish(score:[number,number],penalties?:[number,number]) {
    const m=this.games[this.completed];
    m.score=score; m.penalties=penalties;
    const deciding=penalties??score;
    m.winner=deciding[0]===deciding[1]?undefined:deciding[0]>deciding[1]?m.home:m.away;
    this.completed++;
    if(this.completed<this.games.length) return;
    if(this.completed===this.total) {
      this.champion=this.format==="league"?standings(this.ids,this.games)[0].id:m.winner;
      return;
    }
    let advance:number[];
    if(m.knockout) advance=this.games.slice(this.roundStart).map(g=>g.winner!);
    else {
      const tables=this.groups.map(g=>standings(g,this.games));
      advance=[0,1,2,3].flatMap(i=>[tables[i][0].id,tables[i^1][1].id]);
    }
    this.roundStart=this.completed;
    this.games.push(...knockout(advance));
  }
}
