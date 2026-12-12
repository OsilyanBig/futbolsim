const DAY=86_400_000, OFFSET=3*3_600_000;
export const periods:Record<string,string>={today:"Bugün",yesterday:"Dün",week:"Bu hafta",lastweek:"Geçen hafta",month:"Bu ay",lastmonth:"Geçen ay",year:"Bu yıl",all:"Tüm zamanlar",custom:"Özel tarih aralığı"};
export function rangeFor(period:string,start?:string,end?:string,now=Date.now()){
  const t=new Date(now+OFFSET),day=Date.UTC(t.getUTCFullYear(),t.getUTCMonth(),t.getUTCDate())-OFFSET;
  const week=day-((t.getUTCDay()+6)%7)*DAY,month=Date.UTC(t.getUTCFullYear(),t.getUTCMonth(),1)-OFFSET;
  let from=day,to=day+DAY;
  switch(period){case "yesterday":from=day-DAY;to=day;break;case "week":from=week;break;case "lastweek":from=week-7*DAY;to=week;break;case "month":from=month;break;case "lastmonth":from=Date.UTC(t.getUTCFullYear(),t.getUTCMonth()-1,1)-OFFSET;to=month;break;case "year":from=Date.UTC(t.getUTCFullYear(),0,1)-OFFSET;break;case "all":from=0;break;case "custom":
    if(!start||!end||!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end))return null;
    from=Date.parse(start+"T00:00:00+03:00");to=Date.parse(end+"T00:00:00+03:00")+DAY;if(!Number.isFinite(from+to)||from>=to)return null;break;}
  return {from:new Date(from).toISOString(),to:new Date(to).toISOString()};
}

