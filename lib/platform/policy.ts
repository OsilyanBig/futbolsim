export const defaults={
  maintenance:false,signups_open:true,store_visible:true,announcement:"",
  free_weekly_credits:30,plus_weekly_credits:300,free_weekly_downloads:4,plus_weekly_downloads:14,
  match_cost:1,tournament_cost:15,free_watermark:true,
};
export type SitePolicy=typeof defaults;
export const numericSettings=["free_weekly_credits","plus_weekly_credits","free_weekly_downloads","plus_weekly_downloads","match_cost","tournament_cost"] as const;
export function readSettings(rows:unknown):SitePolicy{
  const policy={...defaults};if(!Array.isArray(rows))return policy;
  for(const row of rows){
    if(!row||typeof row!=="object")continue;
    if(row.key==="announcement"&&typeof row.value==="string")policy.announcement=row.value;
    for(const key of ["maintenance","signups_open","store_visible","free_watermark"] as const)if(row.key===key&&typeof row.value==="boolean")policy[key]=row.value;
    for(const key of numericSettings)if(row.key===key&&Number.isSafeInteger(row.value)&&row.value>=0)policy[key]=row.value;
  }
  return policy;
}
export function weeklyEntitlement(plan:"free"|"plus",s:SitePolicy){
  return `Haftalık ${s[plan+"_weekly_credits" as "free_weekly_credits"|"plus_weekly_credits"]} kredi ve ${s[plan+"_weekly_downloads" as "free_weekly_downloads"|"plus_weekly_downloads"]} indirme`;
}
export function benefits(s:SitePolicy):Record<string,string[]>{return {
  free:[weeklyEntitlement("free",s),"Süper Lig ve Classic Arena",s.free_watermark?"SKORTAHMİN filigranı":"Filigransız video"],
  plus:[weeklyEntitlement("plus",s),"Süper Lig ve üç UEFA kupası","Plus saha temaları ve filigransız video"],
  pro:["Sınırsız simülasyon ve indirme","Tüm ligler ve millî takımlar","Tüm sahalar ve filigransız video"]
}}

