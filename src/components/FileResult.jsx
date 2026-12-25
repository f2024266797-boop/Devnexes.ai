import {restoreBundle} from '../services/localVault';
import FilesDialog from './FilesDialog';
import {pack} from '../services/tools/archive';
import React,{useState,useMemo} from 'react';
import {FileText,Sheet,Download,FileArchive} from 'lucide-react';
import {buildOffice,mime} from '../services/office';

export default function FileResult({file:{spec,ext,size}}){
 const source=useMemo(()=>({spec,name:spec.title+'.zip'}),[spec]);
 const [editing,setEditing]=useState(false);
 const [status,setStatus]=useState('');
 const Icon=ext==='zip'?FileArchive:ext==='docx'?FileText:Sheet;
 async function save(){
   setStatus('Preparing…');
   try{
     if(spec.bundle)await restoreBundle(spec.bundle);
     const bytes=ext==='zip'?await pack(spec):await buildOffice(ext,spec);
     const url=URL.createObjectURL(new Blob([bytes],{type:ext==='zip'?'application/zip':mime(ext)}));
     const link=document.createElement('a');
     link.download=spec.title.replace(/[^\p{L}\p{N} _-]/gu,'').slice(0,90).trim().replace(/^$/,'Document')+'.'+ext;
     link.href=url;link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
     setStatus('');
   }catch{setStatus(ext==='zip'?'Reattach files and try again':'Download failed. Retry')}
 }
 return <>{editing&&<FilesDialog source={source} onClose={()=>setEditing(false)}/>}<div className="file-result">
   <Icon size={26}/><div><b>{spec.title}</b><small>{ext.toUpperCase()}{ext==='zip'?'':' · '+(size/1024).toFixed(1)+' KB'}</small></div>
   {ext==='zip'&&<button onClick={async()=>{if(spec.bundle)await restoreBundle(spec.bundle);setEditing(true)}}>Inspect / Edit</button>}
   <button disabled={status==='Preparing…'} onClick={save}><Download size={15}/>{status||'Download'}</button>
 </div></>
}
