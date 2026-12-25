import {readDocumentFile} from '../services/tools/documentReader';
import React,{useEffect,useRef,useState} from 'react';
import {Folder,File as FileIcon,FilePlus,FolderPlus,Download,Upload,X,Check,Pencil,Paperclip} from 'lucide-react';
import {entriesFor,changeItems,checkItems,readText,readBundle,storeItems,pack} from '../services/tools/archive';
import './files.css';

function download(blob,name){
 const url=URL.createObjectURL(blob);
 const a=document.createElement('a');
 a.href=url;a.download=name;a.click();
 setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function listing(items){
 const paths=new Map();
 for(const file of items){
   let name=file.path;
   paths.set(name,file);
   while(name.includes('/')){
     name=name.slice(0,name.lastIndexOf('/'));
     if(!paths.has(name))paths.set(name,{path:name,dir:true});
   }
 }
 return [...paths.values()].sort((a,b)=>a.path.localeCompare(b.path));
}
export default function FilesDialog({source,onAttach,onClose}){
 const dialog=useRef(null),upload=useRef(null),folder=useRef(null);
 const [archiveName,setArchiveName]=useState(source?.name||'');
 const [items,setItems]=useState([]),[path,select]=useState(''),[draft,edit]=useState(''),[original,setOriginal]=useState('');
 const [mode,setMode]=useState(''),[name,setName]=useState(''),[status,setStatus]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [skipped,setSkipped]=useState(source?.skipped||0),[modified,mark]=useState(false);
 const [preview,setPreview]=useState('');
 const tree=listing(items),current=tree.find(f=>f.path===path);
 const dirty=original!==draft,zipName=(archiveName||'Workspace').replace(/\.zip$/i,'')+'.zip';
 function run(task){
   setError('');setBusy(true);
   return Promise.resolve().then(task).catch(e=>setError(e.message||'Could not read this file.')).finally(()=>setBusy(false));
 }
 async function open(file){
   setPreview('');select(file?.path||'');setMode('');setStatus('');edit('');setOriginal('');
   if(!file||file.dir)return;
   try{
     if(/\.(pdf|xlsx|docx)$/i.test(file.path)&&file.blob.size<=1000000){
       const doc=await readDocumentFile(new File([file.blob],file.path));
       setStatus('Read-only text preview'+(doc.truncated?' · partial':''));
       setPreview(doc.text);return;
     }
     const text=await readText(file);
     setOriginal(text);edit(text);
   }catch(e){setStatus(e.message)}
 }
 useEffect(()=>{
   const el=dialog.current;el.showModal();
   let active=true;
   run(async()=>{
     const bundle=source?.spec?await readBundle([new File([await pack(source.spec)],source.name||'Workspace.zip')]):source;
     const data=bundle?.id?entriesFor(bundle.id):[];
     if(active){setItems(data);await open(data.find(f=>!f.dir)||data[0])}
   });
   return ()=>{active=false;el.close()};
 },[source]);
 function close(){
   if((dirty||modified)&&!window.confirm('Close without attaching these changes? Any downloaded copies will be kept.'))return;
   onClose();
 }
 function begin(action){
   setError('');setMode(action);
   setName(action==='rename'?path:current?.dir?path+'/':'');
 }
 async function apply(action){
   const op=action==='write'?{action,path,text:draft}:action==='rename'?{action,path,to:name}:{action,path:name,text:''};
   const next=await changeItems(items,[op]);
   setItems(next);mark(true);await open(listing(next).find(f=>f.path===(action==='write'?path:name)));
 }
 async function addFiles(e){
   const files=Array.from(e.target.files);e.target.value='';
   if(!files.length)return;
   await run(async()=>{
     const doc=await readBundle(files);
     const added=entriesFor(doc.id),next=[...items,...added];
     checkItems(next);if(!items.length)setArchiveName(doc.name);setItems(next);setSkipped(n=>n+doc.skipped);mark(true);await open(added.find(f=>!f.dir)||added[0]);
   });
 }
 async function finish(attach){
   const data=dirty?await changeItems(items,[{action:'write',path,text:draft}]):items;
   const single=source?.id&&!['zip','folder'].includes(source.kind)&&data.length===1&&!data[0].dir;
   if(attach&&single){
     const file=data[0],doc=await storeItems(data,file.path,file.path.split('.').pop().toLowerCase(),skipped);
     onAttach({...doc,text:await readText(file)});onClose();return;
   }
   const doc=await storeItems(data,zipName,'zip',skipped);
   if(attach){onAttach(doc);onClose();return}
   download(new Blob([await pack({bundle:doc.id})],{type:'application/zip'}),zipName);
   setItems(data);setOriginal(draft);mark(false);
 }
 const locked=busy||dirty;
 return <dialog className="files-desk" ref={dialog} aria-label="Files and folders" onCancel={e=>{e.preventDefault();close()}}>
  <header><div><strong>Files and folders</strong><small>{items.filter(f=>!f.dir).length} files · {tree.filter(f=>f.dir).length} folders · {(items.reduce((a,f)=>a+(f.blob?.size||0),0)/1024).toFixed(1)} KB</small></div>
    <button aria-label="Close files" onClick={close}><X size={18}/></button></header>
  <input hidden type="file" multiple ref={upload} onChange={addFiles}/>
  <input hidden type="file" webkitdirectory="" multiple ref={folder} onChange={addFiles}/>
  <nav>
   <button disabled={locked} onClick={()=>upload.current.click()}><Upload/>Files / ZIP</button>
   <button disabled={locked} onClick={()=>folder.current.click()}><Folder/>Open folder</button>
   <button disabled={locked} onClick={()=>begin('add')}><FilePlus/>New file</button>
   <button disabled={locked} onClick={()=>begin('mkdir')}><FolderPlus/>New folder</button>
  </nav>
  {mode&&<form onSubmit={e=>{e.preventDefault();run(()=>apply(mode))}}>
   <input autoFocus aria-label="Relative path" placeholder={mode==='mkdir'?'docs':'docs/notes.txt'} value={name} onChange={e=>setName(e.target.value)}/>
   <button disabled={busy||!name.trim()} className="primary">{mode==='rename'?'Rename':'Create'}</button><button type="button" aria-label="Cancel path" onClick={()=>setMode('')}><X/></button>
  </form>}
  {error&&<p role="alert">{error}</p>}
  {!!skipped&&<p>{skipped} private or dependency entries excluded from export.</p>}
  <section>
   <aside>{tree.map(file=><button key={file.path} disabled={locked} aria-pressed={path===file.path} onClick={()=>run(()=>open(file))} title={file.path} style={{paddingLeft:10+Math.min(4,file.path.split('/').length-1)*13}}>
     {file.dir?<Folder/>:<FileIcon/>}<span>{file.path.split('/').pop()}</span></button>)}</aside>
   <article>
   {!current?<div className="empty-files"><FolderOpenIcon/>Open a ZIP, folder or file, or create one above.<small>Up to 400 entries and 12 MB. Originals stay unchanged.</small></div>:<>
    <div className="file-path"><b>{path}</b>
     <button disabled={locked} title="Rename or move" aria-label="Rename or move" onClick={()=>begin('rename')}><Pencil/></button>
     {!current.dir&&<button disabled={busy} title="Download file" aria-label="Download file" onClick={()=>download(dirty?new Blob([draft]):current.blob,path.split('/').pop())}><Download/></button>}
    </div>
    {current.dir?<small>Use New file or New folder to add inside this folder.</small>:status?<><small>{status}</small>{preview&&<textarea aria-label="Document preview" readOnly value={preview}/>}</>:<>
      <textarea spellCheck={false} aria-label="Edit file content" value={draft} disabled={busy} onChange={e=>edit(e.target.value)}/>
      <div className="file-actions"><small>{dirty?'Unsaved changes':current.blob.size+' bytes'}</small>
      {dirty&&<><button onClick={()=>edit(original)}>Undo</button><button className="primary" onClick={()=>run(()=>apply('write'))}><Check/>Save edit</button></>}</div>
    </>}
   </>}
   </article>
  </section>
  <footer><small>{busy?'Working…':'Local copy · Download before reload'}</small>
    <button disabled={busy||!!mode||!items.length} onClick={()=>run(()=>finish(false))}><Download/>Save ZIP</button>
    {onAttach&&<button className="primary" disabled={busy||!!mode||!items.length} onClick={()=>run(()=>finish(true))}><Paperclip/>Attach</button>}
  </footer>
 </dialog>
}
function FolderOpenIcon(){return <Folder size={34}/>}
