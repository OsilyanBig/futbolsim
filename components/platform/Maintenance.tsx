import {publicSettings} from "@/lib/platform/settings";
import {viewer} from "@/lib/platform/access";
export async function StudioGate({children}:{children:React.ReactNode}){
  if(!(await publicSettings()).maintenance)return children;
  const {account}=await viewer();if(account?.is_admin)return children;
  return <main className="portal"><header className="page-intro"><h1>Stüdyo bakımda</h1><p>Yeni simülasyonlar bakım tamamlandığında yeniden açılacak.</p></header></main>;
}
export async function Announcement(){const {announcement}=await publicSettings();return announcement?<aside aria-label="Site duyurusu" className="site-announcement">{announcement}</aside>:null}

