import test from 'node:test';
import assert from 'node:assert/strict';
import {quizIntent,quizSize} from './src/services/study.js';
import {parseDvxBlock} from './src/services/uiBlocks.js';
import {flowIntent} from './src/services/flow.js';
import {networkPlan} from './src/services/networkPlan.js';
import {presentationFor} from './src/services/presentation.js';
test('practice questions keep valid answers and more than five items',()=>{
 assert.ok(quizIntent('Physics ke 8 MCQs banao'));
 assert.equal(quizSize('8 MCQs banao'),8);
 assert.equal(quizIntent('internet speed test karo'),false);
 const q=answer=>({question:'Pick one',options:['red','blue','green','pink'],answer});
 const result=parseDvxBlock(JSON.stringify({type:'quiz',questions:[q(-1),q(undefined),q('nonsense'),q('C'),...Array.from({length:7},()=>q(1))]}));
 assert.equal(result.questions.length,8);
 assert.equal(result.questions[0].answer,2);
});
test('public URL, architecture and network requests',()=>{
 assert.ok(flowIntent('ecommerce ka architecture diagram banao'));
 assert.ok(flowIntent('system design diagram'));
 assert.equal(networkPlan('mere net ki speed check karo').nodes[0].type,'speedtest');
 assert.equal(networkPlan('internet speed kaise improve karun'),null);
 assert.equal(networkPlan('https://example.org/ parho').nodes[0].type,'urlread');
 assert.ok(networkPlan('http://127.0.0.1/').cannotPerform);
 assert.ok(networkPlan('https://example.org/?token=private').cannotPerform);
 assert.equal(presentationFor('water cycle samjhao').example,'water cycle');
 assert.equal(presentationFor('water cycle samjhao without images').example,undefined);
});

test('distinguish verification codes and technical subjects from software builds',()=>{
 assert.ok(flowIntent('Password reset ka flowchart banao jismein code valid hona chahiye'));
 assert.ok(!flowIntent('write code for a flowchart'));
 assert.ok(quizIntent('network architecture ke 10 MCQs banao'));
 assert.ok(!quizIntent('Mere internet ka speed test karo'));
});
