import {NODE_DEFINITIONS} from './nodeRegistry.js';
import {NODE_EXECUTORS} from './nodeExecutors.js';
import {hasGroqApiKey} from './providers/groqProvider.js';
import {hasGeminiApiKey} from './providers/geminiProvider.js';


const external = new Set(['search','research','weather','rates','urlread','lookup','speedtest','imagegen','favicon']);
const local = new Set(['csv','calc','sandbox','devtool']);
export function availability(type, state) {
  if (!Object.hasOwn(NODE_EXECUTORS,type) || !Object.hasOwn(NODE_DEFINITIONS,type)) return 'No tool is connected for this operation.';
  if(type==='vision'&&!state.image) return 'Attach an image for visual analysis.';
  if(type==='sandbox'&&typeof Worker==='undefined')return 'This browser cannot run the JavaScript sandbox.';
  if(!state.online && !local.has(type))return 'This operation needs an internet connection.';
  if(type==='code')return state.gemini?'':'Connect Gemini in API Keys to create or edit code.';
  if(!state.groq && !local.has(type) && (!external.has(type)||type==='research'))return 'Connect Groq in API Keys for this task.';
  return '';
}
export function capabilities(image) {
  const state={groq:hasGroqApiKey(),gemini:hasGeminiApiKey(),online:globalThis.navigator?.onLine!==false,image:Boolean(image)};
  const tools=Object.keys(NODE_DEFINITIONS).filter(t=>!availability(t,state));
  return {...state,tools};
}
export const roman = q=>/\b(?:aap|ap|kya|kia|kaise|kesy|mujhe|mujhy|meri|mera|sakte|skty|sakta|karo|kro|btao|batao|banao|roman urdu|hai|hain|salam|alaikum|bhej)\b/i.test(q);
const limits=[
  [/\b(?:mail|e-?mail|gmail|inbox|whatsapp|sms|message|dm|linkedin|instagram|tweet)\b/i, 'send or read private messages','private messages bhej ya parh','a draft','draft'],
  [/\b(?:my calendar|meeting invite|calendar|remind me|reminder|alarm|schedule a meeting)\b/i,'set reminders or change your calendar','reminder set ya calendar update','an agenda or reminder text','agenda ya reminder ka text'],
  [/\b(?:book|reserve|purchase|checkout|pay|transfer money|order|buy|booking|ticket|payment|bank account)\b/i,'book, purchase or transfer money','booking ya payment','a comparison of options','options ka muqabla'],
  [/\b(?:laptop|computer|my pc|desktop|drive|folder|local files?|hard disk|camera|webcam|screen|microphone|wifi|wi-fi|phone|mobile|file system|terminal|powershell|my browser|my files|installed apps|[a-z]:\\)/i,'control this device or access its private files','device control ya private files access','instructions or analysis of an upload','guide ya upload ka tajziya'],
  [/\b(?:deploy|publish|upload to|log ?in to|github push|push to github|my account|delete account)\b/i,'change external accounts or deploy directly','account change ya deploy','the steps','steps'],
  [/\b(?:call|phone call|dial)\b/i,'place calls','call','a call script','call ka draft'],
  [/\b(?:video|audio|music|mp3|mp4|voiceover|animation)\b/i,'render audio or video files','audio ya video render','a script or storyboard','script ya storyboard'],
  [/\b(?:python|java|c\+\+|powershell|bash|sql|shell)\b/i,'execute that runtime','yeh program run','code or a walkthrough','code ya guide']
];
export function preflight(q,state){
  const ur=roman(q);
  const asks=/\b(?:can you|are you able|do you (?:have|support)|can u|sakt[aeiy]|sakte|skty|skta|skte|skti|sakti)\b/i.test(q);
  if(asks&&/\bocr\b/i.test(q))return ur?'Haan, main tasveer aur scanned PDF se English aur Urdu text nikaal sakta hoon.':'Yes. I can extract English and Urdu text from images and scanned PDFs.';
  const guide=/\b(?:how (?:to|can i|do i)|guide|steps|draft|template|kaise|kesy|explain|sample|write (?:an? )?(?:email|script|program)|code (?:for|likho)|teach me|without sending)\b/i.test(q);
  const perform=/\b(?:check|parho|read|format|access|connect to|connect with)\b|\b(?:send|email (?:my|him|her|this|me)|read|access|open|install|uninstall|shut ?down|restart|delete|remove|download|book|reserve|buy|pay|order|deploy|publish|transfer|remind|schedule|set|play|dial|call|turn (?:on|off)|log ?in|run|execute|bhej|bhejo|kholo|chalao|lagao|karo|kro|krdo|kar do|dekh|dekho|create|make|generate|banao|record|upload|push|post)\b/i.test(q);
  if(!guide && (asks||perform)){
    for(const [pattern,en,ru,alt,other] of limits){
      if(!pattern.test(q))continue;
      if(en.startsWith('change')&&!/\b(?:deploy|publish|upload to|log ?in|delete|push|account settings)\b/i.test(q))continue;
      if(en.startsWith('render')&&!/\b(create|make|generate|record|render|banao|bana do|banana|play|bnao)\b/i.test(q))continue;
      if(en.startsWith('place')&&/\b(?:api|function|code|method|javascript)\b/i.test(q))continue;
      if(en.startsWith('set')&&/\b(?:content|editorial|study|meal|marketing|training) calendar\b/i.test(q))continue;
      if(en.startsWith('execute')&&!/\b(run|execute|chalao)\b/i.test(q))continue;
      if(en.startsWith('send')&&!/\b(send|read|access|open|check|post|email (my|him|her|me|this)|bhej|bhejo|parho|inbox|kholo)\b/i.test(q))continue;
      if(en.startsWith('book')&&!/\b(book (?:a |my |the |me )?(flight|ticket|hotel|ride|appointment)|reserve|purchase|pay|buy|transfer money|order (?:me|a|food)|ticket book|booking karo)\b/i.test(q))continue;
      if(en.startsWith('control')&&!/\b(open|access|read|control|delete|remove|install|restart|shut ?down|turn|scan|check|kholo|dekh|dekho|chalao|format)\b/i.test(q))continue;
      if(/\b(?:write|build|develop|code|implement|design)\b/i.test(q)&&/\b(?:app|script|program|code|website|function|component|page)\b/i.test(q))continue;
      return ur?(en.startsWith('send')?'Main yahan se email ya message nahi bhej sakta aur na hi aapka inbox parh sakta hoon. ':'Main yahan '+ru+' nahi kar sakta. ')+(state.groq?'Main '+other+' tayyar kar sakta hoon.':''):"I can’t "+en+" here."+(state.groq?' I can help with '+alt+'.':'');
    }
  }
  if(!state.image && /\b(?:this|attached|uploaded|is|iss|yeh)\s+(?:screenshot|image|picture|photo|tasveer)\b/i.test(q)&&!/\b(generate|make|create|draw|banao)\b/i.test(q))return ur?'Pehle tasveer attach karein.':'Please attach the image first.';
  if(!asks&&!/\b(?:what can you do|capabilities|available tools|available formats|kya kya kar|kya kar sakte)\b/i.test(q))return '';
  if(q.length>175 || /\b(?:please|now|abhi|right now|bana do)\b/i.test(q))return '';
  if(/\b(?:please|for me|for my|for a|mere liye|meray liye|about|on the topic|likh do|bana ke|this text)\b/i.test(q))return '';
  const check=[
    [/\b(?:run|execute) (?:short )?javascript\b/i,'sandbox','run short JavaScript in a browser sandbox','browser sandbox mein chhoti JavaScript chala'],
    [/\b(?:generate|make|create|draw) (?:an? )?(?:images?|pictures?|logos?)\b/i,'imagegen','prepare an external image generation link','image ke liye external link bana'],
    [/\b(?:image|images|screenshots?|photos?|ocr|vision)\b/i,'vision','analyze a picture you attach here','upload ki hui tasveer dekh'],
    [/\b(?:test my internet|speed test|internet speed)\b/i,'speedtest','test this browser’s connection','browser ki speed check kar'],
    [/\b(?:read links?|web pages?|urls?)\b/i,'urlread','try to read public links','public link parhne ki koshish kar'],
    [/\b(?:summari[sz]e|summary|khulasa)\b/i,'summarize','summarize text you provide','diye hue text ka khulasa kar'],
    [/\b(?:currency|exchange rates?|crypto)\b/i,'rates','check public exchange rates','exchange rates check kar'],
    [/\b(code|coding|python|website|app|programming|javascript|html)\b/i,'code','write and edit code in the side panel','side panel mein code likh aur edit kar'],
    [/\b(web search|search|internet|browse)\b/i,'search','search public web pages','web search kar'],
    [/\b(pdf|documents?|docx|csv)\b/i,'summarize','read files you attach here','upload ki hui files parh'],
    [/\b(calculator|calculate|math)\b/i,'calc','calculate expressions','hisaab kar'],
    [/\b(weather|mausam)\b/i,'weather','look up a forecast with a city name','shehar ka mausam check kar'],
    [/\b(translate|translation|tarjuma)\b/i,'translate','translate text','tarjuma kar']
  ].find(([re])=>re.test(q));
  if(check && !/\b(?:what|kya) (?:else |aur )?(?:can you do|kya kar)\b/i.test(q)){
    const issue=availability(check[1],check[1]==='vision'?{...state,image:true}:state);
    return issue || (ur?'Haan, main '+check[3]+' sakta hoon.':'Yes. I can '+check[2]+'.');
  }
  if(!/\b(what (?:else )?can you do|capabilities|available (?:tools|formats)|kya (?:kya )?kar (?:sk|sak)|kya kya kar)\w*/i.test(q))return '';
  const list=[];
  if(state.online&&state.groq)list.push(ur?'**Parhai aur research** — Mushkil topic samjhana, MCQs banana, sources ke saath research aur comparison karna.':'**Learning and research** — Explanations, quizzes, comparisons and sourced reports.');
  if(state.tools.includes('search'))list.push(ur?'**Web** — Public link parhna, tasveerein dhoondna aur mausam check karna.':'**Web** — Read public pages, find photos and check weather.');
  list.push(ur?'**Files** — ZIP aur folder dekhna, English aur Urdu scans se text nikalna aur tables ka hisaab karna.':'**Files** — Inspect folders and ZIPs, read English or Urdu scans and calculate totals.');
  if(state.tools.includes('code'))list.push(ur?'**Coding** — Website ya script banana aur usi file mein changes karna.':'**Coding** — Build a website or script and revise it in place.');
  const docs=[state.tools.includes('code')?'Word':'',state.online&&state.groq?'Excel':''].filter(Boolean);
  if(docs.length)list.push('**'+docs.join(' / ')+'** — '+(ur?'Download ke liye file tayyar karna.':'Create downloadable files.'));
  return list.map(s=>'- '+s).join('\n');
}
export function boundaries(state){
  return 'Do not advertise internal format counts, provider names, slash commands or implementation details. Never fabricate quotes, prices, specifications, ratings, links or file outputs. Connected operations: '+state.tools.map(t=>NODE_DEFINITIONS[t].shortLabel).join(', ')+', user-selected folders, ZIP packaging, table and text transformations. These are capabilities, not completed actions. No access to private devices, mail, transactions or external accounts. Commands and SQL are explanations only. No background tasks. Never claim successful execution without an actual result. An inventory, path, filename or prior unverified chat description is not evidence of what an image shows. Describe images only from current visual input or actual vision results, and report missing visual data explicitly. If asked for an unsupported action, explicitly say you cannot do it and offer a supported alternative. If one input is missing, ask for that only. State uncertainty; do not invent facts. Follow the requested language.';
}
