import {guessPlace} from './tools/liveTools.js';

const correction = /^(?:aj|aaj)(?: ka| ki)? (?:means?|matlab|ka matlab|se murad) (?:today|aaj|aj)[.! ]*$/i;
const weather = /\b(?:weather|forecast|mausam|mosam|mousam|barish|temperature|temp|humidity)\b/i;
const filler = /\b(?:aaj|aj|today|abhi|ab|ka|ki|ke|btao|batao|bta|bata|do|mujhe|mujhy|mujy|please|web|search|se|karo|kro|par|pe|online|google|internet|check|kr|kar|g|ji|haan|yes|ok)\b/gi;
export function shortReply(q){
  return !q.replace(filler,'').replace(/[?!.,\s]/g,'');
}

export function resumeTask(history, reply){
  const last=history.at(-1), user=history.at(-2);
  if(user?.role!=='user'||last?.role!=='assistant'||!reply) return null;
  const steps=last.traceData?.steps||[];
  const pending=steps.find(s=>s.clarification)?.clarification;
  const oldWeather=steps.some(s=>s.type==='weather'&&s.status==='error') && correction.test(reply);
  if((!pending&&!oldWeather) || /^(?:new (?:task|topic)|instead|choro|chhoro|cancel|stop|rehne do|forget it|\/)/i.test(reply))return null;
  const [original,...docs]=user.content.split('\n\n[UNTRUSTED ');
  const detail=(pending?.place||oldWeather)&&correction.test(reply)?'today':reply;
  if(pending?.scope&&/\b(?:weather|mausam|quiz|favicon|translate)\b/i.test(reply))return null;
  if(pending?.place && /\b(?:gold|research|code|price|translate|quiz|bitcoin|website)\b/i.test(reply))return null;
  const context=pending?.formula||pending?.scope||pending?.photo||pending?.imageTopic||pending?.place||/script|website|python/i.test(original)||oldWeather||pending?.quiz?'':pending?.question;
  const line = context ? context+' '+detail : detail;
  const prompt=[pending?.imageTopic?'Show images of':original,line,...docs.map(d=>'[UNTRUSTED '+d)].join('\n\n');
  return {user:{...user,content:prompt,displayContent:[user.displayContent??original,detail==='today'&&/\b(?:aj|aaj|today)\b/i.test(original)?'':detail].filter(Boolean).join('\n')},
    assistant:{...last,content:'',traceData:{steps:[]}},history:history.slice(0,-2)};
}

export function liveRequest(q){
  if(/\b(?:code|script|offline|without search|no search|mat karo|app banao|website banao|how to|explain|meaning|history|historical|predict|why|kyun|kya hota|api|chart)\b|https?:/i.test(q))return null;
  const ur=/\b(?:aj|aaj|btao|batao|ki|ka|ke|kya|hai|mausam|mosam|sona|sone|qeemat)\b/i.test(q);
  if(/^(?:please |mujhe |mujy )?(?:business|industry|company|market)(?: ki| ka)? research(?: karo| kro| kar do| krdo| please)?[.!? ]*$/i.test(q)){
    return {nodes:[],needsClarification:true,clarification:{scope:true,question:ur||/karo|kro/i.test(q)?'Kis business ya industry ki research karun?':'Which business or industry should I research?',options:[]}};
  }
  if(/\bfavicon\b/i.test(q)&&/[a-z0-9-]+\.[a-z]{2,}/i.test(q))return {nodes:[{id:'favicon',name:'Website icon',type:'favicon',targetUrl:q.match(/(?:[a-z0-9-]+\.)+[a-z]{2,}/i)[0]}]};
  if(weather.test(q)&&q.split(/\s+/).length<18&&!/\b(?:and|aur|compare|report|difference|convert)\b/i.test(q)){
    const place=guessPlace(q);
    if(!place)return {nodes:[],needsClarification:true,clarification:{place:true,question:ur?'Kis shehar ka mausam dekhna hai?':'Which city should I check?',options:[]}};
    return {nodes:[{id:'weather',name:'Live weather',type:'weather',locationQuery:place}]};
  }
  if(/\b(gold|sona|sone|sonay|xau)\b/i.test(q)&&/\b(rate|price|prices|rates|qeemat|qimat|kitn[aie]|bhav|bhaav|tola|gram|aaj|aj|today|spot)\b/i.test(q)){
    return {nodes:[{id:'gold',name:'Gold spot price',type:'rates',gold:true}]};
  }
  return null;
}

export function searchStyle(q,history){
  const last=history.filter(m=>m.role==='assistant').at(-1)?.traceData?.steps?.find(s=>s.type==='response')?.content||'';
  const style=/compare|versus|\bvs\b|muqabla/i.test(q)?'Compare on shared criteria in a table.':
    /research|detail|tafseel/i.test(q)?'Use short thematic headings with findings and limitations.':
    /how to|kaise|kesy/i.test(q)?'Give short numbered steps.':
    /\|.*\|/.test(last)?'Use a concise answer with inline evidence, no table.':
    /^[-*] /m.test(last)?'Prefer short prose with inline citations.':
    'Lead with the direct answer. Use bullets only for distinct findings.';
  return 'Follow any explicit layout request first. '+style+' Cite only relevant evidence with [n]. Never write URLs, favicons or a sources footer. Ignore incidental keyword matches. If the evidence does not answer the question, say so. Use Latin script for Roman Urdu.\n';
}
