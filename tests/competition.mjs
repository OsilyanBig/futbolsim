import {readFile} from "node:fs/promises";
import {test} from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";

async function moduleUnderTest(path){
  const file=await readFile(new URL(path,import.meta.url),"utf8");
  const js=ts.transpileModule(file,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
  return import("data:text/javascript;base64,"+Buffer.from(js).toString("base64"));
}
const {Competition,roundRobin,standings}=await moduleUnderTest("../lib/sim/fixtures.ts");
test("Each opponent is hosted once in a double round robin, with no team playing twice a week",()=>{
  for(const n of [3,4,18,20]){
    const matches=roundRobin(Array.from({length:n},(_,i)=>i),true);
    assert.equal(matches.length,n*(n-1));
    assert.equal(new Set(matches.map(m=>m.home+"/"+m.away)).size,matches.length);
    const rounds=Map.groupBy(matches,m=>m.round);
    for(const group of rounds.values()){
      const ids=group.flatMap(m=>[m.home,m.away]); assert.equal(new Set(ids).size,ids.length);
    }
  }
});
test("Ranking awards 3/1/0 and resolves ties by GD, GF and draw order",()=>{
  const table=standings([0,1,2],[{home:0,away:1,score:[1,1]},{home:2,away:0,score:[0,1]},{home:2,away:1,score:[0,3]}]);
  assert.deepEqual(table.map(r=>[r.id,r.points,r.gd]),[[1,4,3],[0,4,1],[2,0,-4]]);
});
test("League, group+knockout and cup finish exactly once at their advertised match counts",()=>{
  for(const [format,n,total] of [["league",20,380],["groups",16,31],["knockout",8,7]]){
    const cup=new Competition(format,n);assert.equal(cup.total,total);
    while(cup.completed<cup.total){
      const m=cup.games[cup.completed];assert.notEqual(m.home,m.away);
      cup.finish([1,1],m.knockout?[3,4]:undefined);
    }
    assert.equal(typeof cup.champion,"number");
    assert.equal(cup.games.length,total);
    if(format==="groups")assert.equal(new Set(cup.games.slice(24,28).flatMap(m=>[m.home,m.away])).size,8);
  }
});
