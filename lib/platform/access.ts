import "server-only";
import { serverClient } from "@/lib/supabase/server";
import type {Account} from "./models";
export async function viewer() {
  const db=await serverClient();
  const {data:{user}}=await db.auth.getUser();
  if(!user||user.is_anonymous)return {db,user:null,account:null};
  const {data,error}=await db.rpc("fs_account");
  return {db,user,account:error?null:data as Account|null};
}
export {sameOrigin as fromSite} from "@/lib/sameOrigin";

