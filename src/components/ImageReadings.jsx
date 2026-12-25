import './previewFile.css';
import {restoreBundle} from '../services/localVault';
import React,{useEffect,useState} from 'react';
import {cache} from '../services/tools/bundleCache';

function ImageRow({result,large,gallery,onSelect}){
 const [url,setUrl]=useState('');
 const [failed,setFailed]=useState(false);
 const {path,bundle,preview,text,error}=result;
 useEffect(()=>{
   let cancelled=false,src;
   setUrl('');setFailed(false);
   if(!text&&!preview)return;
   restoreBundle(bundle).then(()=>{
     if(cancelled)return;
     const entry=cache.get(bundle)?.find(f=>f.path===path);
     if(!entry?.blob){setFailed(true);return}
     src=URL.createObjectURL(entry.blob);
     setUrl(src);
   }).catch(()=>{if(!cancelled)setFailed(true)});
   return ()=>{cancelled=true;if(src)URL.revokeObjectURL(src)};
 },[path,bundle,preview,text]);
 return <li className={large?'single-preview':''}>
   {url&&!failed&&<button className="zip-thumbnail" type="button" onClick={()=>onSelect(url,{path,bundle})} aria-label={'Open '+path} title={path}>
     <img src={url} loading="lazy" alt={path} onError={()=>setFailed(true)}/>
   </button>}
   <div><b title={path}>{path}</b>
     {failed&&<small>Preview unavailable</small>}
     {large&&url&&!failed&&<a href={url} download={path.split('/').pop()}>Download original</a>}
     {!gallery&&(text||error)&&<p dir="auto">{text||error}</p>}
   </div>
 </li>
}
export default function ImageReadings({answer,onSelect}){
 const {visualResults:results=[],overview,content,otherPaths=[]}=answer;
 const [limit,setLimit]=useState(9);
 const gallery=!!results[0]?.preview&&results.length>1;
 return <section className="photo-results">
   {overview?<strong>{content}</strong>:!results[0]?.preview&&<strong>{results.filter(r=>r.text).length} of {results.length} images analyzed</strong>}
   {results.length>0&&<ol className={gallery?'zip-gallery':''}>{(gallery?results.slice(0,limit):results).map(r=>
     <ImageRow key={r.bundle+'/'+r.path} result={r} large={r.preview&&!gallery} gallery={gallery} onSelect={onSelect}/>
   )}</ol>}
   {gallery&&results.length>limit&&<button type="button" className="run-file" onClick={()=>setLimit(n=>n+12)}>Show more images ({results.length-limit})</button>}
   {otherPaths.length>0&&<details className="archive-files"><summary>View file names ({otherPaths.length})</summary>{otherPaths.map((p,i)=><div key={i}>{p}</div>)}</details>}
 </section>;
}