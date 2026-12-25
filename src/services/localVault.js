import {getActiveUserId} from './userStorage.js';
import {cache} from './tools/bundleCache.js';
let db,previous;
const owner=getActiveUserId();
export let restored;
async function local(id,value){
 if(!globalThis.indexedDB||!owner||owner!==getActiveUserId())return;
 db??=await new Promise((resolve,reject)=>{
   const r=indexedDB.open('devnexes-files-v1',1);
   r.onupgradeneeded=()=>r.result.createObjectStore('items');
   r.onerror=()=>reject(r.error);
   r.onsuccess=()=>resolve(r.result);
 });
 return new Promise((resolve,reject)=>{
   const tx=db.transaction('items',value===undefined?'readonly':'readwrite');
   const store=tx.objectStore('items'),path=owner+'/'+id;
   const r=value===undefined?store.get(path):value===null?store.delete(path):store.put(value,path);
   tx.oncomplete=()=>resolve(r.result);
   tx.onabort=()=>reject(tx.error);
 });
}
function ids(chats){
 return new Set(chats.flatMap(c=>c.messages.flatMap(m=>[...(m.attachments||[]).map(f=>f.id),...(m.traceData?.steps||[]).map(s=>s.file?.spec?.bundle)])).filter(id=>/^[a-f0-9-]{36}$/i.test(id)));
}
export async function restoreBundle(id){
 if(!id||cache.has(id)||!/^[a-f0-9-]{36}$/i.test(id))return;
 const files=await local(id).catch(()=>null);
 if(files)cache.set(id,files);
}
export async function startVault(){
 restored=await local('chats').catch(()=>undefined);
 previous=ids(restored||[]);
 window.addEventListener('storage',e=>{if(e.key==='devnexes_active_user_v1'&&owner!==getActiveUserId())window.location.reload()});
}
let queue=Promise.resolve();
export function saveWorkspace(chats){
 queue=queue.then(()=>persist(chats));
 return queue;
}
async function persist(chats){
 if(!owner||owner!==getActiveUserId()||!globalThis.indexedDB)return;
 const current=ids(chats);
 try{
   for(const id of current)if(!previous?.has(id)&&cache.has(id))await local(id,cache.get(id));
   await local('chats',chats);
   for(const id of previous||[])if(!current.has(id)){cache.delete(id);await local(id,null)}
   previous=current;
 }catch{window.dispatchEvent(new Event('workspace-warning'))}
}
