// POST /api/admin-login  { password } OR { mpin }
// Secrets come ONLY from Vercel env: ADMIN_PASSWORD / ADMIN_MPIN / ADMIN_USERNAME / ADMIN_SESSION_SECRET
const {safeEq,parseBody,sessionCookie}=require("./_lib/auth");
module.exports=async(req,res)=>{
 if(req.method!=="POST")return res.status(405).json({ok:false,error:"POST only"});
 const body=parseBody(req);
 const userExp=process.env.ADMIN_USERNAME||"admin";
 const passExp=process.env.ADMIN_PASSWORD||process.env.SUPER_ADMIN_PASSWORD||"";
 const mpinExp=process.env.ADMIN_MPIN||"";
 const secret=process.env.ADMIN_SESSION_SECRET||passExp||mpinExp;
 if(body.mpin!=null){
   const mpin=String(body.mpin).trim();
   if(!/^\d{4,6}$/.test(mpin))return res.status(400).json({ok:false,error:"MPIN must be 4-6 digits"});
   if(!mpinExp)return res.status(500).json({ok:false,error:"ADMIN_MPIN is not set in Vercel env. Set it, then redeploy."});
   if(!safeEq(mpin,mpinExp))return res.status(401).json({ok:false,error:"Wrong MPIN"});
   res.setHeader("Set-Cookie",sessionCookie(secret,"mpin"));
   return res.status(200).json({ok:true,method:"mpin"});
 }
 const user=String(body.username||"admin"), pass=String(body.password||"");
 if(!passExp)return res.status(500).json({ok:false,error:"ADMIN_PASSWORD is not set in Vercel env. Set it, then redeploy."});
 if(!safeEq(user,userExp)||!safeEq(pass,passExp))return res.status(401).json({ok:false,error:"Wrong username or password"});
 res.setHeader("Set-Cookie",sessionCookie(secret,userExp));
 return res.status(200).json({ok:true,method:"password"});
};
