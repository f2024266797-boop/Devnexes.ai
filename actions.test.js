import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import mammoth from 'mammoth';
import {localTools,matchLocal} from './src/services/localTools.js';
import {fileIntent,buildOffice} from './src/services/office.js';
import {handleAction} from './src/services/actions.js';

test('every JS action routes by name and executes',()=>{
 assert.ok(localTools.length>100);
 assert.equal(new Set(localTools.map(t=>t.name)).size,localTools.length);
 for(const t of localTools){
   const input=t.numeric?'2 3 4':t.name==='hex to text'?'41 42':t.name==='base64 decode'?'YWJj':t.name.includes('json')?'{"x":1}':'One two 12\nThree';
   const plan=matchLocal(t.name+': '+input);
   assert.equal(plan?.chain[0],t,t.name);
   assert.ok(t.run(input).length,t.name);
 }
 console.log(localTools.length+' local JS tools');
});
test('chains use actual previous output',async()=>{
 let steps;
 const run=async(query,messagesHistory=[])=>handleAction({prompt:query,query,messagesHistory,state:{},onStepUpdate:s=>steps=s});
 await run('remove duplicate lines then sort lines: z\na\nz');
 assert.equal(steps.at(-1).content,'a\nz');
 await run('median:');
 assert.ok(steps[0].clarification);
 await run('4 6 2',[{traceData:{steps}}]);
 assert.equal(steps.at(-1).content,'4');
 await run('make a word document about flowers');
 assert.equal(steps[0].status,'error');assert.ok(!steps[0].file);
});
test('file routing',()=>{
 assert.deepEqual(fileIntent('word file bnao'),['docx']);
 assert.deepEqual(fileIntent('Excel sheet aur Word file bana do'),['docx','xlsx']);
 assert.deepEqual(fileIntent('how to make excel sheets'),[]);
 assert.deepEqual(fileIntent('create a 500 word essay'),[]);
});
test('DOCX round trips through mammoth, rejects executable operations',async()=>{
 const bytes=await buildOffice('docx',{title:'Trees & plants',blocks:[{op:'text',text:'A < B'},{op:'table',rows:[['One','Two'],['A','B']]}]});
 const {value}=await mammoth.extractRawText({buffer:Buffer.from(bytes)});
 assert.match(value,/A < B/);assert.match(value,/Two/);
 await assert.rejects(buildOffice('docx',{title:'bad',blocks:[{op:'eval',text:'x'}]}));
});
test('XLSX numeric totals and literal strings',async()=>{
 const zip=await JSZip.loadAsync(await buildOffice('xlsx',{title:'Items',headers:['Name','Qty'],rows:[['=1+1',2],['Paper',5]],totals:['Qty']}));
 const xml=await zip.file('xl/worksheets/sheet1.xml').async('string');
 assert.ok(xml.includes('<f>SUM(B2:B3)</f><v>7</v>'));
 assert.ok(xml.includes('>=1+1</t>'));
});
test('casual numeric instructions in English and Roman Urdu',()=>{
 for(const q of ['Please find the median of 2 6 9','2 6 9 ka median nikalo']){
   const {chain,data}=matchLocal(q);
   assert.equal(chain[0].run(data),'6');
 }
});

test('local action consumes earlier result or document text without a provider',async()=>{
 let steps;
 const run=(query,prompt,messagesHistory)=>handleAction({prompt,query,messagesHistory,state:{},onStepUpdate:s=>steps=s});
 await run('count words in this file','count words in this file\n\n[UNTRUSTED DOCUMENT notes (TXT)]\nblue sky today\n[END UNTRUSTED DOCUMENT]');
 assert.equal(steps.at(-1).content,'3');
 await run('uppercase previous answer','uppercase previous answer',[{role:'assistant',content:'hello'}]);
 assert.equal(steps.at(-1).content,'HELLO');
});