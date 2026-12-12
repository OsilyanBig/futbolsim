import type { MetadataRoute } from "next";
export default function sitemap():MetadataRoute.Sitemap {
  const site=process.env.NEXT_PUBLIC_SITE_URL;
  if(!site)return [];
  return ["/","/simulate","/turnuva","/store","/pricing","/themes","/terms","/privacy","/refund-policy","/contact"].map(path=>({url:new URL(path,site).href}));
}
