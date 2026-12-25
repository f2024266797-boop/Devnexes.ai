export function subscriptionSearch(q){
 if(q.length>210||/https?:|@|\[UNTRUSTED|\b(?:no search|offline|my|mera|meri|cancel|refund|code|design|create|build|bana\w*|translate|write|meaning|example|sample|login|password)\b/i.test(q))return '';
 const norm=q.replace(/\bsubsc\w*(?:tion|tions|ton|ption|pion)\b/gi,'subscription');
 if(!/\b(?:subscriptions?|pricing plans?|paid plans?|membership plans?|subscription plans?)\b/i.test(norm)&&!(/\bplans?\b/i.test(q)&&/\b(?:price|pricing|charges|chatgpt|netflix|spotify)\b/i.test(q)))return '';
 const subject=norm.replace(/\b(?:subscriptions?|pricing|price|plans?|fees?|paid|membership|features?|monthly|charges|compare|kya|kaya|kia|ki|ky|ka|ke|k|ma|mein|me|ha|hain|hai|hen|btao|batao|mujhe|mujhy|mujy|what|are|the|for|of|show|me|and|aur|details?|please|all|in|how|much|does|cost)\b/gi,' ').replace(/[?.,!]/g,' ').replace(/\s+/g,' ').trim();
 const sites={chatgpt:'openai.com',spotify:'spotify.com',netflix:'netflix.com',claude:'claude.com',canva:'canva.com',github:'github.com',notion:'notion.com',openrouter:'openrouter.ai'};
 const domain=sites[subject.toLowerCase().split(' ')[0]];
 return subject?(domain?'site:'+domain+' ':'')+subject+' subscription plans pricing monthly features':'';
}

export function changeView(q,history){
 if(q.length>92||!/\b(?:diffe?r\w*|difer\w*|doosr\w*|dusr\w*|alag|another|different|new|naye|change|badlo|badal\w*|switch|alternate|aur|kisi)\b/i.test(q)||!/\b(?:formats?|formt|layout|style|design|tareeq\w*|tarik\w*|tarah|view)\b/i.test(q))return null;
 if(/\b(?:file|pdf|excel|word|docx|pptx|zip|code|html|translate|add|update|latest|search|image|audio|video|new data|mat|nahi|don't|not)\b/i.test(q))return null;
 const last=history.at(-1);
 if(last?.role!=='assistant')return null;
 const steps=last.traceData?.steps||[];
 const response=steps.find(s=>s.type==='response')||last;
 const content=response.content;
 if(!content||response.literal||response.visualResults||response.photo||steps.some(s=>s.clarification||s.file||s.code)||/^\s*\x60\x60\x60/m.test(content))return null;
 const view=((response.view||0)+1)%3;
 return {type:'response',content,view,results:steps.flatMap(s=>s.results||[])};
}
export function priceMetric(text){
 const matches=Array.from(text.matchAll(/(?:USD|PKR|EUR|GBP|INR|[$£€₹])\s*(\d[\d,]*(?:\.\d+)?)/gi));
 if(matches.length!==1||/\d\s*[-–]\s*\d|\b(?:from|starting|up to|per user|per seat|per member|per person|per license|per employee|se shuru)\b/i.test(text))return null;
 const period=text.match(/\b(month(?:ly)?|mo|year(?:ly)?|annual(?:ly)?|yr|mahina|mahana)\b/i)?.[1];
 if(!period||/\b(?:year\w*|annual\w*)\b/i.test(text)&&/\b(?:month\w*|mo)\b/i.test(text))return null;
 const unit=matches[0][0].match(/^[^\d\s]+/)[0].toUpperCase();
 const value=Number(matches[0][1].replaceAll(',',''));
 return Number.isFinite(value)?{value,group:unit+(/^(?:y|ann)/i.test(period)?'year':'month')}:null;
}
export function widths(texts){
 const metrics=texts.map(priceMetric);
 const valid=metrics.filter(Boolean);
 if(valid.length<2||new Set(valid.map(m=>m.group)).size!==1)return [];
 const max=Math.max(...valid.map(m=>m.value));
 return max?metrics.map(m=>m?m.value/max*100:null):[];
}
export function messageMood(text){
 const s=String(text).trim();
 if(s.length>500)return '';
 if(/^(?:hi|hey|hello|salaam|salam|wa[ -]?(?:alaikum|alaykum|alikum)|ass?al[aā]+m\w*|وعلیکم|السلام)(?=[\s!,۔.]|$)/i.test(s))return 'welcome';
 if(/^(?:sorry|maaf|i could not verify|i couldn't|cannot verify|unable to|warning|please note|ehtiyat)\b/i.test(s))return 'caution';
 if(/^(?:great|perfect|excellent|awesome|thank you|thanks|you're welcome|shukriya|zabardast|boh[ao]t ach\w+|bilkul|done|ready|successfully|congratulations|mubarak)\b/i.test(s)&&!/\b(?:not|can't|cannot|failed|nahi|nhi|but|lekin)\b/i.test(s))return 'good';
 if(/^(?:ok(?:ay)?|ji|haan|acha|theek|sure|of course|no problem|I'm here|main theek|kese|kaise|how can I|what would you)\b/i.test(s))return 'chat';
 if(s.length<165&&!/[\n\x60|]/.test(s)&&!/^https?:/i.test(s))return 'chat';
 return '';
}

export function priceSentences(value){
 if(value.length>3000||/[\n|*#\x60<>[\]]|https?:/i.test(value))return null;
 const sentences=value.trim().split(/(?<=[.!?۔])\s+/);
 const selected=sentences.map((s,i)=>priceMetric(s)?i:-1).filter(i=>i>=0);
 if(selected.length<2||selected.at(-1)-selected[0]+1!==selected.length)return null;
 return {before:sentences.slice(0,selected[0]).join(' '),items:sentences.slice(selected[0],selected.at(-1)+1).map(s=>({detail:s,metric:s})),after:sentences.slice(selected.at(-1)+1).join(' ')};
}
const words=/(\b(?:not (?:completed|successful|resolved|approved|passed|working|available|supported|recommended|successful|good|safe|approved|bad|failed)|no (?:issues?|errors?|problems?)|kaam nahi (?:karta|kar raha)|nahi (?:chalta|hua)|failed|failure|error|rejected|blocked|unavailable|unsuccessful|unsupported|nakaam|nuqsan|nuksan|kharab|passed|successfully|successful|success|completed|resolved|approved|excellent|zabardast|kamyaab|behtareen|faida|fayda|pending|warning|caution|at risk|ehtiyat|incomplete)\b)/gi;
export function highlights(value){
 if(typeof value!=='string'||/https?:|@|\b(?:without|never|didn't|wasn't|isn't|not an?|no longer)\b/i.test(value))return [value];
 return value.split(words).map((phrase,i)=>{
   if(i%2===0||/^(?:not bad|not failed)$/i.test(phrase))return phrase;
   const tone=/^(?:no |passed|success|completed|resolved|approved|excellent|zabardast|kamyaab|behtareen|faida|fayda)/i.test(phrase)?'good':/^(?:pending|warning|caution|at risk|ehtiyat|incomplete)/i.test(phrase)?'caution':'bad';
   return {phrase,tone};
 });
}
