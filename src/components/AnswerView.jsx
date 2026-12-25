import {Emphasis} from './ResponseTone';
import React from 'react';
import {Hand,MessageCircle,CheckCircle2,AlertCircle,Layers3,Info} from 'lucide-react';
import {widths,messageMood,priceSentences} from '../services/answerView';
import {labelTone} from '../services/responseTone';
import './answerView.css';

const text=n=>n?.value??(n?.children||[]).map(text).join('');
const content=children=>React.Children.toArray(children).filter(React.isValidElement);
export function AnswerTable(node,children,view){
 const groups=node.children.filter(n=>n.tagName==='thead'||n.tagName==='tbody');
 if(groups.length!==2)return null;
 const labels=groups[0].children.find(n=>n.tagName==='tr')?.children.filter(n=>n.tagName==='th').map(text)||[];
 const cost=labels.findIndex(name=>/\b(price|pricing|fee|cost|rate|charges?|qeemat|keemat|monthly|mahana|قیمت)\b/i.test(name));
 if(!view&&(cost<1||!labels.some(l=>/\b(plan|plans|tier|package|subscription|membership|option|edition|service|naam|name)\b/i.test(l))))return null;
 if(labels.length<2||labels.length>6)return null;
 const body=content(children)[1];
 if(!body)return null;
 const rows=content(body.props.children).map(row=>content(row.props.children));
 if(rows.length<2||rows.length>12||rows.some(r=>r.length!==labels.length))return null;
 return <Tiles view={view} items={rows.map(row=>({
   title:row[0].props.children,
   price:cost>0?row[cost].props.children:null,
   metric:cost>0?text(row[cost].props.node):'',
   detail:row.map((cell,index)=>index>0&&index!==cost?<div key={index}><small>{labels[index]}</small>{cell.props.children}</div>:null)
 }))}/>;
}
export function AnswerList(node,children,view){
 const nodes=node.children.filter(n=>n.tagName==='li');
 const rows=content(children);
 if(nodes.length<2||nodes.length>12||rows.length!==nodes.length||nodes.some(n=>n.children.some(child=>['ul','ol','input'].includes(child.tagName))))return null;
 const items=nodes.map((n,i)=>{
   const parts=React.Children.toArray(rows[i].props.children);
   const first=n.children[0];
   if(first.tagName==='strong'&&parts.length>1){
     const name=text(first).replace(/[:：]$/,'');
     const detail=parts.slice(1);
     if(typeof detail[0]==='string')detail[0]=detail[0].replace(/^\s*[:：–—-]?\s*/,'');
     return {title:first.children.every(c=>c.type==='text')?name:parts[0],tone:labelTone(name),detail,metric:text(n)};
   }
   const split=typeof parts[0]==='string'&&parts[0].match(/^([^:]{2,38}):\s+(.+)/s);
   if(split)return {title:split[1],tone:labelTone(split[1]),detail:[split[2],...parts.slice(1)],metric:text(n)};
   return {detail:parts,metric:text(n)};
 });
 if(!view&&!items.every(item=>item.title))return null;
 return <Tiles items={items} view={view}/>;
}
function Tiles({items,view}){
 const bars=widths(items.map(item=>item.metric));
 return <div className="av-grid" data-view={view} role="list">{items.map(({title,price,detail,tone},i)=>
   <section key={i} role="listitem" data-kind={tone}>
     <div className="av-name"><span aria-hidden="true">{tone==='good'?'✓':tone==='bad'?'×':tone==='caution'?'!':tone==='info'?'i':String(i+1).padStart(2,'0')}</span>{title}</div>
     <div className="av-body">
       {price&&<div className="av-price">{price}</div>}
       <div className="av-detail"><Emphasis>{detail}</Emphasis></div>
       {bars[i]!=null&&<div className="av-meter" aria-hidden="true"><i style={{width:bars[i]+'%'}}/></div>}
     </div>
   </section>
 )}</div>;
}
export function AnswerShell({value,view,children}){
 if(view<0||/^\s*\x60\x60\x60/m.test(value))return children;
 const prices=priceSentences(value);
 if(prices)return <>{prices.before}<Tiles items={prices.items} view={view}/>{prices.after}</>;
 const mood=messageMood(value);
 const Icon=view===1?Layers3:view===2?Info:({welcome:Hand,chat:MessageCircle,good:CheckCircle2,caution:AlertCircle})[mood]||Info;
 const decorated=mood||view;
 if(!decorated||/^(?:[#>|*-]|\d+\.)/m.test(value))return children;
 return <div className="av-note" data-kind={mood||'info'} data-view={view}><Icon size={19} aria-hidden="true"/><div>{children}</div></div>;
}
