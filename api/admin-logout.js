const {isAdmin}=require("./_lib/auth");
module.exports=(req,res)=>{
 if(req.method!=="POST")return res.status(405).json({ok:false,error:"POST only"});
 res.setHeader("Set-Cookie","paylinks_admin=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Secure");
 return res.status(200).json({ok:true});
};
