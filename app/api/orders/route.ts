import {shopier} from "@/lib/payments/shopier";
export function POST(){return Response.json({error:shopier.unavailableMessage},{status:503});}
