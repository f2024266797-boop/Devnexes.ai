import {cache} from './bundleCache.js';
import {buildOffice} from '../office.js';
import {readDocumentFile} from './documentReader.js';
const max=12*1024*1024;
export function safePath(s){
 if(typeof s!=="string"||!s||s.length>260||/[:\\*?"<>|]/.test(s)||[...s].some(c=>c.charCodeAt(0)<32)||s.split('/').some(x=>!x||x==='.'||x==='..'||/[. ]$/.test(x)||/^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(x)))throw Error('Unsafe archive path.');
 return s;
}
const excluded=/(^|\/)(?:\.git|\.ssh|node_modules|\.env[^/]*|\.npmrc|\.aws|credentials[^/]*|secrets?[^/]*|id_rsa|[^/]*\.(?:pem|key|pfx|p12))(?:\/|$)/i;
function unpack(entry,limit){
 return new Promise((resolve,reject)=>{
  const stream=entry.internalStream('uint8array'),parts=[];
  let size=0;
  stream.on('data',chunk=>{
   size+=chunk.length;
   if(size>limit){stream.pause();reject(Error('Expanded ZIP exceeds 12 MB.'));return}
   parts.push(chunk);
  }).on('error',reject).on('end',()=>resolve(new Blob(parts))).resume();
 });
}
export async function readBundle(files){
 const zip=files.length===1&&!files[0].webkitRelativePath&&/\.zip$/i.test(files[0].name),entries=[];
 if(zip){
   if(files[0].size>max)throw Error('ZIP exceeds 12 MB.');
   const JSZip=(await import('jszip')).default;
   const source=await JSZip.loadAsync(await files[0].arrayBuffer());
   for(const item of Object.values(source.files)){
     if(item.dir)entries.push({path:safePath(item.name.replace(/\/$/,'')),dir:true});
     else entries.push({path:safePath(item.unsafeOriginalName||item.name),get:limit=>unpack(item,limit)});
   }
 }else for(const f of files)entries.push({path:safePath(f.webkitRelativePath||f.name),get:()=>f});
 if(entries.length>400)throw Error('Choose up to 400 files at a time.');
 const items=[];
 let skipped=0,used=0;
 for(const {path,get,dir} of entries){
   if(excluded.test(path)){skipped++;continue}
   if(dir){items.push({path,dir});continue}
   const blob=await get(max-used);
   used+=blob.size;
   if(used>max)throw Error('Selected files exceed 12 MB.');
   items.push({path,blob});
 }
 const first=files[0];
 if(!first)throw Error('No files selected.');
 return storeItems(items,zip?first.name:first.webkitRelativePath?.split('/')[0]||first.name,zip?'zip':'folder',skipped);
}

export const editable=path=>/\.(txt|md|csv|tsv|json|html?|css|jsx?|tsx?|mjs|cjs|py|xml|yaml|yml|log|java|rs|go|sql|c|cpp|svg|ini|toml|vue|scss|sh|php)$/i.test(path);
export function checkItems(items){
 if(items.length>400)throw Error('Choose up to 400 entries.');
 const paths=new Map(),parents=new Set();
 let total=0;
 for(const file of items){
   const name=safePath(file.path);
   if(excluded.test(name))throw Error('This path is excluded for privacy.');
   const key=name.normalize('NFC').toLowerCase();
   if(paths.has(key))throw Error('Duplicate path: '+name);
   if(!file.dir&&parents.has(key))throw Error('A folder already uses this name.');
   const parts=key.split('/');
   while(parts.length>1){
     parts.pop();
     const parent=parts.join('/');
     if(paths.get(parent)==='file')throw Error('A file cannot contain other files.');
     parents.add(parent);
   }
   paths.set(key,file.dir?'folder':'file');
   if(!file.dir)total+=file.blob.size;
 }
 if(total>max)throw Error('Selected files exceed 12 MB.');
 return total;
}
export function entriesFor(id){return lookup(id).map(f=>({...f}))}
export async function readText(file){
 if(!file||file.dir||!editable(file.path)||file.blob.size>1000000)throw Error('Only UTF-8 text files up to 1 MB can be edited.');
 let text;
 try{text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.blob.arrayBuffer())}
 catch{throw Error('This file is not UTF-8 text.')}
 if(text.includes('\0'))throw Error('Binary files can only be downloaded or renamed.');
 return text;
}
export async function changeItems(source,changes){
 let items=source.slice();
 for(const op of changes){
   const path=safePath(op.path);
   const index=items.findIndex(f=>f.path===path);
   if(op.action==='mkdir')items.push({path,dir:true});
   else if(op.action==='add'){
     if(typeof op.text!=='string'||!editable(path))throw Error('Choose a text file extension.');
     items.push({path,blob:new Blob([op.text])});
   }else if(op.action==='rename'){
     const next=safePath(op.to);
     if(next.startsWith(path+'/'))throw Error('A folder cannot go inside itself.');
     let changed=false;
     items=items.map(f=>{
       if(f.path!==path&&!f.path.startsWith(path+'/'))return f;
       changed=true;
       return {...f,path:next+f.path.slice(path.length)};
     });
     if(!changed)throw Error('Path not found.');
   }else if(op.action==='replace'||op.action==='write'){
     const current=await readText(items[index]);
     if(op.action==='replace'&&(!op.find||typeof op.find!=='string'||current.split(op.find).length!==2))throw Error('The text to replace must occur exactly once.');
     if(typeof op.text!=='string')throw Error('Missing replacement text.');
     let text=op.action==='write'?op.text:current.replace(op.find,()=>op.text);
     if(op.action==='write'&&current.includes('\r\n'))text=text.replace(/\r?\n/g,'\r\n');
     items[index]={path,blob:new Blob([text])};
   }else throw Error('Unknown edit.');
   checkItems(items);
 }
 return items;
}
export async function storeItems(items,name='Workspace.zip',kind='zip',skipped=0){
 checkItems(items);
 if(!items.length)throw Error('Add a file or folder first.');
 const parts=[];
 let available=17000;
 for(const {path,blob,dir} of items){
   if(dir){parts.push(path+'/');continue}
   let text='';
   if(available>0&&editable(path)){try{text=await readText({path,blob})}catch{/* Preserve non-text entries as bytes. */}}
   if(available>0&&/\.(docx|pdf|xlsx)$/i.test(path)&&blob.size<=1000000){
     try{text=(await readDocumentFile(new File([blob],path))).text}catch{text=''}
   }
   const preview=text.slice(0,Math.min(available,5000));
   available-=preview.length;
   parts.push(path+' ('+blob.size+' bytes, '+(!preview?'name only':preview.length<text.length?'excerpt':'text')+')'+(preview?'\n'+preview:''));
 }
 const id=crypto.randomUUID();
 cache.set(id,items.map(item=>({...item})));
 if(cache.size>8)cache.delete(cache.keys().next().value);
 const summary=items.filter(f=>!f.dir).length+' files · '+skipped+' excluded';
 const text='Bundle '+id+'\n'+summary+'\n'+parts.join('\n\n');
 return {id,name,kind,text,truncated:text.length>24000,summary,skipped};
}
function lookup(id){
 if(!cache.has(id))throw Error('Please select the folder or ZIP again.');
 return cache.get(id);
}
export function inventory(id){return lookup(id).map(({path,blob,dir})=>dir?path+'/':path+'\t'+blob.size).join('\n')}
export async function pack(spec){
 const JSZip=(await import('jszip')).default,zip=new JSZip(),names=new Set();
 let bytes=0;
 const add=(path,data)=>{
   safePath(path);
   if(excluded.test(path)||names.has(path.toLowerCase()))throw Error('Excluded or duplicate file path.');
   bytes+=typeof data==='string'?new Blob([data]).size:data.byteLength;
   if(bytes>max)throw Error('ZIP contents exceed 12 MB.');
   names.add(path.toLowerCase());zip.file(path,data);
 };
 const folders=[...(spec.folders||[])];
 if(spec.bundle)for(const {path,blob,dir} of lookup(spec.bundle)){
   if(dir)folders.push(path);
   else add(path,await blob.arrayBuffer());
 }
 if(spec.embedded?.length){
   for(const [i,f] of spec.embedded.entries())add((i+1)+'-'+f.spec.title.replace(/[^\p{L}\p{N} _-]/gu,'').slice(0,80)+'.'+f.ext,await buildOffice(f.ext,f.spec));
 }
 for(const f of spec.files||[]){
   if(typeof f.text!=='string')throw Error('Expected a text file.');
   add(f.path,f.text);
 }
 checkItems([...Array.from(names,path=>({path,blob:{size:0}})),...folders.map(path=>({path,dir:true}))]);
 for(const path of folders)zip.folder(path);
 if(Object.keys(zip.files).length>400)throw Error('ZIP exceeds 400 entries, including folders.');
 if(!Object.keys(zip.files).length)throw Error('No files or folders to include.');
 return zip.generateAsync({type:'uint8array',compression:'DEFLATE'});
}

export function inventoryTable(id){
 const rows=lookup(id).map(({path,dir,blob})=>{
   const bytes=blob?.size||0;
   const size=bytes<1024?bytes+' B':bytes<1048576?(bytes/1024).toFixed(1)+' KB':(bytes/1048576).toFixed(1)+' MB';
   return (dir?path+'/':path)+'\t'+(dir?'Folder':size);
 });
 return ['Path\tSize',...rows].join('\n');
}
