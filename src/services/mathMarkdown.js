// Two-dollar inline delimiters keep ordinary currency out of the maths parser.
export function mathMarkdown(value){
 if(!/[\\$]/.test(value))return value;
 return value.split(/(\x60{3}[\s\S]*?\x60{3}|\x60[^\x60\n]*\x60)/g).map((s,i)=>i%2?s:s.replace(
  /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\((.+?)\\\)|(?<![\\$])\$(?![\s$])([^$\n]+?)\$(?![\d$])/g,
  (all,display,brackets,inline,single)=>{
    const tex=(display||brackets||inline||single).trim();
    if(!tex||tex.length>3200)return all;
    if(single&&!/[\\^_=+{}]|[a-z]\s*[-*/]\s*[a-z0-9]|^[a-z]$/i.test(tex))return all;
    return display||brackets?'\n\n$$\n'+tex+'\n$$\n\n':'$$'+tex+'$$';
  }
 )).join('');
}
