const {parseBody,isAdmin}=require("./_lib/auth");
const URL_=(process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL||"").replace(/\/$/,"");
const KEY=process.env.SUPABASE_SERVICE_ROLE_KEY||process.env.SERVICE_ROLE_KEY||"";
async function sb(path,opt={}){const r=await fetch(URL_+"/rest/v1/"+path,{...opt,headers:{apikey:KEY,Authorization:"Bearer "+KEY,"Content-Type":"application/json",Prefer:"return=representation",...(opt.headers||{})}});const t=await r.text();let d;try{d=JSON.parse(t)}catch{d=t}if(!r.ok)throw new Error(typeof d==="string"?d:(d.message||JSON.stringify(d)));return d}
const link=x=>({id:x.id,pkg:x.pkg,price:Number(x.price),ref:x.ref,qr:x.qr||"",active:x.active!==false,site:x.site||"MVP WebView Apps"});
const pay=x=>({id:x.id,linkId:x.package_id,name:x.name,gref:x.gref,price:Number(x.price),pkg:x.pkg,ref:x.ref,shot:x.shot||"",status:x.status,ts:new Date(x.created_at).getTime()});
module.exports=async(req,res)=>{
 try{
  if(!URL_||!KEY)return res.status(500).json({ok:false,error:"SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set in Vercel env"});
  if(req.method==="GET"){
   const ref=req.query&&req.query.ref;
   if(ref){const rows=await sb("paylink_packages?ref=eq."+encodeURIComponent(ref)+"&active=eq.true&select=*");if(!rows.length)return res.status(404).json({ok:false,error:"Package not found or inactive"});return res.json({ok:true,link:link(rows[0])})}
   if(req.query&&req.query.payment){const rows=await sb("paylink_payments?id=eq."+encodeURIComponent(req.query.payment)+"&select=id,status");if(!rows.length)return res.status(404).json({ok:false,error:"Payment not found"});return res.json({ok:true,payment:rows[0]})}
   if(!isAdmin(req))return res.status(401).json({ok:false,error:"Admin login required"});
   const links=await sb("paylink_packages?select=*&order=created_at.desc");
   const pays=await sb("paylink_payments?select=*&order=created_at.desc&limit=500");
   return res.json({ok:true,links:links.map(link),pays:pays.map(pay)});
  }
  if(req.method!=="POST")return res.status(405).json({ok:false,error:"Method not allowed"});
  const b=parseBody(req);
  if(b.action==="submit"){
   const name=String(b.name||"").trim(),gref=String(b.gref||"").replace(/\D/g,"");
   if(!name||!/^\d{13}$/.test(gref))return res.status(400).json({ok:false,error:"Name and 13-digit GCash reference required"});
   const rows=await sb("paylink_packages?ref=eq."+encodeURIComponent(b.ref||"")+"&active=eq.true&select=*");
   if(!rows.length)return res.status(404).json({ok:false,error:"Package not found"});
   const dup=await sb("paylink_payments?gref=eq."+gref+"&select=id");
   if(dup.length)return res.status(409).json({ok:false,error:"This GCash reference was already submitted"});
   const p=rows[0];
   const ins=await sb("paylink_payments",{method:"POST",body:JSON.stringify({package_id:p.id,name,gref,price:p.price,pkg:p.pkg,ref:p.ref,shot:String(b.shot||"").slice(0,2000000),status:"pending"})});
   return res.json({ok:true,payment:pay(ins[0])});
  }
  if(!isAdmin(req))return res.status(401).json({ok:false,error:"Admin login required"});
  if(b.action==="create"){
   const pkg=String(b.pkg||"").trim(),price=Number(b.price);
   if(!pkg||!(price>0))return res.status(400).json({ok:false,error:"Package name and amount required"});
   const d=new Date(),ref="PL-"+d.getFullYear()+String(d.getMonth()+1).padStart(2,"0")+String(d.getDate()).padStart(2,"0")+"-"+Math.floor(10000+Math.random()*89999);
   const ins=await sb("paylink_packages",{method:"POST",body:JSON.stringify({pkg,price,ref,qr:String(b.qr||"").slice(0,2000000),active:true,site:String(b.site||"MVP WebView Apps").trim()||"MVP WebView Apps"})});
   return res.json({ok:true,link:link(ins[0])});
  }
  if(b.action==="set_qr"){if(!String(b.qr||"").startsWith("data"+":"))return res.status(400).json({ok:false,error:"QR image required"});const u=await sb("paylink_packages?id=eq."+encodeURIComponent(b.id),{method:"PATCH",body:JSON.stringify({qr:String(b.qr).slice(0,2000000)})});return res.json({ok:true,link:link(u[0])})}
  if(b.action==="delete_qr"){const u=await sb("paylink_packages?id=eq."+encodeURIComponent(b.id),{method:"PATCH",body:JSON.stringify({qr:""})});return res.json({ok:true,link:link(u[0])})}
  if(b.action==="toggle"){const u=await sb("paylink_packages?id=eq."+encodeURIComponent(b.id),{method:"PATCH",body:JSON.stringify({active:!!b.active})});return res.json({ok:true,link:link(u[0])})}
  if(b.action==="delete"){await sb("paylink_packages?id=eq."+encodeURIComponent(b.id),{method:"DELETE"});return res.json({ok:true})}
  if(b.action==="set_status"){
   if(!["pending","verified","rejected"].includes(b.status))return res.status(400).json({ok:false,error:"Bad status"});
   const u=await sb("paylink_payments?id=eq."+encodeURIComponent(b.id),{method:"PATCH",body:JSON.stringify({status:b.status})});
   return res.json({ok:true,payment:pay(u[0])});
  }
  return res.status(400).json({ok:false,error:"Unknown action"});
 }catch(e){return res.status(500).json({ok:false,error:e.message})}
};





