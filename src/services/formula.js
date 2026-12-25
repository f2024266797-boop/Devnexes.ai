const intent=/\b(?:differentiat(?:e|ion|ing)|derivatives?|derivativ|derivitive|differenciate)\b/i;
const operator=/\b(?:dy?\s*\/\s*d|with respect to\s+|w\.?r\.?t\.?\s*)([a-z])\b/i;
const roman=/\b(?:ka|ki|kya|kro|karo|btao|batao|nikal\w*|samjha\w*|iska|iski|mujhe|mujhy|mujy|hai|ha|krdo)\b/i;
const funcs=new Set('sin cos tan asin acos atan exp sqrt log sinh cosh tanh'.split(' '));
const block=tex=>'$$\n'+tex+'\n$$';
function normalize(q){
 let s=q.replace(/\\(?:left|right|bigg?|Bigg?)[lr]?/g,'').replace(/\\(?:cdot|times)|[×·]/g,'*')
  .replace(/\\(?:,|;|!| )/g,' ').replace(/[−–]/g,'-').replace(/÷/g,'/')
  .replace(/\\(?:d|t)?frac\s*\{d\}\s*\{d([a-z])\}/gi,'d/d$1 ')
  .replace(/\(\s*d\s*\)\s*\/\s*\(\s*d([a-z])\s*\)/gi,'d/d$1 ')
  .replace(/\\(?:\[|\]|\(|\))|[$\x60]/g,'')
  .replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+/gu,p=>'^'+[...p].map(c=>c==='⁻'?'-':'⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).join(''));
 for(let i=0;i<4;i++)s=s.replace(/\\(?:d|t)?frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g,'(($1)/($2))');
 return s.replace(/\\(sin|cos|tan|ln|log|exp|sqrt|pi)\b/g,'$1').replace(/√/g,'sqrt ').replace(/π/g,'pi')
  .replace(/[[{]/g,'(').replace(/[\]}]/g,')').replace(/\bln\b/g,'log')
  .replace(/\b([a-z])\s+(?:square|squared)\b/gi,'$1^2').replace(/\b([a-z])\s+(?:cube|cubed)\b/gi,'$1^3')
  .replace(/\b(sin|cos|tan|log|exp|sqrt)\s+([a-z](?:\^\d+)?)\b/g,'$1($2)').replace(/\s+/g,' ').trim();
}
function request(s){
 const variable=s.match(operator)?.[1]||s.match(/\bf\s*\(([a-z])\)\s*=/)?.[1];
 const raw=s.replace(operator,' ').replace(intent,' ')
  .replace(/\b(?:first|calculate|compute|find|what|is|the|of|function|please|solve|show|me|this|it|for|and|explain|with|by|steps?|stepwise|answer|only|just|formula|formulas|rules?|chain|power|using|use|ka|ki|ko|kya|karo|kro|kr|krdo|kar|kardo|do|nikal\w*|btao|batao|samjha\w*|bta|mujhe|mujhy|mujy|hai|ha|iska|iski|iss|ye|ya|zara|bhi|bi|sirf|jawab|roman|urdu|mein|ma)\b/gi,' ')
  .replace(/^\s*(?:f\s*\([a-z]\)|[yf])\s*=\s*/i,'').replace(/^\s*[:=]\s*|[\s?.!,]+$/g,'').trim();
 return {raw,variable};
}
const rules={
 Power:"\\frac{d}{dx}x^n=nx^{n-1}",
 Chain:"\\frac{d}{dx}f(g(x))=f'(g(x))\\,g'(x)",
 Product:"(uv)'=u'v+uv'",
 Quotient:"\\left(\\frac{u}{v}\\right)'=\\frac{u'v-uv'}{v^2},\\quad v\\neq 0"
};
function guide(q,ur){
 const names=Object.keys(rules);
 const wanted=names.filter(k=>q.toLowerCase().includes(k.toLowerCase()));
 return '### '+(ur?'Differentiation ke rules':'Differentiation rules')+'\n\n'+(wanted.length?wanted:names).map(k=>'**'+k+' rule**\n\n'+block(rules[k])).join('\n\n')+
 (!wanted.length?'\n\n**'+(ur?'Misal':'Example')+'**\n\n'+block('\\frac{d}{dx}\\sin(x^2)=2x\\cos(x^2)'):'');
}
function valid(node,v){
 let count=0,ok=true;
 node.traverse((n,path,parent)=>{
   if(++count>45)ok=false;
   if(n.isOperatorNode)ok&&=['+','-','*','/','^'].includes(n.op);
   else if(n.isConstantNode)ok&&=Number.isFinite(n.value)&&Math.abs(n.value)<=1000000;
   else if(n.isFunctionNode)ok&&=funcs.has(n.name)&&n.args.length===1;
   else if(n.isSymbolNode)ok&&=parent?.fn===n||[v,'pi','e'].includes(n.name);
   else if(!n.isParenthesisNode)ok=false;
 });
 return ok;
}
export async function derivativeReply(q,history=[]){
 if(!q||q.length>350||/\[UNTRUSTED|https?:|\x60{3}|\b(?:code|python|file|quiz|test|graph|integrate|integral|second|third|partial|implicit|proof|prove|finance|stocks?|options?|trading)\b/i.test(q))return null;
 const s=normalize(q);
 const prev=history.at(-2);
 const prior=prev?.role==='user'?(prev.displayContent||prev.content||''):'';
 const follow=intent.test(prior)&&/which function|kis function|share the exact function|specific expression|expression.*differentiat/i.test(history.at(-1)?.content||'');
 if(!intent.test(s)&&!/\bdy?\s*\/\s*d[a-z]\b/i.test(s)&&!follow)return null;
 const ur=roman.test(q)||(follow&&roman.test(prior));
 let {raw,variable:v}=request(s);
 if(/^(?:product|quotient)?$/i.test(raw)&&/\b(?:formulas?|rules?|chain|product|power|quotient)\b/i.test(s))return {content:guide(s,ur)};
 if(!raw&&prior&&prior.length<130&&!intent.test(prior)&&/[a-z][²³^]|(?:sin|cos|sqrt|tan|log)\s*\(|f\([a-z]\)\s*=/i.test(prior)){
   const old=request(normalize(prior));
   raw=old.raw;v=v||old.variable;
 }
 if(!raw){
   if(/\b(?:what is|kya hai|kya ha|samjhao|explain)\b/i.test(q))return null;
   return {question:ur?'Kis function ka derivative chahiye? Misal ke taur par sin(x²).':'Which function should I differentiate? For example, sin(x²).'};
 }
 if(!/^[a-z0-9+*/^().\s-]+$/i.test(raw)||raw.length>120||/[\d.]{8}|[0-9]e[+-]?\d|\/\s*0\b/i.test(raw)||raw.split('^').length>6)return null;
 const names=raw.match(/[a-z]+/gi)||[];
 if(names.some(n=>n.length>1&&!funcs.has(n)&&n!=='pi'))return null;
 v=v||names.find(n=>n.length===1&&n!=='e')||'x';
 if(!/^[a-z]$/.test(v)||v==='e')return null;
 try{
   const {parse,derivative}=await import('mathjs');
   const expr=parse(raw);
   if(!valid(expr,v)||expr.filter(n=>n.isOperatorNode&&n.op==='^').some(n=>n.args[1].filter(inner=>inner.isOperatorNode&&inner.op==='^').length))return null;
   const result=derivative(expr,v);
   if(!valid(result,v))return null;
   const tex=n=>n.toTex({parenthesis:'auto',implicit:'hide'});
   const op='\\frac{d}{d'+v+'}';
   if(/\b(?:only|sirf|just)\b/i.test(q))return {content:block(tex(result))};
   const parts=['### Derivative',block(op+'\\left['+tex(expr)+'\\right]='+tex(result))];
   let u=expr;
   while(u.isParenthesisNode)u=u.content;
   if(u.isFunctionNode&&!u.args[0].isSymbolNode&&!u.args[0].isConstantNode){
     const inner=u.args[0],du=derivative(inner,v);
     const a=v==='u'?'v':'u';
     const outer=parse(u.name+'('+a+')');
     parts.push('**Chain rule**',ur?'Andar aur bahar ke functions ke derivatives ko multiply karein.':'Multiply the outer derivative by the derivative of the inner function.',
       block(a+'='+tex(inner)+',\\quad '+op+a+'='+tex(du)),block('\\frac{d}{d'+a+'}'+tex(outer)+'='+tex(derivative(outer,a))));
   }else if(u.op==='^'&&u.args[0].name===v&&u.args[1].isConstantNode){
     parts.push('**Power rule**',block(op+v+'^n=n'+v+'^{n-1}'));
   }else if(/\b(?:steps?|explain|samjhao)\b/i.test(q))return null;
   return {content:parts.join('\n\n')};
 }catch{return null}
}
