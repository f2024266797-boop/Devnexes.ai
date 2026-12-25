import {Tone} from './ResponseTone';
import {labelTone,valueTone} from '../services/responseTone';
import React,{useState} from 'react';
import {Search, Check, ArrowUpDown, Copy, Download, ChevronRight} from 'lucide-react';
import {byId,sheetText} from '../services/formats';
import './formats.css';

function Cell({value}){
  const [open,setOpen]=useState(false);
  if(!value || value.length<=280)return value||'—';
  return <>{open?value:value.slice(0,260)+'…'} <button type="button" className="more" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?'Less':'Read more'}</button></>;
}
function download(block,spec,fields){
  const encode=v=>'"'+String(v).replace(/^[=+@-]/,m=>"'"+m).replaceAll('"','""')+'"';
  const data=[fields,...block.rows].map(r=>r.map(encode).join(',')).join('\r\n');
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob(['\ufeff'+data],{type:'text/csv;charset=utf-8'}));
  link.download=spec.id+'.csv'; link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1500);
}
const numeric=v=>/^[-+]?\d+(?:\.\d+)?$/.test(v)?Number(v):null;
export default function Sheet({block}){
  const spec=byId.get(block.format);
  const [done,setDone]=useState([]);
  const [filter,setFilter]=useState('');
  const [sort,setSort]=useState(null);
  const [copied,setCopied]=useState('');
  const [limit,setLimit]=useState(8);
  if(!spec)return null;
  const {family}=spec;
  const report=family==='Report'||['incident-report','weekly-report','executive-summary','research-brief','case-study'].includes(spec.id);
  const present=value=>value&&!/^(?:—|n\/a|not applicable|not provided|not available|unknown|none|not specified|null)$/i.test(value);
  const pair=spec.id==='feature-matrix'&&block.title.split(/\s+(?:vs\.?|versus)\s+/i);
  const fields=pair?.length===2&&pair.every(s=>s.length<38)?[spec.fields[0],...pair,spec.fields[3]]:spec.fields;
  const rows=block.rows.map((row,i)=>({row,i})).filter(({row})=>row.join(' ').toLowerCase().includes(filter.toLowerCase()));
  if(sort)rows.sort((a,b)=>sort.dir*a.row[sort.col].localeCompare(b.row[sort.col],undefined,{numeric:true}));
  const compactRows=block.rows.length>=5&&block.rows.every(row=>row.every(cell=>cell.length<65));
  const table=['Compare','Register','Budget','Reference'].includes(family);
  const total=family==='Budget'&&block.rows.every(row=>numeric(row[1])!==null)?block.rows.reduce((sum,row)=>sum+Number(row[1]),0):null;
  function details(row,start=1){return row.slice(start).map((value,j)=>present(value)?<div key={j}><small><Tone tone={labelTone(fields[start+j])}>{fields[start+j]}</Tone></small><span><Cell value={value}/></span></div>:null)}
  return <section className="sheet" data-density={compactRows?'compact':block.rows.some(row=>row.join(' ').length>200)?'long':'normal'} data-format={spec.id} data-family={family} aria-label={spec.name}>
    <header className="fmt-row"><div><strong>{block.title}</strong></div>
      <div className="fmt-tools">
        <button type="button" className="fmt-btn" aria-label="Copy answer" title="Copy formatted answer" onClick={async()=>{try{await navigator.clipboard.writeText(sheetText(block));setCopied('Copied')}catch{setCopied('Copy failed')}setTimeout(()=>setCopied(''),1800)}}>{copied||<Copy size={15}/>}</button>
        <button type="button" className="fmt-btn" aria-label="Download CSV" title="Download CSV" onClick={()=>download(block,spec,fields)}><Download size={16}/></button>
      </div>
    </header>
    {block.summary&&!block.rows.some(row=>row.includes(block.summary))&&<div className="sheet-summary">{block.summary}</div>}
    {family==='Checklist'&&<div className="fmt-track"><progress value={done.length} max={block.rows.length}/>{done.length} / {block.rows.length}</div>}
    {block.rows.length>6&&<label className="fmt-search"><Search size={14}/><input value={filter} placeholder="Filter rows" onChange={e=>{setFilter(e.target.value);setLimit(8)}}/></label>}
    {!rows.length?<div className="fmt-item">No matching rows</div>:report?
    <div className="report-body">{rows.slice(0,limit).map(({row,i})=><article key={i}>
      <h3><Tone tone={labelTone(row[0])}>{row[0]}</Tone></h3>
      {present(row[1])&&<div className="lead"><Tone tone={valueTone(row[1],fields[1])}><Cell value={row[1]}/></Tone></div>}
      {row.slice(2).map((value,j)=>present(value)&&!row.slice(0,j+2).includes(value)&&<div key={j} className="finding"><b><Tone tone={labelTone(fields[j+2])}>{fields[j+2]}</Tone></b> <Cell value={value}/></div>)}
    </article>)}</div>:family==='Timeline'?
    <ol className="event-list">{rows.slice(0,limit).map(({row,i})=><li key={i}><small>{row[0]}</small><strong>{row[1]}</strong>{present(row[2])&&<div><Cell value={row[2]}/></div>}</li>)}</ol>:spec.id==='feature-matrix'&&!compactRows?
    <div className="comparison">{rows.slice(0,limit).map(({row,i})=><section key={i}>
      <h3>{row[0]}</h3>
      <div className="pair">{[1,2].map(j=><div key={j}><b>{fields[j]}</b><span><Cell value={row[j]}/></span></div>)}</div>
      {present(row[3])&&!row.slice(1,3).includes(row[3])&&<div className="delta"><Cell value={row[3]}/></div>}
    </section>)}</div>:table?
    <div className="sheet-scroll" tabIndex={0}><table><thead><tr>{fields.map((field,i)=><th key={field} scope="col" aria-sort={sort?.col===i?(sort.dir===1?'ascending':'descending'):'none'}><button type="button" onClick={()=>setSort({col:i,dir:sort?.col===i?-sort.dir:1})}>{field} <ArrowUpDown size={11}/></button></th>)}</tr></thead>
      <tbody>{rows.slice(0,limit).map(({row,i})=><tr key={i}>{row.map((v,j)=><td data-field={fields[j]} key={j}><span>{spec.id==='color-palette'&&/^#[0-9a-f]{6}$/i.test(v)&&<i className="fmt-color" style={{backgroundColor:v}}/>}<Tone tone={valueTone(v,fields[j])}><Cell value={v}/></Tone></span></td>)}</tr>)}</tbody></table></div>:
    <div className="fmt-items">{rows.slice(0,limit).map(({row,i})=>{
      const [label,value,limit]=row;
      if(family==='Learn')return <details key={i} className="fmt-item"><summary>{label}<ChevronRight size={16}/></summary>{details(row)}</details>;
      if(family==='Checklist')return <label key={i} className="fmt-item fmt-check"><input type="checkbox" checked={done.includes(i)} onChange={()=>setDone(old=>old.includes(i)?old.filter(v=>v!==i):[...old,i])}/><span><b><Tone tone={labelTone(label)}>{label}</Tone></b><small>{row.slice(1).filter(present).join(' · ')}</small></span>{done.includes(i)&&<Check size={16}/>}</label>;
      if(family==='Metrics')return <div className="fmt-item" key={i}><small>{label}</small><strong>{value}</strong>{numeric(value)!==null&&numeric(limit)>0&&Number(value)>=0&&<progress max={Number(limit)} value={Math.min(Number(value),Number(limit))}/>} {details(row,2)}</div>;
      if(spec.id==='study-plan'||spec.id==='recipe'){
        const numbered=/^(?:(?:step|qadam|din|day) )?\d+[.)]?$/i.test(label);
        const words=text=>' '+String(text).toLowerCase().replace(/[^\p{L}\p{N}./]+/gu,' ').trim()+' ';
        const redundant=spec.id==='recipe'&&words(value).includes(words(limit));
        const sameTime=spec.id==='recipe'&&row[3]&&value?.replace(/(\d+)\s*(?:se|to)\s*(\d+)/g,'$1-$2').includes(row[3]);
        return <div className="fmt-item lesson" key={i}>
          <span className="lesson-index">{numbered?label:i+1}</span>
          <div><div className="lesson-heading"><strong><Cell value={numbered?value:label}/></strong>
            {present(row[3])&&!sameTime&&<time>{row[3]}</time>}</div>
            {!numbered&&present(value)&&<p><Cell value={value}/></p>}
            {!redundant&&present(limit)&&<p><Cell value={limit}/></p>}
          </div>
        </div>
      }
      return <div className="fmt-item" key={i}>
        {family==='Guide'&&!/^(?:step |qadam )?\d+[.:) -]?/i.test(label)&&<span className="fmt-num">{i+1}</span>}
        <b>{label}</b>
        {family==='Writing'||family==='Schedule'?<div><span><Cell value={value}/></span>{details(row,2)}</div>:details(row)}
      </div>
    })}</div>}
    {rows.length>8&&<button type="button" className="more rows" onClick={()=>setLimit(limit>=rows.length?8:limit+8)}>{limit>=rows.length?"Show fewer":"Show more · "+(rows.length-limit)+" remaining"}</button>}
    {total!==null&&<footer className="fmt-row">Total · all rows<strong>{block.unit} {total.toLocaleString(undefined,{maximumFractionDigits:4})}</strong></footer>}
  </section>;
}
