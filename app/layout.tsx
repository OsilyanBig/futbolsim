import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./platform.css";
import { Footer, Shell } from "@/components/platform/Shell";
import { Announcement } from "@/components/platform/Maintenance";

export const metadata: Metadata = {
  title: { default: "Futbolsim · Futbol video stüdyosu", template: "%s · Futbolsim" },
  description: "Takımlarını seç, dönen kale maçları ve turnuvaları oluştur. Shorts ve YouTube videolarını tarayıcında kaydet.",
  openGraph: { title: "Futbolsim · Futbol video stüdyosu", description: "Maçlarını ve turnuvalarını videoya dönüştür.", type: "website", locale: "tr_TR" },
};

export const viewport: Viewport = {
  themeColor: "#06050d",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{__html:"try{document.documentElement.dataset.appearance=localStorage.getItem('fs-appearance')||'system'}catch{}"}}/></head>
      <body className="min-h-screen antialiased"><Shell/><Announcement/><div id="content">{children}</div><Footer/></body>
    </html>
  );
}
