const crypto=require("crypto");
const {isAdmin,parseBody}=require("./_lib/auth");
const {ready,rest,storageUpload,signedProof}=require("./_lib/supabase");
module.exports=async(req,res)=>{
 try{
  if(!ready())return res.status(503).json({ok:false,error:"Supabase server configuration is missing"});
  if(req.method==="POST"){
   const b=parseBody(req),linkId=String(b.payment_link_id||""),name=String(b.customer_name||"").trim(),ref=String(b.gcash_reference||"").replace(/\s/g,"");
   if(!linkId||!name||!/^\d{13}$/.test(ref))return res.status(400).json({ok:false,error:"Payment link, name and 13-digit GCash reference are required"});
   if(!/^data:image\/(jpeg|png|webp);base64,/.test(String(b.proof_data_url||"")))return res.status(400).json({ok:false,error:"A JPG, PNG or WebP proof image is required"});
   const linkRows=await rest("payment_links?select=id,amount,status,expires_at&id=eq."+encodeURIComponent(linkId)+"&limit=1");
   const link=linkRows[0];if(!link||link.status!=="active"||(link.expires_at&&Date.parse(link.expires_at)<=Date.now()))return res.status(404).json({ok:false,error:"Payment link is unavailable"});
   const duplicate=await rest("payments?select=id&gcash_reference=eq."+encodeURIComponent(ref)+"&limit=1");
   if(duplicate.length)return res.status(409).json({ok:false,error:"This GCash reference was already submitted"});
   const m=String(b.proof_data_url).match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
   const buffer=Buffer.from(m[2],"base64");if(buffer.length>5*1024*1024)return res.status(413).json({ok:false,error:"Proof image must be 5 MB or smaller"});
   const ext=m[1]==="jpeg"?"jpg":m[1],path=Date.now()+"-"+crypto.randomBytes(12).toString("hex")+"."+ext;
   await storageUpload("payment-proofs",path,buffer,"image/"+m[1]);
   const rows=await rest("payments?select=id,status,created_at",{method:"POST",headers:{Prefer:"return=representation"},body:JSON.stringify({payment_link_id:link.id,customer_name:name,amount:link.amount,gcash_reference:ref,proof_image_url:path,status:"pending"})});
   return res.status(201).json({ok:true,payment:{id:rows[0].id,status:rows[0].status,created_at:rows[0].created_at}});
  }
  if(!isAdmin(req))return res.status(401).json({ok:false,error:"Admin login required"});
  if(req.method==="GET"){
   const rows=await rest("payments?select=*,payment_links(ref,package_name)&order=created_at.desc");
   const payments=await Promise.all(rows.map(async p=>({...p,proof_image_url:await signedProof(p.proof_image_url)})));
   return res.status(200).json({ok:true,payments});
  }
  if(req.method==="PATCH"){
   const b=parseBody(req);if(!b.id||!["verified","rejected"].includes(b.status))return res.status(400).json({ok:false,error:"Valid payment id and status required"});
   const rows=await rest("payments?id=eq."+encodeURIComponent(b.id)+"&select=id,status,verified_at",{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify({status:b.status,verified_at:b.status==="verified"?new Date().toISOString():null})});
   return res.status(200).json({ok:true,payment:rows[0]||null});
  }
  return res.status(405).json({ok:false,error:"Method not allowed"});
 }catch(e){return res.status(e.status||500).json({ok:false,error:e.message||"Request failed"})}
};
