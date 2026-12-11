type Tier = "Free" | "Plus" | "Pro";
function palette(name:string,tier:Tier,back:string,field:string,edge:string,light:string,pattern:"grass"|"stars"|"grid"|"prism"|"spot") {
  return {name,tier,back,field,edge,light,pattern};
}
export const themes:Record<string,ReturnType<typeof palette>> = {
  classic:palette("Classic Arena","Free","#07060f","#15803d","#064e2b","#22d3ee","grass"),
  neon:palette("Neon Arena","Plus","#170626","#633384","#260c39","#37f4f7","grid"),
  frost:palette("Frost Arena","Plus","#102537","#5690af","#16415c","#d8f8ff","prism"),
  midnight:palette("Midnight Stadium","Plus","#070f22","#213757","#0b142d","#87bcff","spot"),
  retro:palette("Retro Arena","Plus","#221337","#356958","#14342b","#ffcf70","grid"),
  glass:palette("Minimal Glass Arena","Plus","#13282c","#608184","#264650","#d1faf2","prism"),
  golden:palette("Golden Arena","Pro","#171206","#514324","#1d180d","#eac666","spot"),
  inferno:palette("Inferno Arena","Pro","#230a08","#833721","#34100c","#ff763e","prism"),
  galaxy:palette("Galaxy Arena","Pro","#0d0829","#423681","#161436","#c1a5ff","stars"),
  cyber:palette("Cyber Arena","Pro","#0b1230","#184583","#0e1e43","#46d9ff","grid"),
  royal:palette("Royal Arena","Pro","#1a0b28","#51326a","#24122e","#efc65e","prism"),
  champions:palette("Champions Arena","Pro","#111d30","#234b69","#10223a","#d7e9ff","spot"),
};
export function getTheme(id?:string) { return themes[id ?? "classic"] ?? themes.classic; }
