import { organizations } from "@/lib/catalogIds";
import { themes } from "@/lib/sim/themes";
export interface Account {
  user_id:string;plan:string;is_admin:boolean;is_guest:boolean;unlimited:boolean;credits:number|null;
  weekly_credits:number;purchased_credits:number;referral_credits:number;promo_credits:number;downloads:number|null;
  watermark:boolean;leagues:string[];themes:string[];referral_code:string;expires_at:string|null;next_reset:string;
  match_count:number;tournament_count:number;export_count:number;
}
export interface Product {id:string;name:string;kind:string;price_kurus:number;quantity:number;access_ids:string[];enabled:boolean;description?:string}
export interface Session {id:string;mode:string;league:string;theme:string;status:string;cost:number;created_at:string;exported_at:string|null;summary:{score?:number[];champion?:string;teams?:string[];matches?:number}}
export interface Order {id:string;product_id:string;price_kurus:number;status:string;source:string;created_at:string}
export const titles:Record<string,string>={dashboard:"Panelim",store:"Mağaza",pricing:"Üyelik paketleri",themes:"Saha temaları",history:"Simülasyon geçmişi",referrals:"Arkadaş davetleri",profile:"Profilim",settings:"Ayarlar",billing:"Üyelik ve ödemeler",admin:"Yönetim paneli",terms:"Kullanım koşulları",privacy:"Gizlilik politikası","refund-policy":"İade politikası",contact:"İletişim"};
export function money(kurus:number){return new Intl.NumberFormat("tr-TR",{style:"currency",currency:"TRY",minimumFractionDigits:kurus%100?2:0,maximumFractionDigits:2}).format(kurus/100)}
export function date(value:string|null|undefined){return value?new Intl.DateTimeFormat("tr-TR",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Istanbul"}).format(new Date(value)):"—"}
export const leagueName=(id:string)=>organizations.find(x=>x.id===id)?.name??id;
export const themeName=(id:string)=>themes[id]?.name??id;
export const planName=(id:string)=>({free:"Free",plus:"Plus",pro:"Pro"}[id]??id);
export const statusName=(id:string)=>({started:"Başladı",finished:"Tamamlandı",completed:"Tamamlandı",failed:"Başarısız",cancelled:"İptal edildi",canceled:"İptal edildi",refunded:"İade edildi",granted:"Tanımlandı",paid:"Ödendi",pending:"Bekliyor"}[id]??id);
export const planBenefits:Record<string,string[]>={
  free:["Haftalık 30 kredi ve 4 indirme","Süper Lig ve Classic Arena","SKORTAHMİN filigranı"],
  plus:["Haftalık 300 kredi ve 14 indirme","Süper Lig ve üç UEFA kupası","Plus saha temaları ve filigransız video"],
  pro:["Sınırsız simülasyon ve indirme","Tüm ligler ve millî takımlar","Tüm sahalar ve filigransız video"]
};
