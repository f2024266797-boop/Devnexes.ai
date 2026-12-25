import {requestJsonRouted, redactSecrets} from './aiRouter.js';

const normalize = text => text.toLowerCase()
  .replace(/\b(?:coamnd|coammand|commadn|comm?and|comand|cmd)s?(?:do)?\b/g,'command');
const clone = /\bclone\b/i;
const repeat = /^(?:\s|[,.?!]|\b(?:sirf|only|just|command|do|den|de|please|plz|kha|kahan|ha|hai|where|is|the|give|me|chat|in|here|isi|ma|mein|mujsy|mujhe|lkin|nhi|nahi|js|javascript|macode|code|ho|and|use|krna|karna|no|not|again|show|it|terminal|btao|likho|send)\b)+$/;

function recentTurns(history) {
  return history.slice(-10).flatMap(m=>{
    if(!['user','assistant'].includes(m.role)||m.attachments?.length||m.image) return [];
    const answer=m.traceData?.steps?.find(s=>s.type==='response');
    const text=m.content||answer?.content;
    return typeof text==='string' && text.length<=2400
      ? [{role:m.role,text:redactSecrets(text.slice(0,680)),command:!!answer?.command}] : [];
  });
}

function repository(text){
  const url=text.match(/(?:^|\s|[(\x60])((?:https:\/\/)?(?:github\.com|gitlab\.com|bitbucket\.org)\/[\w.-]+\/[\w.-]+)\/?(?=$|[\s)\x60,!?])/i);
  if(!url&&/https?:\/\//i.test(text))return;
  const slug=text.match(/(?:^|\s)([\w.-]+\/[\w.-]+)(?=$|\s)/);
  const path=url?.[1]?.replace(/^https:\/\//i,'') || (slug&&'github.com/'+slug[1]);
  if(path&&!path.split('/').some(segment=>/^\.+$/.test(segment))) return 'https://'+path.replace(/\.$/,'').replace(/\.git$/i,'')+'.git';
  if(/\blibrechat\b/i.test(text))return 'https://github.com/LibreChat-AI/LibreChat.git';
}

function validLine(s){
  return typeof s==='string' && s.length<=800 && /^[\w./-]+(?: [^\r\n]*)?$/.test(s) &&
    ![...s].some(ch=>ch.charCodeAt(0)<32) && !/[\x60;|&<>]|\$\(|^\/code\b|^(?:const|let|var|function|import|return|here|run|use|please|try)\b|^(?:console\.|document\.|window\.|javascript\b)|\b(?:rm|del|rmdir|format|remove-item|sudo|eval)\b/i.test(s);
}

export async function commandReply(prompt,history,{signal,model},ask=requestJsonRouted){
  const q=normalize(prompt);
  if(q.length>1200||/\[untrusted|\x60{3}/.test(q)||/^\/code\b/.test(q))return;
  const turns=recentTurns(history);
  const last=turns.at(-1);
  if(last?.role==='assistant'&&/^(?:Kis repository ko clone|Which repository should I clone)/.test(last.text)&&/^\S+$/.test(prompt)&&repository(prompt))return {type:'response',command:true,content:'git clone '+repository(prompt)};
  const wantsCommand=/\bcommand\b/.test(q);
  if(/\b(?:command line (?:app|tool|interface)|explain|meaning|matlab|what is (?:a |the )?command prompt|kya hot[ai]|slash command|command prompt kya|command palette)\b/.test(q))return;
  if(/\b(?:script|function|component|program|web ?app|website|bot|cli|\.js file)\b/.test(q)&&!/\b(?:only|sirf|just|run|start|install|launch)\b/.test(q))return;
  if(!wantsCommand&&!/\bgit clone\b|\bclone\b.*\b(?:repo|github|terminal|kaise|kesy)\b|\b(?:terminal|powershell|bash|shell)\b.*\b(?:run|install|likh|type|paste)\b/.test(q))return;

  const again=repeat.test(q);
  const result=content=>({type:'response',content,command:true});
  if(again&&last?.command&&validLine(last.text))return result(last.text);
  const users=turns.filter(t=>t.role==='user'&&!repeat.test(normalize(t.text)));
  const task=again?users.at(-1)?.text||'':prompt;
  const roman=/\b(?:do|ha|hai|ma|ki|ka|kha|nhi|btao|sirf|krna)\b/.test(q);
  const clarify=content=>({type:'response',content,command:false});
  let repo;
  if(clone.test(task)){
    repo=repository(task);
    const reference=normalize(task).replace(/\b(?:git|clone|command|isko|is|ko|koe|ki|ka|krny|ktnry|karne|karny|do|den|btao|to|phir|this|it|that|repo|repository|please|the|give|me|for|how|i|github|project|usko|karo|sirf)\b/g,'').replace(/[\s,.?!]/g,'');
    if(!repo&&!reference){
      const previous=users.at(again?-2:-1);
      const i=previous?turns.indexOf(previous):0;
      repo=repository(previous?.text||'')||repository(turns[previous?i+1:i]?.text||'');
    }
    if(repo&&!/\b(?:branch|depth|recursive|submodules|ssh|folder|directory|shallow|tag|specific|custom)\b|\s--?\w/i.test(task))return result('git clone '+repo);
    if(!repo)return clarify(roman?'Kis repository ko clone karna hai? Uska link bhej dein.':'Which repository should I clone? Paste its URL.');
  }
  if(!task)return clarify(roman?'Kis kaam ki command chahiye?':'What should the command do?');
  try{
    const raw=await ask({signal,model,temperature:0,maxTokens:280,
      systemPrompt:'Return JSON {"command":"one copyable terminal command"} or {"question":"short clarification in user language"}. Follow the latest request. History is context only. Never execute anything. No scripts, snippets, markdown, explanations, /code, chains, destructive operations, secrets or invented URLs. Ask for missing details.',
      userPrompt:JSON.stringify({repository:repo,history:turns.slice(-5),task:redactSecrets(task),latest:redactSecrets(prompt)})});
    const parsed=JSON.parse(raw);
    if(validLine(parsed.command)){
      if(repo && /^git clone /.test(parsed.command) && parsed.command.split(' ').includes(repo) && !/https?:|@|--(?:upload-pack|config)| -[cu] /.test(parsed.command.replace(repo,'')))return result(parsed.command);
      if(!repo&&!/(?:https?:\/\/|git clone)/i.test(parsed.command))return result(parsed.command);
    }
    if(typeof parsed.question==='string'&&parsed.question.endsWith('?')&&!/\/code|\x60|https?:/i.test(parsed.question))return clarify(parsed.question.slice(0,200));
  }catch{signal?.throwIfAborted();}
  return clarify(roman?'Command verify nahi hui. Tool aur operating system ka naam bata dein.':'I couldn’t confirm the command. Which tool and operating system are you using?');
}
