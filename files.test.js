import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {changeItems,entriesFor,storeItems,readBundle,readText,pack,checkItems} from './src/services/tools/archive.js';

test('ZIP edits preserve originals, binary data and empty folders',async()=>{
 const archive=new JSZip();
 archive.folder('empty');archive.file('src/main.txt','one\r\ntwo');archive.file('data.bin',new Uint8Array([0,99,255]));
 const initial=await readBundle([new File([await archive.generateAsync({type:'uint8array'})],'example.zip')]);
 const files=entriesFor(initial.id);
 const edited=await changeItems(files,[{action:'replace',path:'src/main.txt',find:'one',text:'first'},{action:'rename',path:'src',to:'project'},{action:'mkdir',path:'notes'},{action:'add',path:'notes/todo.md',text:'ok'}]);
 const doc=await storeItems(edited);
 const zip=await JSZip.loadAsync(await pack({bundle:doc.id}));
 assert.equal(await zip.file('project/main.txt').async('string'),'first\r\ntwo');
 assert.equal(await zip.file('notes/todo.md').async('string'),'ok');
 assert.equal(zip.files['empty/'].dir,true);
 assert.deepEqual(await zip.file('data.bin').async('uint8array'),new Uint8Array([0,99,255]));
 assert.equal(await readText(files.find(x=>x.path==='src/main.txt')),'one\r\ntwo');
});
test('bad paths, ambiguous edits and collisions never overwrite the source',async()=>{
 const files=[{path:'a.txt',blob:new Blob(['test test'])}];
 for(const path of ['A.txt','a.txt/x.md','../x.md','.env/local.txt','aux.txt','a?.txt'])await assert.rejects(changeItems(files,[{action:'add',path,text:'x'}]));
 await assert.rejects(changeItems(files,[{action:'replace',path:'a.txt',find:'test',text:'no'}]));
 assert.equal(await readText(files[0]),'test test');
 assert.throws(()=>checkItems([{path:'big',blob:{size:13*1024*1024}}]));
 await assert.rejects(readText({path:'x.txt',blob:new Blob([new Uint8Array([255])])}));
});

test('upload folder preserves nested paths and excludes sensitive entries',async()=>{
 const file=(name,path)=>Object.assign(new File(['example'],name),{webkitRelativePath:path});
 const selected=await readBundle([file('intro.txt','Project/docs/intro.txt'),file('.env','Project/.env')]);
 assert.equal(selected.skipped,1);
 assert.deepEqual(entriesFor(selected.id).map(f=>f.path),['Project/docs/intro.txt']);
 const bytes=await pack({bundle:selected.id});
 const zip=await JSZip.loadAsync(bytes);
 assert.equal(await zip.file('Project/docs/intro.txt').async('string'),'example');
 assert.equal(zip.file('Project/.env'),null);
});
