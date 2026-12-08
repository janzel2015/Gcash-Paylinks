const {isAdmin,parseBody}=require("./_lib/auth");
const crypto=require("crypto");
const {ready,rest,storageUpload,publicObjectUrl}=require("./_lib/supabase");
module.exports=async(req,res)=>{
 try{
  if(!ready())return res.status(503).json({ok:false,error:"Supabase server configuration is missing"});
  if(req.method==="GET"){
   const ref=String(req.query?.ref||"").trim();
   if(ref){
    const rows=await rest("payment_links?select=id,ref,package_name,amount,gcash_qr_url,status,expires_at&ref=eq."+encodeURIComponent(ref)+"&status=eq.active&limit=1");
    if(!rows.length|| (rows[0].expires_at&&Date.parse(rows[0].expires_at)<=Date.now()))return res.status(404).json({ok:false,error:"Payment link not found or expired"});
    return res.status(200).json({ok:true,link:rows[0]});
   }
   if(!isAdmin(req))return res.status(401).json({ok:false,error:"Admin login required"});
   return res.status(200).json({ok:true,links:await rest("payment_links?select=*&order=created_at.desc")});
  }
  if(!isAdmin(req))return res.status(401).json({ok:false,error:"Admin login required"});
  if(req.method==="POST"){
   const b=parseBody(req),pkg=String(b.package_name||"").trim(),amount=Number(b.amount);
   if(!pkg||!Number.isFinite(amount)||amount<=0)return res.status(400).json({ok:false,error:"Package and valid amount are required"});
   const ref="PL-"+new Date().toISOString().slice(0,10).replace(/-/g,"")+"-"+Math.floor(10000+Math.random()*90000);
   let qrUrl=null;
   if(b.qr_data_url){
    const m=String(b.qr_data_url).match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
    if(!m)return res.status(400).json({ok:false,error:"Upload a JPG, PNG or WebP QR image"});
    const buffer=Buffer.from(m[2],"base64");
    if(buffer.length>5*1024*1024)return res.status(413).json({ok:false,error:"QR image must be 5 MB or smaller"});
    const ext=m[1]==="jpeg"?"jpg":m[1],path=Date.now()+"-"+crypto.randomBytes(12).toString("hex")+"."+ext;
    await storageUpload("payment-qr",path,buffer,"image/"+m[1]);
    qrUrl=publicObjectUrl("payment-qr",path);
   }
   const rows=await rest("payment_links?select=*",{method:"POST",headers:{Prefer:"return=representation"},body:JSON.stringify({ref,package_name:pkg,amount,gcash_qr_url:qrUrl,status:"active",expires_at:b.expires_at||null})});
   return res.status(201).json({ok:true,link:rows[0]});
  }
  if(req.method==="PATCH"){
   const b=parseBody(req);if(!b.id||!["active","inactive","expired"].includes(b.status))return res.status(400).json({ok:false,error:"Valid id and status required"});
   const rows=await rest("payment_links?id=eq."+encodeURIComponent(b.id)+"&select=*",{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify({status:b.status})});
   return res.status(200).json({ok:true,link:rows[0]||null});
  }
  return res.status(405).json({ok:false,error:"Method not allowed"});
 }catch(e){return res.status(e.status||500).json({ok:false,error:e.message||"Request failed"})}
};
