import {parseDvxBlock} from './uiBlocks.js';
import {requestJsonRouted,redactSecrets} from './aiRouter.js';
import {buildOffice,designFile,fileIntent} from './office.js';
import {formats} from './formats.js';
export const architecture=q=>/\b(?:arch(?:itecture|itectureal|itectural|techire|tecture|itechture|tecthure|itechire|techure)|system design|system topology|network|deployment|component|infrastructure|microservices?)\b.{0,40}\b(?:diagram|map|design|flowchart|banao|bnao|dikhao|draw)\b|\b(?:draw|diagram|show|design)\b.{0,45}\b(?:architect\w*|architecture|archtechire)\b/i.test(q);
const chart=/\b(?:flow\s*[- ]?chart|flowcahrt|slowchart|flowchrat|flowcart|flow diagram)\b/i;
const capabilities=/\b(?:formats?|fomrat\w*|formates)\b/i;
export function formatQuestion(q){
 return capabilities.test(q)&&/\b(?:which|what|available|support|kon|kaun|kis|kya kya|jis jis|skty|sakte|skte)\b/i.test(q)&&!/\b(?:convert|export|banao|bnao)\b/i.test(q);
}
export function flowIntent(q){
 return (chart.test(q)||architecture(q))&&!/\b(?:source code|write code|generate code|code (?:likh\w*|do|banao|bnao|chahiye)|script|mermaid|plantuml|no diagram|without diagram)\b/i.test(q)&&(!/\b(?:what is|explain|kya hota|how to)\b/i.test(q)||/\b(?:with|using|draw|show|include|banao|bnao|ke sath)\b/i.test(q));
}
const stepsOf=m=>m.traceData?.steps||[];
export async function deliver({query,messagesHistory=[],model,signal,onStepUpdate,state}){
 const history=messagesHistory.slice().reverse();
 if(history[0]&&stepsOf(history[0]).some(s=>s.clarification?.flow)&&!flowIntent(query))query=(stepsOf(history[0]).some(s=>s.clarification?.flow==='architecture')?'Draw an architecture diagram for ':'Draw a flowchart for ')+query;
 const answer=content=>{onStepUpdate?.([{type:'response',content}],true);return true};
 const ur=/\b(?:ma|ky|skty|mujy|ap|kya|kon|jis|kis|banao|bnao|sakte)\b/i.test(query);
 if(formatQuestion(query)){
   const list=['plain text','lists','tables','cards','flowcharts','mind maps','charts','quizzes','flashcards','timelines'];
   const files=['SVG',...(state.online&&state.gemini?['Word (.docx)']:[]),...(state.online&&state.groq?['Excel (.xlsx)','ZIP']:[])];
   return answer((ur?'Main in formats mein jawab de sakta hoon':'Available chat formats')+' — '+list.join(', ')+'.\n\n'+formats.length+(ur?' structured formats bhi hain. Request ke mutabiq format khud select hota hai.':' structured formats are selected automatically.')+'\n\nDownloads — '+files.join(', ')+'.');
 }
 if(query.length<180&&/\b(?:where|kidhar|kahan|kaha|kidr|show me|open)\b/i.test(query)&&/\b(?:py|python)\b/i.test(query)){
   const found=history.flatMap(stepsOf).find(s=>s.type==='code'&&s.code&&s.language==='python'&&s.status==='completed'&&!s.incomplete);
   if(!found)return answer(ur?'Is chat mein Python file nahi bani.':'No Python file was created in this chat. A Word document can be generated directly without a Python script.');
   onStepUpdate?.([{...found},{type:'response',content:'Opened the existing Python file in the code panel. Use Download to save it.'}]);return true;
 }
 const lastDiagram=stepsOf(history[0]||{}).find(s=>s.diagram)?.diagram;
 const updating=lastDiagram&&/\b(?:update|add|remove|rename|replace|change|edit|badlo|badal|hatao|shamil)\b/i.test(query)&&!/\b(?:code|script|new topic|new diagram|file)\b/i.test(query);
 const isChart=flowIntent(query)||updating;
 const system=updating?!!lastDiagram.architecture:architecture(query);
 const word=fileIntent(query).includes('docx');
 const exportLast=word&&/\b(?:ya|ye|yeh|isko|ise|isi|isay|this|that|it|previous|above|same|export|convert)\b/i.test(query);
 if(!isChart&&!exportLast)return false;
 const boundary=history.findIndex(m=>m.role==='user'&&!formatQuestion(m.content)&&!flowIntent(m.content)&&!fileIntent(m.content).includes('docx'));
 const recent=boundary<0?history:history.slice(0,boundary);
 const previous=recent.flatMap(stepsOf).find(s=>s.diagram)?.diagram;
 const subject=recent.find(m=>m.role==='user'&&flowIntent(m.content)&&!bare(m.content))?.content;
 const reuse=bare(query)||exportLast;
 if(!isChart&&(!previous&&!subject))return false;
 const steps=[];
 const emit=()=>onStepUpdate?.(steps.map(s=>({...s})));
 const begin=(name,provider)=>{const step={name,type:'operation',id:'diagram'+steps.length,status:'running',startedAt:Date.now(),provider};steps.push(step);emit();return step};
 const done=step=>{step.status='completed';step.elapsed=Date.now()-step.startedAt;emit()};
 let diagram=reuse?previous:null;
 try{
   if(!diagram){
     const step=begin(system?'Map architecture':'Draw flowchart','groq');
     const text=await requestJsonRouted({model,signal,systemPrompt:system?'Return only JSON {"title":"System name","nodes":[{"id":"a","kind":"client","label":"Browser","detail":"Brief responsibility"}],"edges":[{"from":"a","to":"b","label":"HTTPS"}]}. Draw the system architecture requested, with 3 to 12 connected components. Kinds client, gateway, service, queue, cache, database, storage, external. Each node needs a short label under 22 characters and useful detail in the user language. Include only necessary relationships. Edges should point downstream, no duplicate arrows. Keep edge labels under 12 characters. If scope missing ask using {"question":"Which system should I map?"}.':'Produce a visual flowchart as JSON only. Schema {"title":"...","nodes":[{"id":"a","kind":"start","label":"..."}],"edges":[{"from":"a","to":"b","label":"Yes"}]}. Use 3 to 12 connected nodes. Kinds start, step, decision, end. Short clear labels under 25 characters. For detailed requests include a concise detail field for every node explaining the action or condition. Label decision edges Yes and No. Use separate end nodes for rejected paths. Avoid back edges and crossings. Follow the requested language. No code. If no subject is provided, return {"question":"Which process should the flowchart show?"}.',userPrompt:JSON.stringify({request:query,previousTopic:reuse?subject:undefined,editExistingDiagram:updating?lastDiagram:undefined})});
     const raw=JSON.parse(text);
     if(raw.question){step.status='waiting';step.clarification={question:raw.question,options:[],flow:system?'architecture':true};emit();return true}
     diagram=parseDvxBlock(JSON.stringify({...raw,type:'flowchart',architecture:system}));
     if(!diagram||diagram.nodes.length<2||!diagram.edges.length)throw Error('No valid flowchart returned. Please retry.');
     step.diagram=diagram;done(step);
   }else{
     const step=begin('Reuse flowchart','local');step.diagram=diagram;done(step);
   }
   if(word){
     const step=begin('Prepare Word document','gemini');
     const spec=await designFile('docx','Write a short Word document to accompany the supplied diagram. Use the diagram title and one concise paragraph describing the outcomes. The diagram will be embedded automatically. Do not give instructions or code. Data: '+JSON.stringify(diagram),signal,model);
     if(!spec.blocks?.length)throw Error('Could not prepare the document.');
     done(step);
     const file=begin('Embed diagram and check DOCX','local');
     spec.blocks=spec.blocks.filter(b=>!(b.op==='heading'&&b.text?.trim().toLowerCase()===spec.title.trim().toLowerCase()));
     spec.diagram=diagram;
     const bytes=await buildOffice('docx',spec);
     file.file={ext:'docx',spec,size:bytes.length};done(file);
     steps.push({type:'response',content:ur?'Diagram ke saath Word file tayyar hai.':'Word document ready with the diagram embedded.'});
   }else steps.push({type:'response',content:'```dvx\n'+JSON.stringify(diagram)+'\n```'});
 }catch(e){
   if(signal?.aborted)throw e;
   const message=redactSecrets(e.message).slice(0,210);
   if(steps.at(-1)?.status==='running')Object.assign(steps.at(-1),{status:'error',error:message});
   steps.push({type:'response',content:'Could not create the '+(word?'Word file':'diagram')+'. '+message});
 }
 emit();return true;
}
function bare(q){return /^(?:flow\s*chart|flowcahrt|slowchart|flowchrat|flowcart)(?:\s+(?:diagram|ch|chahiye|banao|bnao|please|do|bana|ky|ke))*[.!? ]*$/i.test(q.trim())}
