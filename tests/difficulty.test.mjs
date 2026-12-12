import test from 'node:test';
import assert from 'node:assert/strict';
import {difficulty,recordOutcome,setMode,modeFor,requestedLevel,chooseCategory} from '../tactics/difficulty.mjs';
import {readGenerated,generatedEvent} from '../tactics/generated-progress.mjs';
import {generate} from '../tactics/generate.mjs';
import {hardProfile} from '../tactics/difficulty-profile.mjs';
import {CATEGORIES,TASKS} from '../tactics/data.mjs';
import {Chess} from '../vendor/chess/chess.mjs';
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
test('adaptive: five clean raise and two distinct error outcomes lower, category isolation',()=>{
 let s=readGenerated(null);
 for(let i=0;i<4;i++)s=recordOutcome(s,'fork',1,'clean',true);
 assert.deepEqual(difficulty(s,'fork'),{level:1,clean:4,errors:0});
 s=recordOutcome(s,'fork',1,'clean',true);assert.equal(difficulty(s,'fork').level,2);
 for(let i=0;i<5;i++)s=recordOutcome(s,'fork',2,'clean',true);
 assert.equal(difficulty(s,'fork').level,3);
 s=recordOutcome(s,'fork',3,'error',true);assert.equal(difficulty(s,'fork').level,3);
 s=recordOutcome(s,'fork',3,'error',true);assert.equal(difficulty(s,'fork').level,2);
 assert.equal(difficulty(s,'mate').level,1);assert.equal(s.byLevel.fork[1].clean,5);
 assert.equal(s.byLevel.fork[3].error,2);
});
test('hints and skips break streaks; manual mode never changes adaptive level',()=>{
 let s=readGenerated(null);
 for(let i=0;i<4;i++)s=recordOutcome(s,'mate',1,'clean',true);
 s=recordOutcome(s,'mate',1,'assisted',true);assert.equal(difficulty(s,'mate').clean,0);
 for(let i=0;i<5;i++)s=recordOutcome(s,'mate',1,'clean',false);
 assert.equal(difficulty(s,'mate').level,1);assert.equal(s.byLevel.mate[1].clean,9);
 s=recordOutcome(s,'mate',1,'error',true);s=recordOutcome(s,'mate',1,'skip',true);assert.equal(difficulty(s,'mate').errors,0);
});
test('legacy totals retained; category modes and adaptive state survive reload',()=>{
 const old={counts:{mate:{solved:7,pure:4,wrong:2,hints:3}},recent:['test']};
 let s=readGenerated({getItem:()=>JSON.stringify(old)});assert.deepEqual(s.counts,old.counts);
 s=setMode(s,'mate','3');s=recordOutcome(s,'fork',1,'clean',true);
 s=generatedEvent(s,'mate','solved',true);
 const r=readGenerated({getItem:()=>JSON.stringify(s)});assert.deepEqual(r,s);
 assert.equal(modeFor(r,'mate'),'3');assert.equal(modeFor(r,'fork'),'adaptive');
 assert.equal(requestedLevel(r,'mate',modeFor(r,'mate')),3);assert.equal(requestedLevel(r,'fork','adaptive'),1);
 assert.equal(chooseCategory(CATEGORIES,'all',()=>0),CATEGORIES[0][0]);
});
test('all non-mate categories have verified hard variants with additional pieces or board complexity',()=>{
 for(const [category] of CATEGORIES.filter(x=>x[0]!=='mate')){
  const {task,result}=generate({category,level:'3',random:rng(542),attempts:150});
  assert.equal(task.level,3,category);assert.equal(task.category,category);assert.ok(result.valid.length,category);
  const g=new Chess(task.fen),seed=TASKS.find(t=>t.id===task.seedId),n=g.board().flat().filter(Boolean).length;
  assert.ok(hardProfile(task,g,result).ok,category);
  if(seed.fen.split(' ')[2]==='-')assert.equal(n,new Chess(seed.fen).board().flat().filter(Boolean).length+2,category);
  assert.ok(result.answers[task.example]?.ok,category);
 }
});
