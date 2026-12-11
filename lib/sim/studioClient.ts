"use client";
import { useEffect, useState } from "react";
export interface Access {
  guest:boolean; isAdmin:boolean; unlimited:boolean; remainingDownloads:number|null; leagues:string[]; themes:string[];
}
export interface Session {sessionId:string;watermark:boolean}
export class StudioError extends Error {
  constructor(message:string,readonly status:number){super(message);}
}
export async function studio<T>(payload?:Record<string,unknown>,query=""):Promise<T> {
  const response=await fetch("/api/studio"+query,{method:payload?"POST":"GET",cache:"no-store",
    ...(payload?{headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)}:{})});
  const data=await response.json();
  if(!response.ok) throw new StudioError(data.error || "İşlem tamamlanamadı.",response.status);
  return data as T;
}
export function useAccess() {
  const [access,setAccess]=useState<Access|null>(null),[error,setError]=useState("");
  useEffect(()=>{let live=true; studio<Access>().then(a=>{if(live)setAccess(a);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[]);
  return {access,error,setAccess};
}
export function startSession(kind:"match"|"tournament",leagueId:string,teamIds:string[],themeId:string) {
  return studio<Session>({action:"start",kind,leagueId,teamIds,themeId,requestId:crypto.randomUUID()});
}
export async function exportSession(sessionId:string) {
  return studio<{remainingDownloads:number|null}>({action:"export",sessionId,requestId:sessionId});
}
export function finishSession(sessionId:string,result:Record<string,unknown>) {
  return studio({action:"finish",sessionId,result});
}
