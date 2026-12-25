import test from 'node:test';
import assert from 'node:assert/strict';
import {advanced} from './src/services/tools/advanced.js';
import {catalog,patchCode,validate} from './src/services/tools/agent.js';
import {readBundle,inventory,pack,safePath} from './src/services/tools/archive.js';
import JSZip from 'jszip';
test('advanced tools execute on typed examples',()=>{
 const samples={table:'x,y,z\n1,2,4\n1,3,5\n2,3,6',json:'[{"x":1},{"x":2}]',stats:'2 3 4 7 5 8',text:'First line\nFirst line\nNext line'};
 assert.ok(advanced.length>100);
 console.log(advanced.length+' advanced, '+catalog.size+' total');
 for(const t of advanced){
  const input=t.name==='json_lines_to_table'?'{"x":1}\n{"x":2}':samples[t.category];
  const result=t.run(input,{n:2,v:t.name==='extract_json_path'?'0.x':'1'});
  assert.ok(result&&!result.includes('NaN'),t.name);
 }
});
test('group and rank records',()=>{
 const out=catalog.get('group_sum').run('City,Units\nA,3\nB,4\nA,2',{x:'City',y:'Units'});
 assert.equal(catalog.get('sort_column_desc').run(out,{x:'sum Units'}),'City\tsum Units\nA\t5\nB\t4');
});
test('exact patches preserve untouched code and fail closed',()=>{
 assert.equal(patchCode('line1\nred\nline3',[{find:'red',replace:'blue'}]),'line1\nblue\nline3');
 assert.throws(()=>patchCode('aaa',[{find:'a',replace:'b'}]));
 assert.throws(()=>patchCode('aaa',[{find:'z',replace:'b'}]));
});
test('ZIP round trip, private files and traversal',async()=>{
 for(const s of ['../x','C:/x','/x','a/../b','a\\b'])assert.throws(()=>safePath(s));
 const zip=new JSZip();zip.file('docs/hello.txt','Hello');zip.file('.env','private');zip.file('img.bin',new Uint8Array([1,2]));
 const file=new File([await zip.generateAsync({type:'uint8array'})],'demo.zip');
 const d=await readBundle([file]);assert.ok(!d.text.includes('private'));
 const bundle=d.text.split('\n')[0].split(' ')[1];
 assert.match(inventory(bundle),/hello/);
 const next=await JSZip.loadAsync(await pack({bundle}));
 assert.equal(await next.file('docs/hello.txt').async('string'),'Hello');
 assert.deepEqual([...await next.file('img.bin').async('uint8array')],[1,2]);
});

test('implicit sort takes the result of grouping',()=>{
 const plan=validate({steps:[{tool:'group_sum',from:'attachment'},{tool:'sort_column_desc',from:'user'}]});
 assert.equal(plan.steps[1].from,1);
 assert.throws(()=>validate({steps:[{tool:'invented'}]}));
 assert.throws(()=>validate({steps:[{tool:'mean',from:2}]}));
});
test('office documents remain binary when included in ZIP',async()=>{
 const zip=await JSZip.loadAsync(await pack({embedded:[{ext:'docx',spec:{title:'Guide',blocks:[{op:'text',text:'Keep this'}]}}]}));
 const doc=await JSZip.loadAsync(await zip.file('1-Guide.docx').async('uint8array'));
 assert.match(await doc.file('word/document.xml').async('string'),/Keep this/);
});
