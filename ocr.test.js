import test from 'node:test';
import assert from 'node:assert/strict';
import {textLayer,onlyTranscript,ocrIntent,readPDF} from './src/services/tools/ocr.js';
test('OCR supports Roman Urdu and separates transcription from analysis',()=>{
 for(const q of ['is mein kya likha hai','tasveer se text nikaal do','OCR','متن'])assert.ok(onlyTranscript(q),q);
 assert.ok(ocrIntent('OCR then translate'));
 assert.ok(!onlyTranscript('extract text and translate'));
 assert.ok(!ocrIntent('what is OCR'));
});
test('native document reading retains lines and columns',()=>{
 const items=[['Item',10,90],['Qty',110,90],['Mint',10,75],['3',110,75]].map(([str,x,y])=>({str,transform:[1,0,0,1,x,y],width:24,height:10}));
 assert.equal(textLayer(items),'Item\tQty\nMint\t3');
});
test('PDF reports missing pages and releases resources',async()=>{
 let released=false;
 const pdf={numPages:2,loadingTask:{destroy(){released=true}},getPage:async i=>({cleanup(){},getTextContent(){if(i===1)throw Error('bad');return {items:[{str:'A readable paragraph on the second page'}]}}})};
 const result=await readPDF(pdf,{});
 assert.ok(released);assert.deepEqual(result.unreadable,[1]);assert.match(result.text,/Page 2/);
});