import {codeTiles,readyNotice,codeDetails} from './codeTile.js';
import {buildOffice,mime} from './office.js';
import {dvxToReadableText} from './uiBlocks.js';
import {wrapUntrusted} from './untrusted.js';

export function readable(msg){
 if(msg.role==='assistant'&&readyNotice(msg.content||msg.traceData?.steps?.find(s=>s.type==='response')?.content)){
   const files=codeTiles(msg.traceData?.steps);
   if(files.length)return files.map(step=>{const {title,meta}=codeDetails(step);return title+' · '+meta}).join('\n');
 }
 return dvxToReadableText(msg.role==='user'?(msg.displayContent??msg.content??''):msg.content||msg.traceData?.steps?.find(s=>s.type==='response')?.content||'').trim();
}
export function branch(chat,id){
 const index=chat.messages.findIndex(m=>m.id===id);
 if(index<0)throw Error('Message missing');
 const messages=structuredClone(chat.messages.slice(0,index+1));
 for(const message of messages)delete message.saved;
 return {id:'conv-'+crypto.randomUUID(),title:'Branch · '+chat.title,sourceId:chat.id,messages};
}
export function replyContext(reply){
 if(!reply?.text)return '';
 return '\n\n'+wrapUntrusted(reply.text,{source:'quoted message',max:10000});
}
export function sheetData(rows){
 if(rows.length<2||rows[0].length<2||rows[0].length>26||!rows.every(r=>r.length===rows[0].length))return null;
 const headers=rows[0];
 const data=rows.slice(1).map(row=>row.map(v=>{
   const s=String(v).trim();
   return /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(s)&&s.replace(/\D/g,'').length<=15?Number(s):String(v);
 }));
 const metrics=headers.map((name,index)=>({name,index})).filter(({index,name})=>index>0&&!/^(?:id|code|phone|year|zip|serial|date)$/i.test(name)&&data.every(r=>typeof r[index]==='number'));
 return {title:'Chat table',headers,rows:data,metrics};
}
export function docData(title,text){
 const blocks=text.split('\n').map(line=>line.trim()).filter(Boolean).map(line=>{
   const op=/^#{1,6} /.test(line)?'heading':/^[-*] /.test(line)?'item':'text';
   return {op,text:line.replace(/^(?:#{1,6}|[-*]) /,'').replace(/\*\*([^*]+)\*\*/g,'$1')};
 });
 return {title,blocks};
}
export async function downloadOffice(ext,data){

 const bytes=await buildOffice(ext,data);
 const {default:Zip}=await import('jszip');
 const zip=await Zip.loadAsync(bytes,{checkCRC32:true});
 const path=ext==='docx'?'word/document.xml':'xl/worksheets/sheet1.xml';
 const file=zip.file(path);
 if(!file)throw Error('Missing document contents');
 const xml=await file.async('text');
 if(new DOMParser().parseFromString(xml,'application/xml').querySelector('parsererror'))throw Error('Invalid document');
 const url=URL.createObjectURL(new Blob([bytes],{type:mime(ext)}));
 const a=document.createElement('a');
 a.href=url;a.download=data.title.replace(/[\\/:*?"<>|]/g,' ').slice(0,80)+'.'+ext;a.click();
 setTimeout(()=>URL.revokeObjectURL(url),30000);
}
