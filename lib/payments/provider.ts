/** Server-side contract for the future verified Shopier integration. */
export interface VerifiedPayment {
 providerId:string;
 orderId:string;
 amountKurus:number;
 currency:"TRY";
 state:"captured"|"refunded";
}
export interface PaymentProvider {
 begin(order:{id:string;amountKurus:number;currency:"TRY"}):Promise<{redirectUrl:string}>;
 verify(rawBody:Uint8Array,headers:Headers):Promise<VerifiedPayment>;
}
export interface PaymentFulfillment {
 /** Must match stored amount and currency and deduplicate providerId in the same transaction. */
 apply(event:VerifiedPayment):Promise<"applied"|"duplicate">;
}
