import test from 'node:test';
import assert from 'node:assert/strict';
import {directIntent,tidyReply,replyProblem,excessLiquid} from './src/services/replyIntent.js';
import {fileIntent} from './src/services/office.js';
import {chooseFormat,normalizeSheet} from './src/services/formats.js';
import {presentationFor} from './src/services/presentation.js';
const questions=["Salam, kya haal hai?","Pakistan ka darul hukumat kya hai?","Chand din mein bhi kyun nazar aata hai?","SSD aur HDD mein kya farq hai?","Mujhe 3 din mein Excel ki basics seekhni hain, roz aadha ghanta hai. Kahan se shuru karun?","Main kal do din ke liye Murree ja raha hun, bag mein kya kya rakhun?","Lahore mein ghoomne ke liye 3 achi jagah batao","Eiffel Tower kis shehar mein hai?","Mere paas anday, pyaz aur tamatar hain, nashtay mein kya bana sakta hun?","Hamne school mein 20 pauday lagaye thay. 16 bach gaye aur 4 sookh gaye. Kitne feesad bachay?","Mujhe barish ki wajah se kal ki chhutti ke liye teacher ko chhota sa paigham likh do","Mujhe chai banani nahi aati, do cup kaise banaun?","Mujhe 2 aisi kitabein batao jo aadatain behtar banane mein madad karein","Taj Mahal ki architecture ki sab se khas baat kya hai?","Agar 5 mein se 2 seb kha loon to kitne bachenge?","Mujhe bas 3 shehron ke naam batao jo Pakistan mein hain","Badshahi masjid dekhne mein kaisi lagti hai?","Agar dost naraz ho to us se maafi kaise maangun?"];
test('Roman Urdu selects the requested task',()=>{
 assert.equal(directIntent(questions[10]),'writing');
 assert.equal(directIntent('Kal Lahore mein barish hogi?'),'');
 assert.deepEqual(fileIntent(questions[4]),[]);
 assert.deepEqual(fileIntent('Excel ki file banao'),['xlsx']);
 for(const [index,id] of [[3,'feature-matrix'],[4,'study-plan'],[5,'packing-list'],[6,'destination-guide'],[8,'recipe'],[11,'recipe'],[12,'book-recommendations']])assert.equal(chooseFormat(questions[index])?.id,id,questions[index]);
});
test('no unsolicited pictures or layouts for short questions',()=>{
 for(const i of [0,1,2,7,13,15])assert.equal(chooseFormat(questions[i]),null);
 for(const i of [0,1,2,5,6,7,12,13,15]){const p=presentationFor(questions[i]);assert.ok(!p.visual&&!p.explicit)}
 assert.ok(presentationFor(questions[16]).appearance);
 assert.equal(tidyReply('Assalam o Alaikum!\nA\nB\nC',questions[15]),'A  \nB  \nC');
});
test('suppress exact duplicate suggestions but keep repeated transactions',()=>{
 for(const [format,count] of [['packing-list',1],['monthly-budget',2]])assert.equal(normalizeSheet({format,rows:[['A','2'],['A','2']]}).rows.length,count);
});

test('repeated output and changed relative dates',()=>{
 assert.equal(replyProblem('bohat khaas khaas khaas hai','masjid'),'loop');
 assert.equal(replyProblem('bar bar rain bar bar rain bar bar rain','rain'),'loop');
 assert.equal(replyProblem('Aaj chhutti chahiye',questions[10]),'date');
 assert.equal(replyProblem('Aaj chhutti chahiye. Kal aaunga.',questions[10]),'date');
 assert.equal(tidyReply('symmetry (symmetry)','kya hai'),'symmetry');
 assert.equal(replyProblem('Kal chhutti chahiye',questions[10]),'');
 assert.equal(replyProblem('aahista aahista','walk'),'');
});

test('drink quantities',()=>{assert.ok(excessLiquid(questions[11],[[0,0,'2 cup pani'],[1,1,'1 cup doodh']]));assert.ok(!excessLiquid(questions[11],[[0,0,'1 cup pani, 1 cup doodh']]))});