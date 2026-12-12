"use client";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";
export default function UsageChart({items}:{items:{name:string;value:number}[]}){return <div className="chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={items}><XAxis dataKey="name" stroke="var(--muted)"/><YAxis allowDecimals={false} width={36} stroke="var(--muted)"/><Tooltip contentStyle={{background:"var(--surface)",border:"1px solid var(--line)"}}/><Bar dataKey="value" name="İşlem" fill="var(--green)" radius={[6,6,0,0]} isAnimationActive={false}/></BarChart></ResponsiveContainer></div>}

