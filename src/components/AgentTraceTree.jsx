import CommandReply from './CommandReply';
import './codeTile.css';
import {codeTiles,readyNotice,codeDetails} from '../services/codeTile';
import ImageReadings from './ImageReadings';
import References,{SiteIcon} from './References';
import React,{useState} from 'react';
import {FileCode2,ArrowUpRight,ChevronRight,LoaderCircle,CheckCircle2,AlertCircle,Clock3} from 'lucide-react';
import {NODE_DEFINITIONS} from '../services/nodeRegistry';
import FileResult from './FileResult';
import MarkdownRenderer from './MarkdownRenderer';

function NodeIcon({status}) {
  if(status==='running')return <LoaderCircle size={14} className="animate-spin text-blue-500"/>;
  if(status==='completed')return <CheckCircle2 size={14} className="text-emerald-500"/>;
  if(status==='waiting')return <Clock3 size={14} className="text-amber-500"/>;
  return <AlertCircle size={14} className="text-amber-500"/>;
}
function label(node){
  if(node.type==='planning')return node.name==='Choose tools'?'Choose tools':node.status==='completed'?'Task plan':'Planning your request';
  if(node.type==='clarification')return 'Input requested';
  if(node.method==='reasoning')return 'Math reasoning';
  if(node.type==='cmd')return 'Command guidance';
  if(node.type==='imagegen')return 'Image link';
  return node.name || NODE_DEFINITIONS[node.type]?.shortLabel || node.type;
}
function ToolResult({value}){
 const [limit,setLimit]=useState(10);
 const rows=value.split('\n').map(line=>line.split('\t'));
 if(rows.length<2||rows[0].length<2||!rows.every(row=>row.length===rows[0].length))return <div dir="auto" className="whitespace-pre-wrap tool-result">{value}</div>;
 return <section className="agent-table">
    <div className="custom-scrollbar"><table><tbody>{rows.slice(0,limit).map((row,i)=><tr key={i}>{row.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody></table></div>
    {rows.length>10&&<button type="button" onClick={()=>setLimit(limit>=rows.length?10:limit+20)}>{limit>=rows.length?'Show fewer':'Show more · '+(rows.length-limit)+' remaining'}</button>}
 </section>
}
function Step({node}){
  const sources=node.results?.filter(s=>/^https?:\/\//i.test(s.url))||[];
  const live=node.status==='running';
  const details=[node.provider==='openrouter'&&'OpenRouter Free',!live&&node.status!=='completed'&&node.status,node.excerptsOnly?'Excerpts only':node.retry?(live?'Retrying':'Retried'):''].filter(Boolean);
  return <li data-status={node.status}>
    <NodeIcon status={node.status}/>
    <div><strong role={live?'status':undefined}>{label(node)}{live?'…':''}</strong>
      {details.length>0&&<small>{details.join(' · ')}</small>}
      {node.error&&<p>{node.error}</p>}
      {node.query&&!sources.length&&<details><summary>Search query</summary><p>{node.query}</p></details>}
      {!!sources.length&&<details><summary>View sources</summary>{sources.map((s,i)=><a key={i} target="_blank" rel="noreferrer" href={s.url}><SiteIcon url={s.url}/>{s.title||s.url}</a>)}</details>}
    </div>
  </li>
}
export default function AgentTraceTree({traceData,isExecuting,onOpenIdePanel,onVisionSettings,onSelectPhoto}){
  const steps=traceData?.steps||[];
  const literal=steps.find(s=>s.type==='response')?.literal;
  const transcript=steps.find(s=>s.type==='response')?.transcript;
  const downloadText=()=>{
    const url=URL.createObjectURL(new Blob(['\ufeff',response],{type:'text/plain;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download='Transcription.txt';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  const nodes=steps.filter(s=>!['response','phase','header','thinking','cannot_perform'].includes(s.type)&&!(s.type==='planning'&&steps.some(step=>step.type==='thinking')));
  const files=codeTiles(nodes);
  const response=steps.find(s=>s.type==='response')?.content;
  const running=nodes.find(s=>s.status==='running')||steps.find(s=>s.type==='planning'&&s.status==='running');
  const answer=steps.find(s=>s.type==='response');
  const writing=isExecuting&&answer?.status==='running'&&nodes.length>0;
  const working=isExecuting&&(!response||!!running||writing);
  const intro=steps.find(s=>s.type==='thinking');
  const [expanded,setExpanded]=useState(false);
  const open=expanded;
  const list=React.useRef(null);
  const follow=React.useRef(true);
  React.useLayoutEffect(()=>{
    if(working&&list.current&&follow.current)list.current.scrollTop=list.current.scrollHeight;
  },[working,nodes.length,open,writing,running?.id]);
  const issues=nodes.filter(s=>!['completed','running'].includes(s.status));
  const issueLabels={waiting:'Needs input',error:'Failed',fallback:'Alternative used',skipped:'Skipped',partial:'Incomplete',stopped:'Stopped'};
  const issueSummary=[...new Set(issues.filter(s=>s.status!=='fallback').map(s=>issueLabels[s.status]||s.status))].join(', ');
  const status=working?'running':issues[0]?.status||'completed';
  const shown=working&&!open?(running?.type==='planning'?'Checking available tools':running?label(running):intro?.status==='running'?intro.name:'Writing answer'):'Thinking';
  const visible=!!intro||nodes.length>0&&(working||nodes.length>1||issues.length||!['format','planning'].includes(nodes[0].type));
  return <div className="min-w-0 space-y-2">
    {visible&&<section className="thinking dv-activity" data-live={working?'yes':'no'}>
      <button type="button" aria-expanded={open} onClick={()=>setExpanded(!expanded)}>
        {!open&&<NodeIcon status={status}/>}<b key={shown} aria-live="polite">{shown}</b>
        {!working&&issueSummary&&<span>{issueSummary}</span>}<ChevronRight size={14}/>
      </button>
      {open&&intro&&<p className="activity-note">{intro.name} {intro.note}</p>}
      {open&&nodes.length>0&&<ol ref={list} onScroll={e=>{const box=e.currentTarget;follow.current=box.scrollHeight-box.scrollTop-box.clientHeight<32}} className="custom-scrollbar">
        {nodes.map((node,i)=><Step key={node.id||i} node={node}/>)}
        {working&&!running&&<Step node={{type:'reply',name:answer?.retry&&!response?'Retrying the answer':writing?'Writing the answer':'Preparing answer',status:'running',startedAt:answer?.startedAt}}/>}
      </ol>}
    </section>}
    {working&&!intro&&!nodes.length&&<div role="status" className="run-summary"><NodeIcon status="running"/>Preparing answer…</div>}
    {steps.find(s=>s.notice)&&<p role="status" className="text-sm text-amber-600">{steps.find(s=>s.notice).notice}</p>}
    {answer?.photo?.startsWith("data:image/")&&<a href={answer.photo} download="photo.webp" className="block w-fit max-w-full"><img className="rounded-2xl max-w-full max-h-96" alt={response} src={answer.photo}/><span className="text-sm text-[var(--accent)]">Download image</span></a>}
    {response&&!(files.length&&readyNotice(response))&&<div className="dv-answer">{answer?.command?<CommandReply value={response}/>:answer?.visualResults||answer?.overview?<ImageReadings answer={answer} onSelect={onSelectPhoto}/>:literal?<ToolResult value={response}/>:<MarkdownRenderer content={response} view={answer.view}/>}</div>}
    {!isExecuting&&steps.some(s=>s.visionSetup)&&onVisionSettings&&<button className="run-file" type="button" onClick={onVisionSettings}>Free vision backup · API Keys <ChevronRight size={16}/></button>}
    {steps.filter(s=>s.type==='references'&&s.search).map(s=><References key={s.id} step={s}/>)}
    {transcript&&response&&<button className="run-file" type="button" onClick={downloadText}>Download text · TXT</button>}
    {nodes.filter(n=>n.file).map(n=><FileResult key={n.id} file={n.file}/>)}
    {!isExecuting&&files.map((step,i)=>{
      const {title,meta}=codeDetails(step);
      return <button type="button" key={step.id||i} className="code-tile"
        aria-label={'Open '+title+' in code panel, '+meta}
        onClick={()=>onOpenIdePanel(step.code,step.title,step.language)}>
        <span className="code-tile-icon"><FileCode2 size={23} aria-hidden="true"/></span>
        <span className="code-tile-body"><strong dir="auto">{title}</strong><span>{meta}</span></span>
        <span className="code-tile-open">Open<ArrowUpRight size={16} aria-hidden="true"/></span>
      </button>;
    })}
  </div>;
}