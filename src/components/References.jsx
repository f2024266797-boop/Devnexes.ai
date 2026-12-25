import React,{useState} from 'react';
import {publicLink} from '../services/presentation';

export function SiteIcon({url}){
 const [failed,setFailed]=useState(false);
 const domain=publicLink(url)?.hostname;
 if(!domain||failed)return null;
 return <img className="site-icon" alt="" loading="lazy" referrerPolicy="no-referrer" width="15" height="15" onError={()=>setFailed(true)} src={'https://www.google.com/s2/favicons?sz=32&domain='+encodeURIComponent(domain)}/>;
}
export default function References({step}){
 const [failed,setFailed]=useState([]);
 const [all,setAll]=useState(false);
 const items=(step.images||[]).filter(item=>!failed.includes(item.src)&&publicLink(item.src)&&publicLink(item.href));
 if(!step.search||(!items.length&&!step.explicit))return null;
 return <section className="picture-set" aria-label="Reference images">
   {!!items.length&&<div className="picture-grid">{items.slice(0,all?6:3).map(item=>
     <div className="visual-source" key={item.src}><a href={item.href} target="_blank" rel="noreferrer" title={item.title||item.domain}>
       <img alt={item.title||step.search} src={item.src} loading="lazy" referrerPolicy="no-referrer" onError={()=>setFailed(old=>[...old,item.src])}/>
       <span><SiteIcon url={item.href}/><span>{item.domain}</span></span>
     </a>{item.license&&publicLink(item.licenseUrl)&&<small>{item.author} · <a href={item.licenseUrl} target="_blank" rel="noreferrer">{item.license}</a></small>}</div>)}</div>}
   {!items.length&&failed.length>0&&<span>Previews unavailable.</span>}
   <footer>{!!items.length&&step.provider&&<span>Via {step.provider}</span>}
     {items.length>3&&<button type="button" onClick={()=>setAll(!all)}>{all?'Show fewer':'Show '+(items.length-3)+' more'}</button>}
     <a target="_blank" rel="noreferrer" href={'https://www.google.com/search?tbm=isch&q='+encodeURIComponent(step.search)}>Google Images ↗</a>
   </footer>
 </section>;
}
