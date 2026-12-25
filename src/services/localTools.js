// Local operations only. Match the instruction, never the data after the separator.
const splitLines=s=>s.split(/\r?\n/);
const words=s=>s.match(/[\p{L}\p{N}’']+/gu)||[];
const unique=a=>[...new Set(a)];
const counts=a=>a.reduce((m,x)=>m.set(x,(m.get(x)||0)+1),new Map());
const frequency=a=>[...counts(a)].sort((a,b)=>b[1]-a[1]).map(([x,n])=>x+' × '+n);
const title=s=>s[0]?.toUpperCase()+s.slice(1).toLowerCase();
const list=a=>a.join('\n');
const lower=s=>words(s).map(x=>x.toLowerCase());
const json=s=>JSON.parse(s);
const entities={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const esc=s=>s.replace(/[&<>"']/g,x=>entities[x]);
const encode=s=>btoa(Array.from(new TextEncoder().encode(s),n=>String.fromCharCode(n)).join(''));
const decode=s=>new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(s),c=>c.charCodeAt(0)));
function flatten(obj,path=[],out=[]) {
  if(obj&&typeof obj==='object')Object.entries(obj).forEach(([k,v])=>flatten(v,[...path,k],out));
  else out.push([path.join('.'),obj]);
  return out;
}
const operations={
 'count words|word count|words gino':s=>words(s).length,
 'character count|count characters|count letters':s=>[...s].length,
 'count lines|line count':s=>splitLines(s).length,
 'count sentences':s=>s.split(/[.!?۔]+/).filter(x=>x.trim()).length,
 'count paragraphs':s=>s.split(/\r?\n\s*\r?\n/).filter(x=>x.trim()).length,
 'byte size|count bytes':s=>new TextEncoder().encode(s).length,
 'reading time':s=>Math.ceil(words(s).length/220)+' min at 220 words/min',
 'word frequency|count occurrences of words':s=>frequency(lower(s)),
 'character frequency':s=>frequency([...s]),
 'unique words':s=>unique(lower(s)),
 'duplicate words':s=>[...counts(lower(s))].filter(([,n])=>n>1).map(([x])=>x),
 'longest word':s=>words(s).sort((a,b)=>b.length-a.length)[0],
 'shortest word':s=>words(s).sort((a,b)=>a.length-b.length)[0],
 'sort words':s=>words(s).sort((a,b)=>a.localeCompare(b)),
 'sort lines|alphabetize lines':s=>splitLines(s).sort((a,b)=>a.localeCompare(b)),
 'reverse lines':s=>splitLines(s).reverse(),
 'reverse words':s=>words(s).reverse().join(' '),
 'reverse text':s=>[...s].reverse().join(''),
 'remove duplicate lines|deduplicate lines|unique lines':s=>unique(splitLines(s)),
 'remove blank lines|remove empty lines':s=>splitLines(s).filter(x=>x.trim()),
 'trim lines':s=>splitLines(s).map(x=>x.trim()),
 'number lines':s=>splitLines(s).map((x,i)=>(i+1)+'. '+x),
 'bullet list':s=>splitLines(s).map(x=>'• '+x),
 'line frequency':s=>frequency(splitLines(s)),
 'remove extra spaces|normalize whitespace':s=>s.trim().replace(/\s+/g,' '),
 'remove punctuation':s=>s.replace(/\p{P}/gu,''),
 'remove digits':s=>s.replace(/\p{N}/gu,''),
 'remove accents':s=>s.normalize('NFD').replace(/\p{M}/gu,''),
 'uppercase|upper case':s=>s.toUpperCase(),
 'lowercase|lower case':s=>s.toLowerCase(),
 'title case':s=>words(s).map(title).join(' '),
 'sentence case':s=>s.toLowerCase().replace(/(^|[.!?]\s+)\p{L}/gu,x=>x.toUpperCase()),
 'swap case':s=>[...s].map(x=>x===x.toLowerCase()?x.toUpperCase():x.toLowerCase()).join(''),
 'camel case|camelcase':s=>lower(s).map((x,i)=>i?title(x):x).join(''),
 'pascal case|pascalcase':s=>words(s).map(title).join(''),
 'snake case|snake_case':s=>lower(s).join('_'),
 'kebab case|slugify|make slug':s=>lower(s).join('-'),
 'initials|make acronym':s=>words(s).map(x=>x[0].toUpperCase()).join(''),
 'palindrome check|is palindrome':s=>lower(s).join('')===[...lower(s).join('')].reverse().join('')?'Yes':'No',
 'extract emails':s=>unique(s.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi)||[]),
 'mask emails':s=>s.replace(/[\w.+-]+@([\w.-]+\.[a-z]{2,})/gi,'***@$1'),
 'extract links|extract urls':s=>unique(s.match(/https?:\/\/[^\s<>"]+/gi)||[]),
 'extract domains':s=>unique((s.match(/https?:\/\/[^\s<>"]+/gi)||[]).map(x=>new URL(x).hostname)),
 'extract hashtags':s=>unique(s.match(/#[\p{L}\p{N}_]+/gu)||[]),
 'extract numbers':s=>s.match(/[-+]?\d*\.?\d+/g)||[],
 'extract dates':s=>s.match(/\b\d{4}-\d{2}-\d{2}\b/g)||[],
 'url encode|encode url':encodeURIComponent,
 'url decode|decode url':decodeURIComponent,
 'base64 encode|encode base64':encode,
 'base64 decode|decode base64':decode,
 'escape html':esc,
 'unescape html':s=>s.replace(/&(?:amp|lt|gt|quot|#39);/g,x=>Object.keys(entities).find(k=>entities[k]===x)),
 'text to hex':s=>Array.from(new TextEncoder().encode(s),n=>n.toString(16).padStart(2,'0')).join(' '),
 'hex to text':s=>{if(!/^(?:[\da-f]{2}\s*)+$/i.test(s))throw Error('Use hexadecimal byte pairs.');return new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(s.match(/[\da-f]{2}/gi),x=>parseInt(x,16)))},
 'validate json':s=>{json(s);return 'Valid JSON'},
 'json keys':s=>Object.keys(json(s)),
 'json values':s=>Object.values(json(s)).map(x=>JSON.stringify(x)),
 'flatten json':s=>flatten(json(s)).map(([k,v])=>k+' = '+JSON.stringify(v)),
 'parse query string':s=>Array.from(new URLSearchParams(s),([k,v])=>k+' = '+v),
 'json to query string':s=>new URLSearchParams(json(s)).toString()
};
const sum=a=>a.reduce((x,y)=>x+y,0);
const avg=a=>sum(a)/a.length;
const sorted=a=>a.slice().sort((x,y)=>x-y);
const quantile=(a,p)=>{const b=sorted(a),k=(a.length-1)*p,i=Math.floor(k);return b[i]+(k-i)*((b[i+1]??b[i])-b[i])};
const variance=a=>{const m=avg(a);return avg(a.map(x=>(x-m)**2))};
const gcd=(x,y)=>y?gcd(y,x%y):Math.abs(x);
const math={
 'sum|total|jama':sum,'average|mean|ausat':avg,'median':a=>quantile(a,.5),
 'mode':a=>{const m=counts(a),n=Math.max(...m.values());return n===1?'No repeated values':[...m].filter(([,v])=>v===n).map(([x])=>x)},
 'minimum|min':a=>Math.min(...a),'maximum|max':a=>Math.max(...a),
 'range':a=>Math.max(...a)-Math.min(...a),'variance|population variance':variance,
 'standard deviation':a=>Math.sqrt(variance(a)),
 'sample variance':a=>variance(a)*a.length/(a.length-1),
 'sample standard deviation':a=>Math.sqrt(variance(a)*a.length/(a.length-1)),
 'first quartile':a=>quantile(a,.25),'third quartile':a=>quantile(a,.75),
 'interquartile range':a=>quantile(a,.75)-quantile(a,.25),
 'product':a=>a.reduce((x,y)=>x*y,1),'sum of squares':a=>sum(a.map(x=>x*x)),
 'root mean square':a=>Math.sqrt(avg(a.map(x=>x*x))),
 'geometric mean':a=>Math.exp(avg(a.map(x=>Math.log(x)))),
 'harmonic mean':a=>1/avg(a.map(x=>1/x)),
 'sort numbers|ascending order':sorted,'descending order':a=>sorted(a).reverse(),
 'unique numbers':unique,'number frequency':frequency,
 'running total|cumulative sum':a=>{let n=0;return a.map(x=>n+=x)},
 'first differences':a=>a.slice(1).map((x,i)=>x-a[i]),
 'percentage change':a=>(a.at(-1)-a[0])/Math.abs(a[0])*100,
 'absolute values':a=>a.map(Math.abs),'round numbers':a=>a.map(Math.round),
 'floor numbers':a=>a.map(Math.floor),'ceiling numbers':a=>a.map(Math.ceil),
 'square roots':a=>a.map(Math.sqrt),'cube roots':a=>a.map(Math.cbrt),
 'squares':a=>a.map(x=>x*x),'cubes':a=>a.map(x=>x**3),
 'reciprocals':a=>a.map(x=>1/x),'natural logarithms':a=>a.map(Math.log),
 'base 10 logarithms':a=>a.map(Math.log10),
 'degrees to radians':a=>a.map(x=>x*Math.PI/180),'radians to degrees':a=>a.map(x=>x*180/Math.PI),
 'normalize numbers':a=>{const lo=Math.min(...a),d=Math.max(...a)-lo;return a.map(x=>(x-lo)/d)},
 'z scores':a=>{const m=avg(a),sd=Math.sqrt(variance(a));return a.map(x=>(x-m)/sd)},
 'gcd|greatest common divisor':a=>a.reduce(gcd),'lcm|least common multiple':a=>a.reduce((x,y)=>x&&y?Math.abs(x*y)/gcd(x,y):0),
 'decimal to binary':a=>a.map(x=>x.toString(2)),'decimal to hex':a=>a.map(x=>x.toString(16)),
 'decimal to octal':a=>a.map(x=>x.toString(8)),
 'celsius to fahrenheit':a=>a.map(x=>x*1.8+32),'fahrenheit to celsius':a=>a.map(x=>(x-32)/1.8)
};
function numeric(s,name,fn){
 const a=s.trim().split(/[\s,;]+/).map(Number);
 if(!s.trim()||a.length>10000||!a.every(Number.isFinite)||(/^(gcd|lcm)/.test(name)&&!a.every(Number.isSafeInteger)))throw Error('Provide a list of valid numbers.');
 if(name==='percentage change'&&(a.length<2||!a[0]))throw Error('Provide starting and ending values with a nonzero start.');
 const result=fn(a);
 if([result].flat().some(x=>typeof x==='number'&&!Number.isFinite(x)))throw Error('This calculation is undefined for these values.');
 return name==='percentage change'?result+'%':result;
}
export const localTools=Object.entries({...operations,...math}).map(([key,fn])=>{
 const [name,...aliases]=key.split('|');
 return {name,aliases,numeric:!!math[key],run:s=>{
   const value=math[key]?numeric(s,name,fn):fn(s);
   return String(Array.isArray(value)?list(value):value??'')||'No matching content.';
 }};
});
export function matchLocal(q){
 let m=q.match(/^([^\n:]{1,180})(?::|\n)\s*([\s\S]*)$/);
 if(!m){
   const clean=q.trim().replace(/^(?:(?:please|calculate|find|get|give me|convert|mujhe|the|can you)\s+)+/i,'');
   const before=clean.match(/^([\d.,+\-;\s]+)\s+(?:ki|ka|ke)\s+(.+?)(?:\s+(?:nikalo|batao|karo|kro))?[?]?$/i);
   const after=clean.match(/^(.+?)\s+(?:(?:of|for|is|on)\s+)?([+\-.\d][\d.,+\-;\s]*)[?]?$/i);
   const quoted=clean.match(/^(.+?)\s+(?:of |for )?["“](.+)["”]$/i);
   if(before)m=[q,before[2],before[1]];
   else if(after)m=after;
   else if(quoted)m=quoted;
   else if(localTools.some(t=>t.name===clean.toLowerCase()))m=[q,clean,''];
   else return;
 }
 const request=m[1].toLowerCase().replace(/^(?:please |can you |calculate |find |get |give me |convert |mujhe |is ka |the )+/,'').replace(/ (?:of|for|karo|kro|nikalo|batao|this text|this list)$/,'');
 const chain=request.split(/\s+(?:and then|then|phir|phr|→)\s+/).map(x=>localTools.find(t=>[t.name,...t.aliases].includes(x)));
 if(chain.every(Boolean)&&!(!m[2]&&['range','mode','product','initials','median','variance','average'].includes(request)&&!q.includes(':')))return {chain,data:m[2]};
}
