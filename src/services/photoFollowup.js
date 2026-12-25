import {cache} from './tools/bundleCache.js';
import {restoreBundle} from './localVault.js';

export async function photoFollowup({userPrompt='',messagesHistory=[],userImage,forceCanvasCode,onStepUpdate,signal}){
 if(forceCanvasCode||userPrompt.length>260||/https?:|no image|without image/i.test(userPrompt))return false;
 if(/\b(?:zip|folder|all|sab)\b/i.test(userPrompt)&&!/same like/i.test(userPrompt))return false;
 const similar=/\b(?:similar|same like|like (?:this|the one)|isi tar\w*|is tar\w*|aisi|jaisi|jesi|same as|is jesi|is jaisi)\b/i.test(userPrompt);
 const make=/\b(?:bna\w*|bana\w*|create|make|generate|variation|variant|version)\b/i.test(userPrompt);
 const show=/\b(?:show|preview|display|dikha\w*|dikaho|open)\b/i.test(userPrompt);
 const last=messagesHistory.at(-1)?.traceData?.steps||[];
 const focus=last.find(s=>s.visualResults)?.visualResults;
 const repeat=/same like i share|same as (?:i )?shared/i.test(userPrompt);
 if(!(similar&&make||repeat||show&&/\b(?:meri|previous|uploaded|my|last|shared|wahi)\b.*\b(?:image|photo|picture|pic|tasveer)\b/i.test(userPrompt)))return false;
 if(!repeat&&!/\b(?:image|iamge|picture|photo|tasveer|pic|photos|jpeg|png)\b/i.test(userPrompt))return false;
 if(!repeat&&make&&!/^(?:(?:is|isi|tar\w*|aki|ki|ka|bna\w*|bana\w*|same|like|as|a|an|this|one|create|please|make|variation|variant|version|generate|similar|to|image|iamge|picture|photo|tasveer|pic|dikha\w*|dikaho|ky|ke|do|me|mujhe|aisi|jesi|jaisi|new|ek|or|aur|another|my|of)[\s.!?,]*)+$/i.test(userPrompt.replace(/\S+\.(?:png|jpe?g|webp)/gi,'').trim()))return false;
 const prev=messagesHistory.slice().reverse().find(m=>m.role==='user'&&(m.image||m.attachments?.length));
 let src=userImage||(!focus&&prev?.image);
 const doc=prev?.attachments?.find(d=>d.kind==='zip'||d.kind==='folder');
 const id=focus?.[0]?.bundle||doc?.id;
 if(!src&&id){
   await restoreBundle(id);
   const files=cache.get(id)?.filter(f=>/\.(png|jpe?g|webp)$/i.test(f.path));
   src=focus?.length===1?files?.find(f=>f.path===focus[0].path)?.blob:files?.[0]?.blob;
   if(files?.length>1&&focus?.length!==1){
     const chosen=files.find(f=>userPrompt.toLowerCase().split(/\s+/).includes(f.path.toLowerCase()));
     if(chosen)src=chosen.blob;
     else {
       onStepUpdate?.([{type:'clarification',status:'waiting',clarification:{question:'Kis photo ka version banana hai?',options:files.slice(0,4).map(f=>f.path),photo:true}}]);
       return true;
     }
   }
 }
 if(!src)return false;
 const step={id:'variant',type:'photo',name:make?'Create a local photo variation':'Open saved photo',status:'running'};
 onStepUpdate?.([step]);
 try{
   const blob=typeof src==='string'&&src.startsWith('data:image/')?await (await fetch(src,{signal})).blob():src;
   const image=await createImageBitmap(blob);
   const scale=Math.min(1,1600/Math.max(image.width,image.height));
   const canvas=document.createElement('canvas');
   canvas.width=Math.max(1,Math.round(image.width*scale));
   canvas.height=Math.max(1,Math.round(image.height*scale));
   const ctx=canvas.getContext('2d');
   if(make)ctx.filter='contrast(1.08) saturate(1.18) brightness(1.04)';
   ctx.drawImage(image,0,0,canvas.width,canvas.height);
   image.close();
   if(make){
     ctx.filter='none';
     const tint=ctx.createLinearGradient(0,0,canvas.width,canvas.height);
     tint.addColorStop(0,'rgba(255,190,96,.14)');
     tint.addColorStop(1,'rgba(45,100,198,.10)');
     ctx.fillStyle=tint;
     ctx.fillRect(0,0,canvas.width,canvas.height);
   }
   signal?.throwIfAborted();
   const photo=canvas.toDataURL('image/webp',.93);
   onStepUpdate?.([{...step,status:'completed'},{type:'response',photo,content:make?'Edited version · Enhanced colour and contrast':'Saved photo preview'}]);
 }catch(e){
   if(signal?.aborted)throw e;
   onStepUpdate?.([{...step,status:'error'},{type:'response',content:'This photo could not be opened. Reattach the original image.'}]);
 }
 return true;
}