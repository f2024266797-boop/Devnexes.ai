import JSZip from 'jszip';

// Read cached values only. Never execute formulas, macros or external links.
export async function readWorkbook(file){
 const zip=await JSZip.loadAsync(await file.arrayBuffer());
 let budget=12*1024*1024;
 const nodes=(parent,tag)=>Array.from(parent.getElementsByTagNameNS('*',tag));
 async function xml(entry){
   const text=await new Promise((resolve,reject)=>{
     const stream=entry.internalStream('string');
     let data='';
     stream.on('data',chunk=>{
       budget-=chunk.length;
       if(budget<0){stream.pause();reject(Error('Workbook is too large to preview.'));return}
       data+=chunk;
     }).on('error',reject).on('end',()=>resolve(data)).resume();
   });
   if(/<!DOCTYPE/i.test(text))throw Error('Unsupported workbook XML.');
   const doc=new DOMParser().parseFromString(text,'application/xml');
   if(doc.querySelector('parsererror'))throw Error('Invalid workbook XML.');
   return doc;
 }
 const dictionary=zip.file('xl/sharedStrings.xml');
 const strings=dictionary?nodes(await xml(dictionary),'si').map(el=>el.textContent):[];
 const lines=[];let total=0;
 const sheets=zip.file(/^xl\/worksheets\/sheet\d+\.xml$/);
 if(!sheets.length)throw Error('No readable worksheets.');
 for(const entry of sheets){
   const doc=await xml(entry);
   lines.push(entry.name.split('/').pop().replace('.xml',''));
   for(const row of nodes(doc,'row')){
     const fields=[];
     for(const cell of nodes(row,'c')){
       const ref=cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0];
       const i=ref?[...ref].reduce((n,x)=>n*26+x.charCodeAt(0)-64,0)-1:fields.length;
       if(i>16383)throw Error('Invalid spreadsheet column.');
       const v=nodes(cell,'v')[0]?.textContent??'';
       const kind=cell.getAttribute('t');
       fields[i]=kind==='s'?strings[Number(v)]??'':kind==='inlineStr'?cell.textContent:v;
     }
     lines.push(fields.join('\t'));
     total+=lines.at(-1).length+1;
     if(total>24001)return lines.join('\n');
   }
 }
 return lines.join('\n');
}
