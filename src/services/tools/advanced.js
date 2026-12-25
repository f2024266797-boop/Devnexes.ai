// Pure data operations. The router can select an ID and supply values, never code.
const fail=message=>{throw Error(message)};
function number(x){
 if(x==null||String(x).trim()===''||!Number.isFinite(Number(x)))fail('Expected a number, received '+String(x).slice(0,32));
 return Number(x);
}
export function parseTable(s){
 const separator=s.split(/\r?\n/)[0].includes('\t')?'\t':',';
 let row=[],field='',quoted=false;
 const rows=[];
 for(let i=0;i<s.length;i++){
   const ch=s[i];
   if(ch==='"'){
     if(quoted&&s[i+1]==='"'){field+='"';i++}else quoted=!quoted;
   }else if(!quoted&&(ch===separator||ch==='\n')){
     row.push(field.trim());field='';
     if(ch==='\n'){if(row.some(Boolean))rows.push(row);row=[]}
   }else field+=ch;
 }
 if(quoted)fail('Unclosed quoted cell.');
 row.push(field.trim());if(row.some(Boolean))rows.push(row);
 const [headers,...values]=rows;
 if(!headers?.length||headers.some(x=>!x)||new Set(headers).size!==headers.length||values.some(r=>r.length!==headers.length))fail('Use unique headers and equal column counts.');
 return [headers,...values];
}
const unique=a=>[...new Set(a)];
const sum=a=>a.reduce((x,y)=>x+y,0);
const mean=a=>sum(a)/a.length;
const order=(a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true});
const sorted=a=>[...a].sort((x,y)=>x-y);
const mid=a=>{const b=sorted(a);return (b[Math.floor((b.length-1)/2)]+b[Math.floor(b.length/2)])/2};
const group=(rows,i)=>{
 const map=new Map();
 for(const r of rows){if(!map.has(r[i]))map.set(r[i],[]);map.get(r[i]).push(r)}
 return [...map];
};
const table={
 select_columns:({h,r,cols})=>[h,...r].map(row=>cols.map(i=>row[i])),
 drop_column:({h,r,x})=>[h,...r].map(row=>row.filter((_,i)=>i!==x)),
 rename_column:({h,r,x,v})=>[h.map((s,i)=>i===x?v:s),...r],
 remove_empty_rows:({h,r})=>[h,...r.filter(row=>row.some(Boolean))],
 remove_empty_columns:({h,r})=>[h,...r].map(row=>row.filter((_,i)=>r.some(a=>a[i]))),
 trim_cells:({h,r})=>[h,...r.map(row=>row.map(s=>s.trim().replace(/\s+/g,' ')))],
 fill_missing:({h,r,x,v})=>[h,...r.map(row=>row.map((s,i)=>i===x&&!s?v:s))],
 dedupe_rows:({h,r})=>[h,...unique(r.map(row=>JSON.stringify(row))).map(s=>JSON.parse(s))],
 dedupe_by_column:({h,g})=>[h,...g.map(([,a])=>a[0])],
 duplicate_keys:({h,g})=>[h,...g.filter(([,a])=>a.length>1).flatMap(([,a])=>a)],
 filter_equal:({h,r,x,v})=>[h,...r.filter(row=>row[x]===v)],
 filter_not_equal:({h,r,x,v})=>[h,...r.filter(row=>row[x]!==v)],
 filter_contains:({h,r,x,v})=>[h,...r.filter(row=>row[x].toLowerCase().includes(v.toLowerCase()))],
 filter_above:({h,r,x,v})=>[h,...r.filter(row=>number(row[x])>number(v))],
 filter_below:({h,r,x,v})=>[h,...r.filter(row=>number(row[x])<number(v))],
 filter_missing:({h,r,x})=>[h,...r.filter(row=>!row[x])],
 sort_column:({h,r,x})=>[h,...r.sort((a,b)=>order(a[x],b[x]))],
 sort_column_desc:({h,r,x})=>[h,...r.sort((a,b)=>order(b[x],a[x]))],
 top_rows:({h,r,x,n})=>[h,...r.sort((a,b)=>number(b[x])-number(a[x])).slice(0,n)],
 bottom_rows:({h,r,x,n})=>[h,...r.sort((a,b)=>number(a[x])-number(b[x])).slice(0,n)],
 transpose:({h,r})=>h.map((_,i)=>[h,...r].map(row=>row[i])),
 column_profile:({h,r})=>[['Field','Filled','Missing','Distinct','Numeric'],...h.map((s,i)=>{const a=r.map(row=>row[i]).filter(Boolean);return [s,a.length,r.length-a.length,unique(a).length,a.filter(v=>Number.isFinite(+v)).length]})],
 missing_report:({h,r})=>[['Field','Missing','Percent'],...h.map((s,i)=>{const m=r.filter(a=>!a[i]).length;return [s,m,r.length?100*m/r.length:0]})],
 group_count:({h,x,g})=>[[h[x],'Count'],...g.map(([k,a])=>[k,a.length])],
 pivot_sum:({h,x,y,z,g,r})=>{
   const keys=unique(r.map(row=>row[y]));
   if(keys.length*g.length>30000)fail('Pivot output is too large.');
   return [[h[x],...keys],...g.map(([k,a])=>{const m=new Map();for(const row of a)m.set(row[y],(m.get(row[y])||0)+number(row[z]));return [k,...keys.map(key=>m.get(key)||0)]})];
 },
 unpivot:({h,r,x})=>[[h[x],'Field','Value'],...r.flatMap(row=>h.flatMap((key,i)=>i===x?[]:[[row[x],key,row[i]]]))],
 split_column:({h,r,x,v})=>{
   if(!v)fail('Choose a separator.');
   const pieces=r.map(row=>row[x].split(v)),n=Math.max(...pieces.map(a=>a.length));
   if(n*r.length>40000)fail('The split produces too many columns.');
   return [[...h,...Array.from({length:n},(_,i)=>h[x]+' part '+(i+1))],...r.map((row,i)=>[...row,...Array.from({length:n},(_,j)=>pieces[i][j]??'')])];
 },
 table_to_json:({h,r})=>JSON.stringify(r.map(row=>Object.fromEntries(h.map((name,i)=>[name,row[i]]))),null,2),
 table_to_markdown:({h,r})=>[h,h.map(()=>'---'),...r].map(row=>'| '+row.map(s=>s.replaceAll('|','\\|')).join(' | ')+' |').join('\n'),
 table_to_tsv:({h,r})=>[h,...r].map(row=>row.join('\t')).join('\n'),
 table_to_csv:({h,r})=>[h,...r].map(row=>row.map(s=>'"'+s.replaceAll('"','""')+'"').join(',')).join('\n')
};
const aggregates={sum,mean,median:mid,min:a=>Math.min(...a),max:a=>Math.max(...a),distinct:a=>unique(a).length};
for(const [name,fn] of Object.entries(aggregates)){
 table['group_'+name]=({h,x,y,g})=>[[h[x],name+' '+h[y]],...g.map(([k,a])=>[k,fn(a.map(row=>name==='distinct'?row[y]:number(row[y])))])];
}
const derived={row_total:(a,b)=>a+b,row_difference:(a,b)=>a-b,row_product:(a,b)=>a*b,row_ratio:(a,b)=>a/b,margin_percent:(a,b)=>100*(a-b)/a,change_percent:(a,b)=>100*(b-a)/Math.abs(a),join_columns:(a,b)=>a+' '+b};
for(const [name,fn] of Object.entries(derived)){
 table[name]=({h,r,x,y})=>[[...h,name],...r.map(row=>[...row,name==='join_columns'?fn(row[x],row[y]):number(fn(number(row[x]),number(row[y])))])];
}
const jsonTools={
 json_to_table:s=>{const a=JSON.parse(s);if(!Array.isArray(a)||!a.length||a.some(x=>!x||Array.isArray(x)||typeof x!=='object'))fail('Expected a JSON record array.');const h=unique(a.flatMap(Object.keys));if(h.length*a.length>50000)fail('Too many cells.');return [h,...a.map(x=>h.map(k=>Object.hasOwn(x,k)?String(x[k]??''):''))]},
 json_lines_to_table:s=>jsonTools.json_to_table('['+s.trim().split(/\r?\n/).join(',')+']'),
 json_schema_summary:s=>{const a=JSON.parse(s);return Object.entries(a).map(([k,v])=>k+' · '+(v===null?'null':Array.isArray(v)?'array '+v.length:typeof v)).join('\n')},
 extract_json_path:(s,p)=>String(p.v).split('.').reduce((x,k)=>Object.hasOwn(x,k)?x[k]:fail('Missing field'),JSON.parse(s)),
 json_array_length:s=>{const a=JSON.parse(s);return Array.isArray(a)?a.length:fail('Expected an array.')},
 json_unique_records:s=>unique(JSON.parse(s).map(x=>JSON.stringify(x))).map(x=>JSON.parse(x))
};
const windowed=(a,n,fn)=>{if(n>a.length||n>500)fail('Choose a window within the data, up to 500.');return a.slice(n-1).map((_,i)=>fn(a.slice(i,i+n)))};
const stats={
 moving_average:(a,n)=>windowed(a,n,mean),rolling_median:(a,n)=>windowed(a,n,mid),
 rolling_sum:(a,n)=>windowed(a,n,sum),rolling_max:(a,n)=>windowed(a,n,b=>Math.max(...b)),
 rolling_min:(a,n)=>windowed(a,n,b=>Math.min(...b)),
 exponential_smoothing:(a,n)=>{let last=a[0];return a.map(x=>last+=(x-last)*2/(n+1))},
 running_max:a=>{let m=a[0];return a.map(x=>m=Math.max(m,x))},
 running_min:a=>{let m=a[0];return a.map(x=>m=Math.min(m,x))},
 cumulative_product:a=>{let m=1;return a.map(x=>m*=x)},
 relative_changes:a=>a.slice(1).map((x,i)=>100*(x-a[i])/Math.abs(a[i])),
 median_absolute_deviation:a=>{const m=mid(a);return mid(a.map(x=>Math.abs(x-m)))},
 mean_absolute_deviation:a=>{const m=mean(a);return mean(a.map(x=>Math.abs(x-m)))},
 coefficient_of_variation:a=>{const m=mean(a);return 100*Math.sqrt(mean(a.map(x=>(x-m)**2)))/Math.abs(m)},
 standard_error:a=>{const m=mean(a);return Math.sqrt(mean(a.map(x=>(x-m)**2))/(a.length-1))},
 skewness:a=>{const m=mean(a);return mean(a.map(x=>(x-m)**3))/mean(a.map(x=>(x-m)**2))**1.5},
 excess_kurtosis:a=>{const m=mean(a);return mean(a.map(x=>(x-m)**4))/mean(a.map(x=>(x-m)**2))**2-3},
 percentile:(a,n)=>{if(n>100)fail('Percentile cannot exceed 100');return sorted(a)[Math.ceil(a.length*n/100)-1]},
 histogram:(a,n)=>{if(n>100)fail('Use at most 100 bins');const lo=Math.min(...a),d=(Math.max(...a)-lo)/n||1,c=Array(n).fill(0);for(const v of a)c[Math.min(n-1,Math.floor((v-lo)/d))]++;return c.map((x,i)=>[lo+d*i,lo+d*(i+1),x])},
 share_percent:a=>{const s=sum(a);return a.map(x=>100*x/s)},
 dense_rank:a=>{const m=new Map(unique(sorted(a)).reverse().map((x,i)=>[x,i+1]));return a.map(x=>m.get(x))},
 positive_only:a=>a.filter(x=>x>0),negative_only:a=>a.filter(x=>x<0),
 remove_zeroes:a=>a.filter(Boolean),
 lag:(a,n)=>a.slice(0,-n),lead:(a,n)=>a.slice(n),
 peak_indices:a=>a.flatMap((x,i)=>x>a[i-1]&&x>a[i+1]?[i+1]:[]),
 trough_indices:a=>a.flatMap((x,i)=>x<a[i-1]&&x<a[i+1]?[i+1]:[]),
 largest_drop:a=>{let peak=a[0],drop=0;for(const x of a){peak=Math.max(peak,x);drop=Math.max(drop,peak-x)}return drop},
 trend_slope:a=>{const m=mean(a),center=(a.length-1)/2;return sum(a.map((x,i)=>(x-m)*(i-center)))/sum(a.map((_,i)=>(i-center)**2))},
 linear_forecast:(a,n)=>mean(a)+stats.trend_slope(a)*((a.length-1)/2+n)
};
const lines=s=>s.split(/\r?\n/);
const words=s=>s.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
const grams=(s,n)=>{const a=words(s);return group(a.slice(n-1).map((_,i)=>[a.slice(i,i+n).join(' ')]),0).map(([k,b])=>[k,b.length]).sort((a,b)=>b[1]-a[1])};
const text={
 bigram_counts:s=>grams(s,2),trigram_counts:s=>grams(s,3),
 lexical_diversity:s=>unique(words(s)).length/words(s).length,
 mean_word_length:s=>mean(words(s).map(x=>x.length)),
 word_length_distribution:s=>group(words(s).map(x=>[x.length]),0).map(([x,b])=>[x,b.length]),
 sentence_lengths:s=>s.split(/[.!?۔]+/).filter(x=>x.trim()).map(x=>words(x).length),
 split_sentences:s=>s.split(/(?<=[.!?۔])\s+/),
 lines_containing:(s,{v})=>lines(s).filter(x=>x.includes(v)),
 exclude_lines:(s,{v})=>lines(s).filter(x=>!x.includes(v)),
 prefix_lines:(s,{v})=>lines(s).map(x=>v+x),
 suffix_lines:(s,{v})=>lines(s).map(x=>x+v),
 first_lines:(s,{n})=>lines(s).slice(0,n),
 last_lines:(s,{n})=>lines(s).slice(-n),
 duplicate_lines:s=>group(lines(s).map(x=>[x]),0).filter(([,a])=>a.length>1).map(([k])=>k),
 adjacent_dedupe:s=>lines(s).filter((x,i,a)=>!i||x!==a[i-1]),
 case_insensitive_dedupe:s=>[...new Map(lines(s).reverse().map(x=>[x.toLowerCase(),x])).values()].reverse(),
 longest_lines:(s,{n})=>lines(s).sort((a,b)=>b.length-a.length).slice(0,n),
 extract_headings:s=>lines(s).filter(x=>/^#{1,6} /.test(x)),
 extract_open_tasks:s=>lines(s).filter(x=>/^\s*[-*] \[ \]/.test(x)),
 extract_done_tasks:s=>lines(s).filter(x=>/^\s*[-*] \[x\]/i.test(x)),
 markdown_link_inventory:s=>Array.from(s.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g),m=>[m[1],m[2]]),
 strip_markdown:s=>s.replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/^#+\s+|[*_~]/gm,''),
 extract_currencies:s=>s.match(/(?:PKR|USD|EUR|Rs\.?|[$€£])\s*\d[\d,.]*/gi)||[],
 extract_percentages:s=>s.match(/[+-]?\d+(?:\.\d+)?%/g)||[],
 extract_times:s=>s.match(/\b(?:[01]?\d|2[0-3]):[0-5]\d\b/g)||[],
 extract_colors:s=>s.match(/#(?:[\da-f]{6}|[\da-f]{3})\b/gi)||[],
 extract_domains_from_emails:s=>unique(Array.from(s.matchAll(/@([\w.-]+\.[a-z]+)/gi),m=>m[1].toLowerCase())),
 redact_numbers:s=>s.replace(/\d/g,'•'),
 mask_phone_numbers:s=>s.replace(/\+?\d[\d -]{6,}\d/g,m=>'••••'+m.slice(-3)),
 split_paragraphs:s=>s.split(/\r?\n\s*\r?\n/),
 remove_list_markers:s=>s.replace(/^\s*(?:[-*•]|\d+[.)])\s+/gm,''),
 wrap_lines:(s,{n})=>lines(s).flatMap(line=>line.match(new RegExp('.{1,'+Math.min(n,500)+'}','gu'))||['']),
 normalize_unicode:s=>s.normalize('NFKC'),
 tab_to_spaces:s=>s.replaceAll('\t','    '),
 reverse_columns:s=>lines(s).map(x=>x.split('\t').reverse().join('\t'))
};
export const groups={table,json:jsonTools,stats,text};
export const advanced=Object.entries(groups).flatMap(([category,set])=>Object.entries(set).map(([name,fn])=>({name,category,run(input,p={}){
 const s=String(input);
 if(!s.trim()||s.length>120000)fail('Provide up to 120000 characters of input.');
 const n=number(p.n??3),v=String(p.v??'');
 if(!Number.isSafeInteger(n)||n<1||n>10000||v.length>120)fail('Invalid option.');
 let out;
 if(category==='table'){
   const [h,...r]=parseTable(s);
   if(h.length>512||r.length>12000||p.cols?.length>512)fail("Table exceeds processing limits.");
   if(!r.length)fail('The table has no data rows.');
   const idx=(key,i)=>key==null?Math.min(i,h.length-1):h.findIndex(x=>x.toLowerCase()===String(key).toLowerCase());
   const x=idx(p.x,0),y=idx(p.y,1),z=idx(p.z,2),cols=(p.cols||h).map(k=>idx(k,0));
   if(Math.min(x,y,z,...cols)<0)fail('Column not found. Available columns: '+h.join(', '));
   out=fn({h,r,x,y,z,g:group(r,x),n,v,cols});
 }else if(category==='stats')out=fn(s.trim().split(/[\s,;]+/).map(number),n);
 else out=fn(s,{...p,n,v});
 const format=x=>typeof x==='number'?String(number(x)):typeof x==='string'?x:JSON.stringify(x);
 const result=Array.isArray(out)?out.map(x=>Array.isArray(x)?x.map(format).join('\t'):format(x)).join('\n'):format(out);
 if(result.length>150000)fail('Result too large. Narrow your selection.');
 return result||'No matching records.';
}})));
