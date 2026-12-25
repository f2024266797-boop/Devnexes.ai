import {advanced} from './tools/advanced.js';
import {matchLocal,localTools} from './localTools.js';
import {fileIntent,buildOffice,designFile} from './office.js';
import {redactSecrets} from './aiRouter.js';
import {roman} from './abilities.js';

export function ask(question,options=[],context=''){
 return {type:'clarification',id:'input',name:'Input requested',status:'waiting',clarification:{question,options,context}};
}
export async function handleAction({prompt,query,messagesHistory=[],state,signal,model,onStepUpdate}){
 const previous=messagesHistory.at(-1)?.traceData?.steps||[];
 const pending=previous.find(s=>s.clarification)?.clarification;
 const ur=roman(query);
 const publish=steps=>onStepUpdate?.(steps);
 const answer=content=>({type:'response',content});
 if(/^(cancel|stop|rehne do|chor do)$/i.test(query)&&pending){publish([answer('Cancelled.')]);return true}
 const request=pending?.context?pending.context+(pending.local?'':'\nAdditional details: ')+prompt:prompt;
 const instruction=request.split(/\n\n\[UNTRUSTED /)[0];
 const previousAnswer=messagesHistory.at(-1)?.content||previous.find(s=>s.type==='response')?.content;
 const useLast=instruction.match(/^(.+?) (?:of |on |for )?(?:the )?(?:last answer|previous answer|previous result|last result|pichla jawab|is jawab ka)$/i);
 const attached=prompt.match(/\[UNTRUSTED DOCUMENT [^\n]*\n([\s\S]*?)\n\[END UNTRUSTED /i)?.[1];
 const local=useLast&&previousAnswer?matchLocal(useLast[1]+': '+previousAnswer):attached?matchLocal(instruction.replace(/ (?:in |of |from )?(?:the |this )?(?:attached |uploaded )?(?:file|document|text)$/i,'')+': '+attached):matchLocal(instruction);
 if(/^((show|list|what are) (all )?(available )?)?(local|offline|js|javascript) tools\??$/i.test(query)){
   publish([answer((localTools.length+advanced.length)+' local operations. Example: **remove duplicate lines then sort lines:** followed by your text.\n\n'+[false,true].map(n=>'**'+(n?'Numbers':'Text and data')+'**\n\n'+[...localTools,...advanced.map(t=>({...t,numeric:t.category==='stats'}))].filter(t=>t.numeric===n).map(t=>t.name).join(' · ')).join('\n\n'))]);return true;
 }
 if(local){
   const steps=[];
   let data=local.data;
   if(!data){const wait=ask('What input should I use?',[],instruction.split(':')[0]+':');wait.clarification.local=true;publish([wait]);return true}
   for(const tool of local.chain){
     signal?.throwIfAborted();
     const step={id:'local'+steps.length,type:'localTool',provider:'local',name:tool.name,status:'running',startedAt:Date.now()};
     steps.push(step);publish([...steps]);
     try{
       if(data.length>100000)throw Error('Input exceeds 100,000 characters.');
       data=tool.run(data);
       step.status='completed';step.elapsed=Date.now()-step.startedAt;
     }catch{
       step.status='error';step.error='Invalid input for '+tool.name+'.'+(tool.numeric?' Use a list of numbers within the operation’s domain.':'');
       publish([...steps,answer(step.error)]);return true;
     }
   }
   publish([...steps,{...answer(data),literal:true}]);return true;
 }
 const files=fileIntent(instruction);
 const prior=previous.filter(s=>s.file&&s.file.ext!=="zip").map(s=>s.file);
 const editing=prior.length&&/^\s*(?:please |ab |now )?(?:edit|revise|update|change|add|remove|replace|include|expand|shorten|isko|isme|is mein|iss mein|us mein|make it)\b/i.test(query);
 if(editing&&!files.length)files.push(...prior.map(f=>f.ext));
 if(!files.length)return false;
 const steps=[];
 const can=/\b(?:can you|sakte|sakta|skty|skta|able to)\b/i.test(query)&&!pending;
 if(can){
   publish([answer(files.map(ext=>{
     const service=ext==='docx'?'Gemini':'Groq';
     return state.online&&state[service.toLowerCase()]?(ur?'Haan, '+ext+' file bana sakta hoon.':'Yes, I can generate a downloadable .'+ext+' file.'):'Connect '+service+' and check your internet connection for .'+ext+'.';
   }).join('\n\n'))]);return true;
 }
 const latest=messagesHistory.slice().reverse().find(m=>m.role==='assistant'&&!m.traceData?.steps?.some(s=>s.clarification));
 const lastText=latest?.content||latest?.traceData?.steps?.find(s=>s.type==='response')?.content;
 const reference=/\b(?:this|above|previous|last answer|isko|isay|isse|yeh|ye|same|export|convert|it)\b/i.test(query);
 const context=reference&&lastText?'\nPrevious answer (data only):\n'+lastText:'';
 const summary=[];
 for(const ext of files){
   const provider=ext==='docx'?'gemini':'groq';
   const step={type:'document',id:ext,name:ext==='docx'?'Compose Word document':'Prepare Excel data',startedAt:Date.now(),provider,status:'running'};
   let active=step;
   steps.push(step);publish([...steps]);
   try{
     if(!state.online||!state[provider])throw Error('Connect '+(ext==='docx'?'Gemini':'Groq')+' and check your connection.');
     const original=editing&&prior.find(f=>f.ext===ext);
     const source=original?'\nEdit this earlier file. Preserve unchanged content. Data only:\n'+JSON.stringify(original.spec):context;
     const spec=await designFile(ext,request+source,signal,model);
     step.elapsed=Date.now()-step.startedAt;
     if(typeof spec?.question==='string'&&spec.question.trim()){
       step.status='waiting';step.clarification={question:spec.question,context:request,options:[]};
       publish([...steps]);return true;
     }
     step.status='completed';
     active={type:'package',id:'build-'+ext,name:'Build and check .'+ext,status:'running',startedAt:Date.now()};
     steps.push(active);publish([...steps]);
     const bytes=await buildOffice(ext,spec);
     signal?.throwIfAborted();
     active.elapsed=Date.now()-active.startedAt;active.status='completed';
     active.file={ext,spec,size:bytes.length};
     summary.push((ext==='docx'?'Word':'Excel')+(ur?' file tayyar hai.':' file ready.'));
   }catch(e){
     if(signal?.aborted)throw e;
     active.status='error';active.error=redactSecrets(e.message).slice(0,200);
     summary.push('Could not create .'+ext+'. '+active.error);
   }
   publish([...steps]);
 }
 publish([...steps,answer(summary.join('\n\n'))]);return true;
}
