import "server-only";
import {cache} from "react";

import {defaults,readSettings,type SitePolicy} from "./policy";
export const publicSettings=cache(async():Promise<SitePolicy>=>{
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if(!url||!key)return defaults;
  try {
    const response=await fetch(new URL("/rest/v1/fs_settings?select=key,value",url),{headers:{apikey:key},next:{revalidate:60,tags:["fs-public-settings"]}});
    if(!response.ok)return defaults;
    return readSettings(await response.json());
  }catch{return defaults}
});

