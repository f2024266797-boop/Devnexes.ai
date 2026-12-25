export function ocrIntent(query){
 const text=query.trim();
 if(/\b(?:no ocr|don't extract|without ocr|what is ocr|explain ocr)\b/i.test(text))return false;
 return /\b(?:ocr|transcribe|transcription|extract (?:all |the )?(?:visible )?(?:words|text|writing)|copy (?:the |all )?text|read (?:the |this )?(?:text|scan|writing)|image to text|pdf to text|as plain text|text (?:nikal\w*|nikaal\w*|likh\w*|copy|parh\w*|do)|kya likha|jo (?:bhi )?likha|likha (?:hua )?(?:hai|ha)|parh ke|lafz nikal\w*)\b|متن|کیا لکھا/iu.test(text);
}
export function onlyTranscript(q){
 return ocrIntent(q)&&!/\b(?:summari[sz]e|summary|translate|translation|tarjuma|khulasa|explain|samjha\w*|calculate|total|convert to word|word file|excel|xlsx|docx|csv|json|analy[sz]e|table|compare|answer|solve)\b/i.test(q);
}
export function textLayer(items){
 let text='',line='',end=0,lastY;
 for(const item of items){
   if(typeof item.str!=='string')continue;
   const [,,,,x,y]=item.transform||[];
   const size=Math.max(4,item.height||10);
   if(line&&lastY!=null&&Math.abs(y-lastY)>size*.6){text+=line.trimEnd()+'\n';line=''}
   if(line&&!/\s$/.test(line)&&!/^\s/.test(item.str)&&x-end>size*.13)line+=x-end>size*1.7?'\t':' ';
   line+=item.str;lastY=y;end=x+(item.width||0);
   if(item.hasEOL){text+=line.trimEnd()+'\n';line=''}
 }
 return (text+line).trim();
}
function prepare(source){
 const ratio=Math.min(2.5,Math.max(1,1550/Math.max(source.width,source.height)),2400/Math.max(source.width,source.height));
 const canvas=document.createElement('canvas');
 canvas.width=Math.max(1,Math.round(source.width*ratio));canvas.height=Math.max(1,Math.round(source.height*ratio));
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.imageSmoothingQuality='high';ctx.drawImage(source,0,0,canvas.width,canvas.height);
 const img=ctx.getImageData(0,0,canvas.width,canvas.height),data=img.data;
 let light=0,dark=255,brightness=0;
 for(let i=0;i<data.length;i+=4){
   const gray=Math.round(.299*data[i]+.587*data[i+1]+.114*data[i+2]);
   light=Math.max(gray,light);dark=Math.min(gray,dark);brightness+=gray;data[i]=gray;
 }
 if(light-dark<6)return null;
 const invert=brightness/(data.length/4)<110;
 for(let i=0;i<data.length;i+=4){
   const v=(data[i]-dark)*255/(light-dark);
   data[i]=data[i+1]=data[i+2]=invert?255-v:v;
 }
 ctx.putImageData(img,0,0);
 return canvas;
}
export function createScanner(progress=()=>{},signal){
 let worker;
 const close=async()=>{const old=worker;worker=null;await old?.terminate()};
 async function scan(source){
   signal?.throwIfAborted();
   const canvas=prepare(source);
   if(!canvas)return {text:'',confidence:0};
   if(!worker){
     const {createWorker}=await import('tesseract.js');
     const path=new URL(import.meta.env.BASE_URL+'ocr/',location.origin).href;
     worker=await createWorker(['eng','urd'],1,{workerPath:path+'worker.min.js',corePath:path,langPath:path,workerBlobURL:false,logger:m=>{if(m.status==='recognizing text')progress(Math.round(100*m.progress))}});
     await worker.setParameters({preserve_interword_spaces:'1',user_defined_dpi:'250'});
   }
   signal?.throwIfAborted();
   let best={text:'',confidence:0};
   for(const angle of [0,90,270,180]){
     signal?.throwIfAborted();
     let target=canvas;
     if(angle){
       target=document.createElement('canvas');
       target.width=angle===180?canvas.width:canvas.height;target.height=angle===180?canvas.height:canvas.width;
       const ctx=target.getContext('2d');
       ctx.translate(target.width/2,target.height/2);ctx.rotate(angle*Math.PI/180);
       ctx.drawImage(canvas,-canvas.width/2,-canvas.height/2);
     }
     const {data}=await worker.recognize(target);
     const text=data.text.trim().split(/\r?\n/).map(s=>s.trimEnd()).join("\n");
     if(text&&(!best.text||data.confidence>best.confidence))best={text,confidence:data.confidence,angle};
     if(best.confidence>=78)break;
   }
   signal?.throwIfAborted();
   return best;
 }
 return {scan,close};
}
export async function scanImage(url,progress,signal){
 const img=new Image();img.src=url;await img.decode();
 const scanner=createScanner(progress,signal);
 try{return await scanner.scan(img)}finally{await scanner.close()}
}
export async function readPDF(pdf,lib,progress=()=>{}){
 const pages=[],uncertain=[],unreadable=[],scans=[];
 let length=0,truncated=pdf.numPages>40;
 const scanner=createScanner();
 try{
   for(let i=1;i<=Math.min(40,pdf.numPages);i++){
     if(length>24000){truncated=true;break}
     const page=await pdf.getPage(i);
     try{
       progress('Reading page '+i+' / '+pdf.numPages);
       let text=textLayer((await page.getTextContent()).items);
       if(text.replace(/\s/g,'').length<30){
         const ops=await page.getOperatorList();
         const hasImage=ops.fnArray.some(n=>[lib.OPS.paintImageXObject,lib.OPS.paintInlineImageXObject,lib.OPS.paintImageMaskXObject].includes(n));
         if(!text||hasImage){
           const view=page.getViewport({scale:1});
           const viewport=page.getViewport({scale:Math.min(3,2300/Math.max(view.width,view.height))});
           const canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
           progress('OCR · page '+i+' / '+pdf.numPages);
           await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
           const result=await scanner.scan(canvas);
           if(result.text&&result.text.length>=text.length){
             text=result.text;scans.push(i);
             if(result.confidence<78)uncertain.push(i);
           }else if(!text||hasImage)unreadable.push(i);
         }
       }
       if(text){pages.push((pdf.numPages>1?'[Page '+i+']\n':'')+text);length+=text.length+2}
     }catch(error){
       if(pdf.numPages===1)throw error;
       unreadable.push(i);
     }finally{page.cleanup()}
   }
   if(!pages.length)throw Error('No readable text found. Try a clearer scan.');
   const body=pages.join('\n\n');
   const notes=[scans.length?'OCR on '+scans.length+' page(s)':'',uncertain.length?'Check pages '+uncertain.join(', '):'',unreadable.length?'No text on pages '+unreadable.join(', '):''].filter(Boolean);
   return {kind:'pdf',pages:pdf.numPages,text:body.slice(0,24000),truncated:truncated||body.length>24000,summary:notes.join(' · '),uncertain,unreadable};
 }finally{await scanner.close();await pdf.loadingTask.destroy()}
}
