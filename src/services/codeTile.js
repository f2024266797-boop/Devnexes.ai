const languages={js:'JavaScript',javascript:'JavaScript',ts:'TypeScript',typescript:'TypeScript',python:'Python',py:'Python',html:'HTML',css:'CSS',jsx:'JSX',tsx:'TSX',sql:'SQL',cpp:'C++',json:'JSON',java:'Java',markdown:'Markdown'};
export function codeTiles(steps=[]){
 return steps.filter(s=>['code','artifact'].includes(s.type)&&typeof s.code==='string'&&s.code.trim());
}
export function readyNotice(value){
 return /^(?:Your file is ready in the code panel|The code is ready in the Code Canvas)\.?$/i.test(String(value||'').trim());
}
export function codeDetails(step){
 const language=String(step.language||'').trim();
 const title=String(step.title||'').trim()||'Untitled file';
 const lines=step.code.trimEnd().split(/\r?\n/).length;
 const meta=[languages[language.toLowerCase()]||language,lines+' '+(lines===1?'line':'lines'),step.revision?'v'+step.revision:'',step.incomplete?'Incomplete':''].filter(Boolean).join(' · ');
 return {title,meta};
}
