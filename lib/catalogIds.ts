import catalog from "./catalog.json";

const ids: Record<string, string> = {
  "Süper Lig":"super-lig", "Premier League":"premier-league", "La Liga":"la-liga",
  Bundesliga:"bundesliga", "Serie A":"serie-a", "Ligue 1":"ligue-1",
  "Şampiyonlar Ligi":"champions-league", "Avrupa Ligi":"europa-league", "Konferans Ligi":"conference-league",
  "FIFA Dünya Kupası":"world-cup", "Avrupa Şampiyonası":"euro", "Copa América":"copa-america",
  "Afrika Uluslar Kupası":"afcon", "AFC Asya Kupası":"asian-cup", "CONCACAF Gold Cup":"gold-cup",
  "UEFA Uluslar Ligi":"uefa-nations-league","CONCACAF Uluslar Ligi":"concacaf-nations-league","OFC Uluslar Kupası 2024":"ofc-nations-cup",
};
export const organizations = catalog.leagues.map(league => {
  const id = ids[league.name];
  const pool = catalog.groups[league.group as keyof typeof catalog.groups];
  const teams = pool.map(team => ({...team,
    id: team.logo.slice(7,-4) + "-" + team.name.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/ı/g,"i").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")
  }));
  const format: "league"|"groups"|"knockout" = ["super-lig","premier-league","la-liga","bundesliga","serie-a","ligue-1"].includes(id) ? "league"
    : ["world-cup","champions-league","europa-league","conference-league","euro"].includes(id) ? "groups" : "knockout";
  return {...league,id,teams,teamIds:teams.map(t=>t.id),format,slots:format==="league"?teams.length:format==="groups"?16:8};
});
export type Organization = typeof organizations[number];
export function drawRoster(org: Organization) {
  const entries = [...org.teams];
  for (let i=entries.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    [entries[i],entries[j]]=[entries[j],entries[i]];
  }
  return entries.slice(0,org.slots);
}
