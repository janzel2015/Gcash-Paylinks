const crypto=require("crypto");
function hmac(s,v){return crypto.createHmac("sha256",s).update(v).digest("hex")}
function safeEq(a,b){return typeof a==="string"&&typeof b==="string"&&a.length===b.length&&a.length>0&&crypto.timingSafeEqual(Buffer.from(a),Buffer.from(b))}
function parseBody(req){let b=req.body||{};if(typeof b==="string"){try{b=JSON.parse(b)}catch{b={}}}return b}
function secret(){return process.env.ADMIN_SESSION_SECRET||process.env.ADMIN_PASSWORD||process.env.SUPER_ADMIN_PASSWORD||process.env.ADMIN_MPIN||""}
function sessionCookie(sec,who){const exp=Date.now()+86400000;const data=who+"."+exp;return `paylinks_admin=${data}.${hmac(sec,data)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400; Secure`}
function isAdmin(req){try{const c=req.headers.cookie||"";const m=c.match(/paylinks_admin=([^;]+)/);if(!m)return false;const p=decodeURIComponent(m[1]).split(".");if(p.length!==3)return false;const data=p[0]+"."+p[1];if(Number(p[1])<Date.now())return false;return safeEq(p[2],hmac(secret(),data))}catch{return false}}
module.exports={hmac,safeEq,parseBody,sessionCookie,isAdmin,secret};
