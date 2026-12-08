const crypto=require("crypto");
function hmac(s,v){return crypto.createHmac("sha256",s).update(v).digest("hex")}
function safeEq(a,b){return typeof a==="string"&&typeof b==="string"&&a.length===b.length&&a.length>0&&crypto.timingSafeEqual(Buffer.from(a),Buffer.from(b))}
function parseBody(req){let b=req.body||{};if(typeof b==="string"){try{b=JSON.parse(b)}catch{b={}}}return b}
function sessionCookie(secret,who){
 const payload=Buffer.from(JSON.stringify({who,exp:Date.now()+86400000})).toString("base64url");
 return `paylinks_admin=${payload}.${hmac(secret,payload)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400; Secure`;
}
function isAdmin(req){
 const secret=process.env.ADMIN_SESSION_SECRET||process.env.ADMIN_PASSWORD||process.env.SUPER_ADMIN_PASSWORD||process.env.ADMIN_MPIN||"";
 if(!secret)return false;
 const raw=String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("paylinks_admin="));
 if(!raw)return false;
 const parts=raw.slice("paylinks_admin=".length).split(".");
 if(parts.length!==2||!safeEq(parts[1],hmac(secret,parts[0])))return false;
 try{const p=JSON.parse(Buffer.from(parts[0],"base64url").toString());return !!p.who&&Number(p.exp)>Date.now()}catch{return false}
}
module.exports={hmac,safeEq,parseBody,sessionCookie,isAdmin};
