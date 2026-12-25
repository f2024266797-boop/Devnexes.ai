import React,{useState} from 'react';
import {FileArchive,FileText,FileCode2,Folder,Sheet,X,ChevronRight,File} from 'lucide-react';
import {summaryFor} from '../services/attachments';
import {cache} from '../services/tools/bundleCache';
import FilesDialog from './FilesDialog';
import './attachments.css';

function styleFor(kind){
 if(kind==='zip')return [FileArchive,'gold'];
 if(kind==='folder')return [Folder,'gold'];
 if(kind==='pdf')return [FileText,'red'];
 if(['xlsx','xls','csv','tsv'].includes(kind))return [Sheet,'green'];
 if(['txt','md','doc','docx'].includes(kind))return [FileText,'blue'];
 if(/^(?:js|jsx|ts|tsx|py|html|css|json|sql|xml|java|go|rs|yaml|yml|cpp|c|php)$/.test(kind))return [FileCode2,'violet'];
 return [File,'blue'];
}
export default function Attachments({files,onOpen,onRemove}){
 const [view,setView]=useState(null);
 if(!files?.length)return null;
 return <>
   {view&&<FilesDialog source={view} onClose={()=>setView(null)}/>}
   <div className={'file-stack '+(onRemove?'pending-files':'sent-files')} role="list" aria-label="Attachments">
   {files.map((doc,i)=>{
     const [Icon,tone]=styleFor(doc.kind);
     const available=!!doc.id&&cache.has(doc.id);
     const Body=available?'button':'div';
     const label=onOpen?'Inspect / Edit':'Open attachment';
     return <div role="listitem" className="attachment" key={doc.id||doc.name+i}>
       <Body className="attachment-body" {...(available?{type:'button',title:label,'aria-label':label+' '+doc.name,onClick:()=>onOpen?onOpen(doc):setView(doc)}:{})}>
        <span className={'attachment-icon '+tone}><Icon size={22} strokeWidth={1.8}/></span>
        <span className="attachment-label"><strong dir="auto" title={doc.name}>{doc.name}</strong><small>{summaryFor(doc)}</small></span>
        {available&&<ChevronRight className="attachment-arrow" size={16}/>}
       </Body>
       {onRemove&&<button type="button" className="attachment-remove" title="Remove attachment" aria-label={'Remove '+doc.name} onClick={()=>onRemove(i)}><X size={15}/></button>}
     </div>
   })}
   </div>
 </>;
}

export function SentContent({files,caption,image,onZoom}){
 return <>
   <Attachments files={files}/>
   {image&&<button type="button" className="sent-photo" onClick={()=>onZoom(image)} title="Click to zoom image">
     <img src={image} alt="User attachment"/>
   </button>}
   {caption&&<div dir="auto" className="user-bubble user-caption">{caption}</div>}
 </>;
}
