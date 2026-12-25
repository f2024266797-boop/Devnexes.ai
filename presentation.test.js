import test from 'node:test';
import assert from 'node:assert/strict';
import {formats,chooseFormat,plainRequested} from './src/services/formats.js';
import {validImages,presentationFor,publicLink} from './src/services/presentation.js';
import {parseDvxBlock} from './src/services/uiBlocks.js';
test('140 schemas and intent-sensitive layouts',()=>{
 assert.equal(formats.length,140);
 for(const [q,id] of [['Cat aur dog mein farq kya hai','feature-matrix'],['Water cycle pe report banao','research-report'],['best books for beginners','book-recommendations'],['history ki timeline banao','historical-timeline'],['Compare A vs B vs C','product-comparison']])assert.equal(chooseFormat(q)?.id,id,q);
 for(const q of ['hi','What is a market report?','sirf ek line mein farq batao','simple text compare x vs y'])assert.equal(chooseFormat(q),null);
 assert.ok(plainRequested('cards mat banao'));
});
test('reference previews are relevant, deduplicated and external',()=>{
 assert.equal(presentationFor('show me reference images of the Taj Mahal').only,true);
 assert.equal(presentationFor('compare X vs Y with photos').only,false);
 for(const q of ['hello','text only with photos','generate an image of a bird','OCR this image','show my files'])assert.ok(!presentationFor(q).explicit);
 for(const url of ['javascript:alert(1)','http://localhost/','https://127.0.0.1/','file:///test','https://a:b@x.com'])assert.equal(publicLink(url),null);
 const img={src:'https://example.com/image.jpg',href:'https://example.com/page'};
 assert.equal(validImages({images:[img,img,{src:'bad',href:img.href}]}).length,1);
});
test('flowchart preserves optional detail',()=>{
 const diagram=parseDvxBlock(JSON.stringify({type:'flowchart',nodes:[{label:'Begin',detail:'Start here'},'End']}));
 assert.equal(diagram.nodes[0].detail,'Start here');
});
test('definitions stay plain even when a template name appears',()=>{assert.ok(plainRequested('What is an audit report?'));assert.equal(chooseFormat('What is the difference between tea and coffee?')?.id,'feature-matrix')});

test('criteria lists do not change the number of products',()=>assert.equal(chooseFormat('Compare paper vs digital for price, battery and portability').id,'feature-matrix'));
