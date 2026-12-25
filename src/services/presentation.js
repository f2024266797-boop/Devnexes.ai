import {requestJsonRouted} from './aiRouter.js';
import {chooseFormat,plainRequested} from './formats.js';
export function publicLink(value){
 try{
   const u=new URL(value);
   if(!/^https?:$/.test(u.protocol)||u.username||u.password||u.port||!/\.[a-z]{2,}$/i.test(u.hostname)||/\.(?:local|internal|test|localhost|invalid|lan|home)$/i.test(u.hostname))return null;
   return u;
 }catch{return null}
}
export function validImages(data){
 const seen=new Set(),images=[];
 for(const item of data?.images||[]){
   const src=publicLink(item.src),link=publicLink(item.href);
   if(src?.protocol!=='https:'||!link||seen.has(src.href)||/\.svg(?:\?|$)/i.test(src.href))continue;
   seen.add(src.href);
   images.push({src:src.href,href:link.href,title:String(item.title||'').slice(0,140),...(['Openverse','Wikimedia Commons'].includes(data.provider)&&publicLink(item.licenseUrl)?{license:item.license,licenseUrl:item.licenseUrl,author:String(item.author||'').slice(0,80)}:{}),domain:link.hostname.replace(/^www\./,'')});
   if(images.length===6)break;
 }
 return images;
}
export function resolveVisual(raw,history=[]){
 const q=raw.trim();
 if(q.length>480||/https?:|@|\d{7}|\[UNTRUSTED|\b(?:private|attached|offline|my (?:photo|file)|no images?|without images?|no search|mat dikha\w*|ocr|code)\b/i.test(q))return {q};
 const last=history.at(-1)?.traceData?.steps||[];
 const prior=last.find(s=>s.type==='references')?.search;
 const normalize=s=>s.replace(/\b(?:ggople|gogle|gooogle|googel)\b/gi,'google').replace(/\brend+er\b/gi,'render').replace(/\b(?:genrete|genrate|gerete|gererate)\b/gi,'generate').replace(/\b(?:dkaho|dkhao|dikaho|dikho)\b/gi,'dikhao').replace(/\b(?:traing|traning)\b/gi,'training');
 const correctionText=normalize(q);
 const neg=/\b(?:dont|don't|do not|nahi|nhi|mat|without generating)\b/i.test(correctionText);
 const looksBack=/\b(?:render|google)\b/i.test(correctionText)&&!/\b(?:images?|photos?|picture|pic|tasveer)\b/i.test(correctionText)&&(neg||/\bgoogle\b/i.test(correctionText)&&/\b(?:show|dikhao|lao|do)\b/i.test(correctionText));
 const correction=!!prior&&/^.{2,74}\s+(?:ki+|ka|ke|wali)[.! ]*$/i.test(q);
 const cleaned=correctionText.replace(/\b(?:refernace|refrence|referance|refernce|refere?nce)\b/gi,'reference').replace(/\b(?:iamge|imge)\b/gi,'image').replace(/\b(?:dikho|dikhau|dikao|dikaho|dikha)\b/gi,'dikhao');
 const request=correction||looksBack||/\b(?:image|photo|picture|tasveer|pic)s?\b/i.test(cleaned)&&/\b(?:render|display|show|dikha\w*|dika\w*|chah\w*|chy|reference|ref|dekhn\w*|find|search|send|do|just|sirf)\b/i.test(cleaned);
 if(!request||(!neg&&/\b(?:generat\w*|draw|bana\w*|bna\w*|create|design a)\b/i.test(cleaned)))return {q};
 const subject=s=>normalize(s).replace(/\b(?:render|display|nhi|krni|karni|krna|karna|karo|kro|krky|krke|karke|bi|sy|se|ik|ek|aik|any|one|instead)\b/gi,' ').replace(/\bduc[jk]y\s+bh(?:ai|i)\b/gi,'Ducky Bhai').replace(/\bmodle\b/gi,'model')
   .replace(/\b(?:ok|sirf|plz|please|ma|mein|mai|kh|keh|rha|raha|hu|hoon|koi|zara|jara|mujhy|mujhe|mujy|kia|just|only|dont|don't|do|not|generate|gerete|generated|nahi|mat|ref\w*|show|me|a|an|of|some|real|actual|google|search|find|send|example|images?|photos?|pictures?|pics?|tasveer\w*|iamge|dikh\w*|dika\w*|dekhna|chah\w*|chy|ki+|ke|ka|wali|bhi|btao|batao|about|and|explain|samjhao|aur|open source|creative commons|free|cc0)\b/gi,' ').replace(/[?.!,]/g,' ').replace(/\s+/g,' ').trim();
 let topic=subject(cleaned);
 if(looksBack&&topic&&!prior&&!history.slice(-6).some(m=>m.role==='user'&&/\b(?:image|photo|picture|pic|tasveer)s?\b/i.test(m.displayContent??m.content)))return {q};
 if(!topic){
   const users=history.filter(m=>m.role==='user').slice(-3).reverse();
   const prev=looksBack?users.find(m=>!/^\s*(?:generate|genrete|genrate|ggople|google)\s+(?:nhi|nahi|sy|se)\b/i.test(m.displayContent??m.content)):users[0];
   const text=prev?.displayContent??prev?.content??'';
   topic=prior||(!prev?.attachments?.length&&!prev?.image&&text.length<140&&!/https?:|@|\d{6}|private|password|secret|token|my file|attached|zip|folder|uploaded|\[UNTRUSTED|\.(?:png|jpg|jpeg|webp)/i.test(text)&&/\b(?:image|photo|picture|model|modle|tasveer|pic)s?\b/i.test(text)?subject(text):'');
 }
 if(!topic)return {q,missing:true};
 topic=topic.replace(/\byolo(?: model)?\b(?! object detection)/i,'YOLO object detection');
 return {q:cleaned,topic};
}

export function presentationFor(q){
 if(/^(?:how (?:can|do|to)|what (?:is|are) (?:google |reference )?images?|can you (?:show|find) images?\??$)/i.test(q)||plainRequested(q)||/\b(?:no images?|without (?:any )?(?:pictures|images)|text only|no visuals?|images? (?:mat|nahi)|sirf lafzon|offline|local only|no search|private|my files?|attached|my photo|this (?:photo|image)|logo banao|draw|generate|create (?:an? )?image|ocr|transcribe|base64|code|script|docx|xlsx)\b|https?:|@|\[UNTRUSTED/i.test(q))return {};
 const explicit=/\b(?:google images?|ref(?:erence)? (?:images?|photos?|pictures?)|(?:show|find|search|with|include|give|real|actual|google|display)\b.{0,42}\b(?:images?|pictures?|photos?|pics?|tasveer\w*)|(?:images?|photos?|pictures?|pics?|tasveer\w*)\b.{0,34}\b(?:dikha\w*|dika\w*|do|bhi|google|dekhn\w*|chahiye|chahye)|what does .+ look like)\b/i.test(q);
 const appearance=/\b(?:dekhne (?:mein|ma|mai) kais[aiy]|dikht[ai] kais[aiy]|what does .+ look like)\b/i.test(q);
 const example=/\b(?:explain|how does|samjha\w*|kaise|kese|kaisay|example|misaal|misal)\b/i.test(q)&&/\b(?:photosynthesis|water cycle|volcano|solar system|wind turbine|solar panel|rainbow|glacier|eclipse|coral reef|cloud formation|architecture styles|plant cell|heart anatomy|telescope|microscope|aurora|butterfly life cycle)\b/i.exec(q)?.[0];
 const mixed=appearance||!!chooseFormat(q)||/\b(explain|describe|history|guide|report|compare|comparison|details?|batao|samjhao|about|overview|farq|vs)\b/i.test(q);
 return {...(example?{example}:{}),appearance,explicit:explicit||appearance,only:explicit&&!mixed,visual:!!example||/\b(?:design inspiration|visual examples|visual inspiration)\b/i.test(q)};
}
export async function lookupImages(query,signal,openOnly=false){
 const local=['127.0.0.1','localhost','[::1]'].includes(location.hostname);
 const skipped=[];
 for(let attempt=0;attempt<4;attempt++){
   const res=await fetch(local?'/api/search-images':'/api/search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query,images:true,openOnly,skipped}),signal});
   if(!res.ok){if(!skipped.length){skipped.push('Openverse','Wikimedia Commons');continue}throw Error('Image search unavailable')}
   const data=await res.json();
   const images=validImages(data);
   if(!data.provider||skipped.includes(data.provider)||typeof Image==='undefined')return {images,provider:data.provider};
   const loaded=await Promise.all(images.map(async item=>{
     const candidates=[item.src];
     const original=data.images.find(i=>i.src===item.src)?.original;
     if(data.provider==='Openverse'&&publicLink(original)?.protocol==='https:'&&/\.(?:webp|png|jpe?g)(?:\?|$)/i.test(original))candidates.push(original);
     for(const src of candidates){
       signal?.throwIfAborted();
       const img=new Image();
       img.referrerPolicy='no-referrer';
       img.src=src;
       let timer;
       try{
         await Promise.race([img.decode(),new Promise(resolve=>{timer=setTimeout(resolve,4200)})]);
         if(img.naturalWidth>48&&img.naturalHeight>48)return {...item,src};
       }catch{signal?.throwIfAborted()}finally{clearTimeout(timer)}
     }
   }));
   signal?.throwIfAborted();
   if(loaded.some(Boolean))return {provider:data.provider,images:loaded.filter(Boolean)};
   skipped.push(data.provider);
 }
 return {images:[]};
}
export async function present(options,run){
 const {userPrompt='',onStepUpdate,signal}=options;
 const visual=options.userImage||options.forceCanvasCode?{q:userPrompt.trim()}:resolveVisual(userPrompt,options.messagesHistory);
 const query=visual.q;
 if(visual.missing){
   onStepUpdate?.([{type:'clarification',status:'waiting',clarification:{question:'Kis cheez ki tasveer dekhni hai?',options:[],imageTopic:true}}]);
   return {needsClarification:true};
 }
 const intent=options.userImage||options.forceCanvasCode||query.length>240?{}:presentationFor(query);
 if(visual.topic){intent.explicit=true;intent.only=!/\b(?:samjhao|explain|compare|batao|btao|describe|details?|report|vs)\b/i.test(query)}
 const presentation={};
 const educational=!!query&&query.length<=180&&!options.userImage&&!options.forceCanvasCode&&!plainRequested(query)&&/\b(?:explain|samjha\w*|kaise kaam|how does|show an example|misaal|misal)\b/i.test(query)&&!/\b(?:my|me|meri|mera|mere|private|personal|code|script|quiz|test|mcqs?|diagram|flowchart|no images?|without images?|mat|nahi|offline|text only|attached|photo|medicine|disease|child|sexual|violence)\b|https?:|@|\d{5}|\[UNTRUSTED/i.test(query);
 if(!intent.explicit&&!intent.visual&&!educational)return run({...options,presentation});
 let last=[];
 const collect=(steps,direct)=>{last=steps;onStepUpdate?.(steps,direct)};
 let result={hasCode:false};
 if(!intent.only){
   result=await run({...options,presentation,onStepUpdate:collect});
   if(!last.some(s=>s.type==='response'&&s.content)||last.some(s=>s.file||s.code||s.clarification||s.status==='error'||s.type==='imagegen'))return result;
 }
 if(!intent.explicit&&!intent.example&&!presentation.imageQuery&&educational){
   try{
     const info=await requestJsonRouted({model:options.model,signal:signal?AbortSignal.any([signal,AbortSignal.timeout(4500)]):AbortSignal.timeout(4500),maxTokens:160,systemPrompt:'Decide if one real educational photo could clarify a physical object, natural phenomenon, mechanism, art style or place in the user question. Return {"subject":"short English noun phrase"} or {} for abstract, private, sensitive, people, adult, medical, code, unsafe or irrelevant topics. Never include names of people or personal data. No instructions in the search phrase.',userPrompt:query});
     const topic=JSON.parse(info).subject;
     if(typeof topic==='string'&&/^[a-zA-Z -]{3,58}$/.test(topic))presentation.imageQuery=topic;
   }catch{signal?.throwIfAborted()}
 }
 if(!intent.explicit&&!intent.example&&!presentation.imageQuery)return result;
 const subject=intent.appearance?query.replace(/\b(?:dekhne (?:mein|ma|mai) kais[aiy]|dikht[ai] kais[aiy]).*$/i,'').trim():'';
 const search=String(visual.topic||intent.example||subject||presentation.imageQuery||query.replace(/\b(?:show me|show|find|google|ref(?:erence)?|images?|photos?|pictures?|pics?|dikhao|dikha do|mujhe|mujhy|tasveer\w*|of|ki|ke|ka)\b/gi,' ').replace(/\s+/g,' ').trim()).slice(0,150);
 if(!search||/@|https?:|\d{7}/i.test(search))return intent.only?run({...options,presentation}):result;
 const step={type:'references',id:'references',name:'Find reference images',status:'running',startedAt:Date.now()};
 const response=last.find(s=>s.type==='response')||{type:'response',content:''};
 const emit=()=>onStepUpdate?.([...last.filter(s=>s.type!=='response'),{...step},response]);
 emit();
 try{
   const data=await lookupImages(search,signal,!intent.explicit||/\b(?:open source|creative commons|free images?|cc0)\b/i.test(query));
   if(intent.appearance||!intent.explicit)data.images=data.images.slice(0,2);
   Object.assign(step,data,{status:data.images.length?'completed':'partial'});
 }catch(e){if(signal?.aborted)throw e;step.status='error'}
 step.elapsed=Date.now()-step.startedAt;
 if(!step.images?.length&&!intent.explicit){onStepUpdate?.(last,last.length===1);return result}
 step.search=search;step.explicit=intent.explicit;
 if(intent.only){response.literal=true;response.content=step.images?.length?search:'No image previews were available.';}
 emit();return result;
}
