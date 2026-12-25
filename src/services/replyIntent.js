
// Separate a topic from the action requested about it.
export function studying(q){
 return /\b(?:learn\w*|seekh\w*|sikh\w*|parh\w*|training|tutorial|practice)\b/i.test(q)&&!/\b(?:xlsx|docx|file|spreadsheet|workbook|download|export|template|sheet|attachment)\b/i.test(q);
}
export function directIntent(q){
 if(/\b(?:search|latest|today|aaj|live|code|script|forecast|temperature|price|qeemat|news|rate|source|verify|compare|farq|translate|tarjuma|report|diagram|flowchart|quiz|flashcards?|upload|attached|send|bhej\w*|file|api|weather forecast|research)\b|https?:/i.test(q))return '';
 if(/\b(?:message|paigham|pegham|msg|sms|maafi|apology|invitation)\b/i.test(q)&&/\b(?:likh\w*|draft|write|maang\w*|mang\w*|kaise|kesy)\b/i.test(q))return 'writing';
 if(q.length>230)return '';
 if(/\b(?:bas|sirf)\b.*\bnaam\b/i.test(q))return 'names';
 if(/\b(?:what does .+ look like|dekhne (?:mein|mai|ma) kais[aiy]|dikht[ai] kais[aiy])\b/i.test(q))return 'appearance';
 if(!/\d|\b(?:mausam|barish|kitn\w*|kal|abhi|time|waqt|ban\w*|bna\w*|image|photo|calculate|karo|vaghera)\b/i.test(q)&&/\b(?:kyun|kyu|kiun|kion|kis shehar|kya hai|kya hot[ai]|kya haal|kaise ho|kesi ho)\b/i.test(q))return 'question';
 return '';
}
export function tidyReply(text,q){
 let result=text.trim();
 if(!result.includes(String.fromCharCode(96))&&!result.includes('~~~'))result=result.replace(/\b([a-z]{3,}) +\(\1\)/gi,'$1');
 if(/\b(?:bas|sirf)\b.*\bnaam\b/i.test(q))result=result.replace(/^(?:ass?alam[^\n!]*!?|salaam|sure|bilkul|zaroor)[.!،,\s]*(?:\n|$)/i,'').trim();
 if(!result.includes('~~~')&&!result.includes(String.fromCharCode(96).repeat(3))){
   const sections=result.split(/\n{2,}/);
   result=sections.filter((p,i)=>!i||p.trim()!==sections[i-1].trim()).join('\n\n');
 }
 if(directIntent(q)==='names')result=result.replace(/[ \t]*\n(?=\S)/g,'  \n');
 return result;
}

export function replyProblem(text,q){
 if(/(?:^|\s)([\p{L}\p{M}]{2,}(?:[ \t]+[\p{L}\p{M}]{2,}){0,4})(?:[\s,]+\1){2,}(?=\s|[.,!?]|$)/iu.test(text))return 'loop';
 if(directIntent(q)==='writing'&&/\bkal\b/i.test(q)&&!/\baaj\b/i.test(q)&&/\baaj\b/i.test(text))return 'date';
 return '';
}

export function drinkCups(question){
 const order=question.match(/\b(ek|do|teen|char|chaar|one|two|three|four|\d+) cups?\b/i);
 if(!order||!/\b(chai|tea|coffee|qahwa)\b/i.test(question))return false;
 const count=Number(order[1])||({ek:1,one:1,do:2,two:2,teen:3,three:3,char:4,chaar:4,four:4})[order[1].toLowerCase()];
 return count;
}
export function excessLiquid(question,rows){
 const count=drinkCups(question);
 if(!count)return false;
 let total=0;
 for(const row of rows){
  for(const match of String(row?.[2]||'').matchAll(/(?:^|[,\s])(\d+(?:\.\d+)?) cups? (?:of )?(?:water|milk|pani|paani|doodh|dudh)\b/gi))total+=Number(match[1]);
 }
 return total>count*1.25;
}
