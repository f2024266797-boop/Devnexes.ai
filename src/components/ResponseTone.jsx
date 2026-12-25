import {highlights} from '../services/answerView';
import React from 'react';
import {CircleCheck, CircleX, TriangleAlert, Info} from 'lucide-react';
import {labelTone} from '../services/responseTone';
const icons={good:CircleCheck,bad:CircleX,caution:TriangleAlert,info:Info};
export function Tone({tone,children}){
  const Icon=icons[tone];
  if(!Icon)return children;
  return <span className="answer-tone" data-tone={tone}><Icon aria-hidden="true" size={15} strokeWidth={2}/>{children}</span>;
}
export function Emphasis({children}){
  return React.Children.map(children,part=>typeof part!=='string'?part:highlights(part).map((token,i)=>typeof token==='string'?token:<span key={i} className="av-word" data-tone={token.tone}>{token.phrase}</span>));
}
export function MarkLabel({children}){
  const parts=React.Children.toArray(children);
  if(typeof parts[0]!=='string')return <Emphasis>{children}</Emphasis>;
  const m=parts[0].match(/^([^:：\n]{2,32}[:：])(?:\s+|$)/);
  const name=m?m[1]:parts[0];
  const tone=labelTone(name);
  if(!tone)return <Emphasis>{children}</Emphasis>;
  return <><Tone tone={tone}>{name}</Tone><Emphasis>{parts[0].slice(name.length)}{parts.slice(1)}</Emphasis></>;
}
