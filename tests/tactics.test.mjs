import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from '../vendor/chess/chess.mjs';
import {CATEGORIES,TASKS} from '../tactics/data.mjs';
import {solve,hasInitialThreat,make} from '../tactics/rules.mjs';
import {record,needsReview,readProgress,KEY} from '../tactics/progress.mjs';
import {legalFen} from '../engine/position.mjs';
test('coverage and stable IDs',()=>{
  assert.equal(CATEGORIES.length,15);assert.equal(TASKS.length,34);assert.equal(new Set(TASKS.map(t=>t.id)).size,TASKS.length);
  for(const [id] of CATEGORIES)assert.ok(new Set(TASKS.filter(t=>t.category===id).map(t=>t.level)).size>=2,id);
});
for(const t of TASKS)test('position '+t.id,()=>{
  const g=legalFen(Chess,t.fen);assert.ok(hasInitialThreat(t),'initial motif/threat absent: '+t.id);
  const r=solve(t);assert.ok(r.valid.length,'no solutions');
  assert.ok(r.answers[t.example]?.ok,t.id+' example rejected: '+JSON.stringify(r.answers[t.example]));
  for(const v of r.valid){
    const fen=t.fen.split(' ');if(t.category==='threat'){fen[1]=fen[1]==='w'?'b':'w';fen[3]='-'}
    const line=new Chess(fen.join(' '));for(const m of v.line)assert.ok(make(line,m),'illegal continuation '+m);
    if(t.category==='mate')assert.ok(line.isCheckmate(),'not mate: '+v.key);
  }
  if(t.category==='mate'&&t.goal.moves>1)assert.equal(solve(t,t.fen,t.goal.moves-1).valid.length,0,'shorter mate exists');
});
test('alternate solutions and losing exchanges',()=>{
  const t=TASKS.find(t=>t.id==='back-1');const r=solve(t);assert.ok(r.answers.h2h3.ok);assert.ok(r.answers.g2g3.ok);
  const s=solve(TASKS.find(t=>t.id==='safe-1'));assert.equal(s.answers.e2e5.ok,false);assert.ok(s.answers.e2e5.line.length>1);
});
test('progress: hints do not solve, repeat failed solved task, preserve historic pure',()=>{
  let p={};assert.equal(needsReview(p,'x'),true);
  p=record(p,'x','hint',false,1);assert.equal(p.x.solved,false);
  p=record(p,'x','wrong',false,2);assert.equal(p.x.wrong,1);
  p=record(p,'x','solved',false,3);assert.equal(p.x.solved,true);assert.equal(needsReview(p,'x'),false);
  p=record(p,'x','wrong',false,4);assert.equal(needsReview(p,'x'),true);
  p=record(p,'x','solved',true,5);assert.equal(p.x.pure,true);assert.equal(needsReview(p,'x'),false);
  p=record(p,'x','solved',false,6);assert.equal(p.x.pure,true);
  assert.deepEqual(readProgress({getItem:k=>{assert.equal(k,KEY);return JSON.stringify(p)}}),p);
  assert.deepEqual(readProgress({getItem:()=>'{'}),{});
});
