const BASE=(process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL||"").replace(/\/$/,"");
const KEY=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY||"";
function ready(){return !!(BASE&&KEY)}
async function rest(path,options={}){
 if(!ready())throw new Error("Supabase server environment is not configured");
 const r=await fetch(BASE+"/rest/v1/"+path,{...options,headers:{"apikey":KEY,"Authorization":"Bearer "+KEY,"Content-Type":"application/json",...(options.headers||{})}});
 const t=await r.text();let data=null;try{data=t?JSON.parse(t):null}catch{data=t}
 if(!r.ok){const e=new Error((data&&data.message)||"Supabase request failed");e.status=r.status;throw e}
 return data;
}
async function storageUpload(bucket,path,buffer,mime){
 if(!ready())throw new Error("Supabase server environment is not configured");
 const r=await fetch(BASE+"/storage/v1/object/"+bucket+"/"+path,{method:"POST",headers:{"apikey":KEY,"Authorization":"Bearer "+KEY,"Content-Type":mime,"x-upsert":"false"},body:buffer});
 if(!r.ok)throw new Error("Could not store payment proof ("+r.status+")");
 return path;
}
function publicObjectUrl(bucket,path){return BASE+"/storage/v1/object/public/"+bucket+"/"+path;}
async function signedProof(path){
 if(!path)return null;
 const r=await fetch(BASE+"/storage/v1/object/sign/payment-proofs/"+path,{method:"POST",headers:{"apikey":KEY,"Authorization":"Bearer "+KEY,"Content-Type":"application/json"},body:JSON.stringify({expiresIn:3600})});
 if(!r.ok)return null;const j=await r.json();return j.signedURL?(j.signedURL.startsWith("http")?j.signedURL:BASE+"/storage/v1"+j.signedURL):null;
}
module.exports={ready,rest,storageUpload,signedProof,publicObjectUrl};
