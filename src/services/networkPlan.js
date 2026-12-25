import {publicLink} from './presentation.js';
export function networkPlan(q){
 if(/\b(?:code|script|offline|without search|no search|mat karo|app banao|website banao)\b/i.test(q))return null;
 const urls=[...new Set((q.match(/https?:\/\/[^\s<>"\x60]+/gi)||[]).map(s=>s.replace(/[),.!?;]+$/,'')))];
 if(urls.length&&(!q.replace(/https?:\/\/\S+/gi,'').trim()||/\b(?:read|parh\w*|padh\w*|dekho|dakho|samjha\w*|summary|summari[sz]e|khulasa|review|compare|batao|btao|explain|check|analy[sz]e|is page|website|site|link)\b/i.test(q))){
   if(urls.some(s=>!safePage(s)))return {nodes:[],cannotPerform:true,cannotPerformReason:'Use a public web page without a private address, password or access token.'};
   if(urls.length>5)return {nodes:[],cannotPerform:true,cannotPerformReason:'Please share up to five public pages at a time.'};
   return {nodes:urls.map((targetUrl,i)=>({id:'page'+i,type:'urlread',name:'Read '+new URL(targetUrl).hostname,targetUrl}))};
 }
 const speedQuery=q.replace(/\b(?:speeed|sped|speed)\b/gi,'speed').replace(/\b(?:intenet|intrnet|inter net)\b/gi,'internet');
 if(!/\b(?:what is (?:a |the )?(?:internet speed|speed test)|how to|kaise|kya hota|why|kyun|improve|slow kyun|meaning|formula|calculate manually|package|plans?|pricing|recommend|best|explain|no test|test mat|mat karna)\b/i.test(q)&&/\b(?:speed\s*test|(?:internet|wifi|wi-fi|net|download|connection)\s*(?:(?:ki|i|k|ka|ke|meri|current)\s+)?speed|speed (?:check|measure)|test my internet)\b/i.test(speedQuery))return {nodes:[{id:'speed',type:'speedtest',name:'Measure download speed'}]};
 return null;
}
export function safePage(s){
 const url=publicLink(s);
 return !!url&&!/[?&](?:token|access_token|auth|password|sig|signature|key|api_key|code|session|x-amz-signature)=/i.test(url.search);
}
