import {shopier} from "@/lib/payments/shopier";
/** Inbound events cannot grant entitlements until Shopier verification is implemented. */
export async function POST(_:Request,{params}:{params:Promise<{operation:string}>}){
 const {operation}=await params;
 if(!["checkout","callback","webhook","refund"].includes(operation))return new Response(null,{status:404});
 return Response.json({error:shopier.unavailableMessage},{status:503});
}
