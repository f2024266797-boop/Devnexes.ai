export function relevant(q,images){
 const terms=q.toLowerCase().match(/[a-z0-9]{3,}/g)?.filter(x=>!['model','example','the','for','and','with'].includes(x))||[];
 return images.filter(item=>{
   const text=[item.title,item.src,item.href].join(' ').toLowerCase();
   return !terms.length||terms.filter(t=>text.includes(t)).length>=Math.min(2,terms.length)&&text.includes(terms[0]);
 });
}
async function commonsImages(q,signal){
 const params=new URLSearchParams({action:'query',format:'json',generator:'search',gsrnamespace:'6',gsrlimit:'10',gsrsearch:q+' filetype:bitmap',prop:'imageinfo',iiprop:'url|extmetadata',iiurlwidth:'500',iiextmetadatafilter:'Artist|LicenseShortName|LicenseUrl'});
 const res=await fetch('https://commons.wikimedia.org/w/api.php?'+params,{signal:signal?AbortSignal.any([signal,AbortSignal.timeout(3200)]):AbortSignal.timeout(4500),headers:{'User-Agent':'DevnexesAI/1.0 (educational visual references; local client)'}});
 if(!res.ok)return [];
 const data=await res.json();
 return Object.values(data.query?.pages||{}).sort((a,b)=>a.index-b.index).flatMap(p=>{
   const item=p.imageinfo?.[0],meta=item?.extmetadata;
   const license=meta?.LicenseShortName?.value,licenseUrl=meta?.LicenseUrl?.value;
   if(!item?.thumburl||!item.descriptionurl||!/^CC (?:BY|BY-SA) \d|^CC0/i.test(license||'')||!licenseUrl?.startsWith('https://creativecommons.org/'))return [];
   return [{title:p.title.replace(/^File:/,''),src:item.thumburl,href:item.descriptionurl,license,licenseUrl,author:(meta.Artist?.value||'Unknown creator').replace(/<[^>]*>/g,'').slice(0,90)}];
 }).slice(0,4);
}
export async function openImages(q,signal){
 const params=new URLSearchParams({q,page_size:'8',license:'cc0,pdm,by,by-sa',mature:'false'});
 const res=await fetch('https://api.openverse.org/v1/images/?'+params,{headers:{Accept:'application/json'},signal:signal?AbortSignal.any([signal,AbortSignal.timeout(3200)]):AbortSignal.timeout(5500)});
 if(!res.ok)return [];
 const data=await res.json();
 return (data.results||[]).filter(r=>!r.mature&&r.thumbnail&&r.foreign_landing_url&&/^(cc0|pdm|by|by-sa)$/i.test(r.license)&&r.license_url).slice(0,5)
 .map(r=>({src:r.thumbnail,original:r.url,href:r.foreign_landing_url,title:r.title,author:r.creator||'Unknown creator',license:(r.license==='pdm'?'Public domain':r.license==='cc0'?'CC0':'CC '+r.license.toUpperCase())+' '+(r.license_version||''),licenseUrl:r.license_url}));
}
// Keep service credentials and upstream diagnostic payloads on the server.
export async function findImages(query,env,signal,openOnly=false,skipped=[]){
 if(!Array.isArray(skipped))skipped=[];
 const q=query.trim().slice(0,180);
 if(!q)return {images:[]};
 if(!skipped.includes("Openverse"))try{
   const images=relevant(q,await openImages(q,signal));
   if(images.length)return {provider:'Openverse',images};
 }catch{signal?.throwIfAborted()}
 if(!skipped.includes("Wikimedia Commons")){
   try{const images=relevant(q,await commonsImages(q,signal));if(images.length)return {provider:'Wikimedia Commons',images}}
   catch{signal?.throwIfAborted()}
 }
 if(openOnly)return {images:[]};
 if(env.SERPAPI_API_KEY&&!skipped.includes("Google Images")){
   try{
     const params=new URLSearchParams({engine:'google_images',q,safe:'active',api_key:env.SERPAPI_API_KEY});
     const res=await fetch('https://serpapi.com/search.json?'+params,{signal});
     if(res.ok){
       const data=await res.json();
       const images=(data.images_results||[]).filter(i=>i.thumbnail&&i.link).slice(0,10).map(i=>({src:i.thumbnail,href:i.link,title:i.title}));
       if(relevant(q,images).length)return {provider:'Google Images',images:relevant(q,images)};
     }
   }catch{signal?.throwIfAborted()}
 }
 if(!env.TAVILY_API_KEY||skipped.includes("Tavily"))return {images:[]};
 const res=await fetch('https://api.tavily.com/search',{method:'POST',signal,headers:{'Content-Type':'application/json',Authorization:'Bearer '+env.TAVILY_API_KEY},body:JSON.stringify({query:q,include_images:true,include_image_descriptions:true,safe_search:true,max_results:5})});
 if(!res.ok)return {images:[]};
 const data=await res.json();
 return {provider:'Tavily',images:relevant(q,(data.images||[]).slice(0,10).map(i=>({src:i.url||i,href:i.url||i,title:i.description||''})))};
}
