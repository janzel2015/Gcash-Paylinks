const crypto=require("crypto");
function hmac(s,v){return crypto.createHmac("sha256",s).update(v).digest("hex")}
function safeEq(a,b){return typeof a==="string"&&typeof b==="string"&&a.length===b.length&&a.length>0&&crypto.timingSafeEqual(Buffer.from(a),Buffer.from(b))}
function parseBody(req){let b=req.body||{};if(typeof b==="string"){try{b=JSON.parse(b)}catch{b={}}}return b}
function sessionCookie(secret,who){return `paylinks_admin=${hmac(secret,who+":"+Date.now())}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400; Secure`}
module.exports={hmac,safeEq,parseBody,sessionCookie};
