import AccountForm from "@/components/AccountForm";
import {publicSettings} from "@/lib/platform/settings";
import Link from "next/link";
export default async function Page(){return (await publicSettings()).signups_open?<AccountForm mode="register"/>:<main className="portal"><h1>Kayıtlar geçici olarak kapalı</h1><div className="actions"><Link href="/login" className="button">Mevcut hesabımla giriş yap</Link></div></main>;}
