import React,{useState,useEffect} from 'react';
import {Reply,GitBranch,Bookmark,Volume2,Square,FileText,ChartColumn,Download,ChevronDown} from 'lucide-react';
import {readable,docData,downloadOffice,sheetData} from '../services/chatActions.js';

export function MessageActions({message,onReply,onBranch,onSave,busy}){
 const [playing,setPlaying]=useState(false);
 const [error,setError]=useState('');
 const text=readable(message);
 const sources=message.traceData?.steps?.flatMap(s=>s.results||[]).filter(s=>/^https?:\/\//i.test(s.url||'')&&s.snippet)||[];
 const unique=Array.from(new Map(sources.map(s=>[s.url,s])).values());
 const speech=typeof window==='undefined'?null:window.speechSynthesis;
 useEffect(()=>()=>{if(playing)speech?.cancel()},[playing,speech]);
 function speak(){
   speech.cancel();
   if(playing){setPlaying(false);return}
   const utterance=new SpeechSynthesisUtterance(text.replace(/https?:\/\/\S+/g,'').replace(/[*#|]/g,' '));
   const voice=speech.getVoices().find(v=>v.localService&&v.lang.startsWith(/[\u0600-\u06ff]/.test(text)?'ur':'en'));
   if(!voice){setError('No local voice available for this language.');return}
   utterance.voice=voice;
   utterance.onend=()=>setPlaying(false);
   utterance.onerror=()=>setPlaying(false);
   setPlaying(true);setError('');speech.speak(utterance);
 }
 return <>
   {text&&<button title="Reply to this answer" disabled={busy} onClick={()=>onReply(message)}><Reply size={15}/></button>}
   <button title="Branch from here" disabled={busy} onClick={onBranch}><GitBranch size={15}/></button>
   <button aria-pressed={!!message.saved} title={message.saved?'Remove bookmark':'Bookmark answer'} onClick={onSave}><Bookmark size={15} fill={message.saved?'currentColor':'none'}/></button>
   {text&&speech&&<button title={playing?'Stop reading':'Read aloud'} onClick={speak}>{playing?<Square size={14}/>:<Volume2 size={15}/>}</button>}
   {(text.length>=420||unique.length>0)&&<button title="Download answer as Word" onClick={()=>downloadOffice('docx',docData('Devnexes answer',text)).catch(()=>setError('Word export failed'))}><FileText size={15}/></button>}
   {error&&<small role="status">{error}</small>}
   {!!unique.length&&<details className="source-preview"><summary><ChevronDown size={14}/>Source previews · {unique.length}</summary>
     {unique.map(s=><a key={s.url} href={s.url} target="_blank" rel="noreferrer"><b>{s.title||s.domain}</b><span>{s.snippet.slice(0,390)}</span></a>)}
   </details>}
 </>;
}

export function TableActions({node}){
 const [col,setCol]=useState('');
 const [error,setError]=useState(false);
 const content=n=>n.value??(n.children||[]).map(content).join('');
 const rows=node.children.flatMap(group=>(group.children||[]).filter(n=>n.tagName==='tr').map(row=>row.children.filter(n=>['td','th'].includes(n.tagName)).map(content)));
 const table=sheetData(rows);
 if(!table)return null;
 const metric=table.metrics.find(m=>String(m.index)===col);
 const max=metric?table.rows.reduce((m,r)=>Math.max(m,Math.abs(r[metric.index])),0):0;
 const chartable=table.metrics.length>0&&table.rows.length>1&&table.rows.length<=60;
 return <div className="table-actions">
   <div>
    {chartable&&<button aria-expanded={!!metric} onClick={()=>setCol(metric?'':String(table.metrics[0].index))}><ChartColumn size={14}/>{metric?'Hide chart':'Chart'}</button>}
    {metric&&<select aria-label="Chart column" value={col} onChange={e=>setCol(e.target.value)}>{table.metrics.map(m=><option key={m.index} value={m.index}>{m.name}</option>)}</select>}
    <button onClick={()=>downloadOffice('xlsx',table).catch(()=>setError(true))}><Download size={14}/>Excel</button>
    {error&&<span role="alert">Export failed</span>}
   </div>
   {metric&&<figure aria-label={metric.name}>{table.rows.map((r,i)=><div key={i}><span>{r[0]}</span><div className="bar-track"><i style={{width:(max?Math.abs(r[col])/max*100:0)+'%',background:r[col]<0?'var(--negative)':'var(--accent)'}}/></div><b>{r[col].toLocaleString()}</b></div>)}</figure>}
 </div>;
}
