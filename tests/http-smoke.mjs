import assert from "node:assert/strict";
const root=new URL(process.argv[2]||"http://127.0.0.1:3209");
for(const route of ["/","/simulate","/turnuva","/pricing","/store","/themes","/login","/register","/forgot-password","/terms","/privacy","/refund-policy","/contact","/robots.txt","/sitemap.xml"]){
 const r=await fetch(new URL(route,root));assert.equal(r.status,200,route);
}
const guest=await (await fetch(new URL("/api/studio",root))).json();
assert.equal(guest.guest,true);assert.deepEqual(guest.leagues,["super-lig"]);
const post=(url,origin,body)=>fetch(new URL(url,root),{method:"POST",headers:{origin,"Content-Type":"application/json"},body:JSON.stringify(body)});
assert.equal((await post("/api/orders",root.origin,{productId:"pro",requestId:crypto.randomUUID()})).status,503);
assert.equal((await post("/api/studio","https://invalid.example",{})).status,403);
assert.equal((await post("/api/studio",root.origin,{action:"export",sessionId:crypto.randomUUID()})).status,401);
const admin=await fetch(new URL("/admin",root),{redirect:"manual"});
assert.ok([302,303,307,401,403,404].includes(admin.status),"Guest admin access");
console.log("Public routes, guest defaults, admin access, CSRF, export and disabled checkout passed.");
