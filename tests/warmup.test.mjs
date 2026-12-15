import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from '../vendor/chess/chess.mjs';
import {ALL,family,nextWarm,warmRecent,warmWeights} from '../training/warmup.mjs';
import {empty,startSession,finishItem,finishSession,recordWarmEvent,read} from '../training/model.mjs';
import {layoutKey,minePosition,generateWarm,warmSignature} from '../tactics/warm-generate.mjs';
import {solve} from '../tactics/rules.mjs';
import {legalFen} from '../engine/position.mjs';
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
test('warmup covers every category before repeats for multiple cycles, densities change',()=>{
 const random=rng(616),session=startSession(15,1000);let s=session;
 assert.equal(ALL.length,40);assert.equal(new Set(ALL).size,40);assert.ok(ALL.every(family));
 for(let i=0;i<120;i++){
  const c=nextWarm(s,[],{},random);
  if(i)assert.notEqual(c.density,s.items.at(-1).density);
  const cycle=s.items.slice(Math.floor(i/40)*40);assert.ok(!cycle.some(x=>x.category===c.category));
  s=finishItem({...s,current:c},'clean',1001+i);
 }
 assert.equal(s.items.length,120);for(let i=0;i<120;i+=40)assert.equal(new Set(s.items.slice(i,i+40).map(x=>x.category)).size,40);
});
test('warmup adapts to weaknesses and preserves a generated card through reload without adding a fixed card',()=>{
 const now=1000,events=Array.from({length:5},(_,i)=>({category:'retreat',outcome:'assisted',at:now+i}));
 assert.ok(warmWeights(events).protection>warmWeights([]).protection);
 const c=nextWarm(startSession(10,now),[],{},rng(9));
 c.task={fen:'7k/8/8/8/3Q4/8/8/K7 w - - 0 1',signature:'test',source:'procedural'};
 let s={...empty(),active:{...startSession(10,now),current:c}};
 s=read({getItem:()=>JSON.stringify(s)});assert.deepEqual(s.active.current.task,c.task);
 s=recordWarmEvent(s,c,'clean',now+1);s={...s,active:finishItem(s.active,'clean',now+1)};
 assert.equal(Object.keys(s.cards).length,0);assert.equal(s.events[0].category,c.category);
 s=finishSession(s,s.active,now+2);assert.equal(warmRecent(s)[0].fen,c.task.fen);
});
test('mirror and reversed-color positions have the same normalized board key',()=>{
 const a='7k/8/8/4n3/2Q5/8/8/K7 w - - 0 1';
 const b='k7/8/8/3n4/5Q2/8/8/7K w - - 0 1';
 const c='k7/8/8/2q5/4N3/8/8/7K b - - 0 1';
 assert.equal(layoutKey(a),layoutKey(b));assert.equal(layoutKey(a),layoutKey(c));
});
test('mine a real legal-playout tactical threat, not a reflected template',()=>{
 const g=new Chess();for(const m of ['e4','e5','Qh5','Nf6'])g.move(m);
 const out=minePosition(g,'defenseScan',1,rng(13));
 assert.ok(out);assert.equal(out.task.source,'legal-playout');assert.equal(out.task.fen,g.fen());
 assert.ok(out.result.answers.h5.ok);assert.deepEqual(out.result,solve(out.task));
});
test('fresh warmup generates validated positions, exact and reflected repeats excluded',()=>{
 const random=rng(283),history=[];
 for(const category of ['defenseScan','retreat','avoidTrade','fork','defenseScan','hanging','safeExchange','blindDefense']){
  const out=generateWarm({category,level:1,density:history.length%2?'medium':'dense',history,random,gameBudget:250});
  const t=out.task;assert.equal(t.category,category);assert.ok(t.generated);assert.ok(t.signature);assert.ok(!history.some(h=>layoutKey(h.fen)===layoutKey(t.fen)));
  assert.ok(!legalFen(Chess,t.fen).isCheck());assert.ok(out.result.answers[t.example].ok);
  assert.deepEqual(out.result,solve(t));assert.ok(Object.values(out.result.answers).some(r=>!r.ok));
  history.push({fen:t.fen,signature:t.signature});
 }
});
test('all remaining warmup categories can produce a fresh validated task',()=>{
 const random=rng(712);for(const category of ALL.filter(c=>!c.startsWith('real')&&!['defenseScan','retreat','avoidTrade','fork','hanging','safeExchange','blindDefense'].includes(c))){
  const {task,result}=generateWarm({category,level:1,density:'sparse',random,gameBudget:0});
  assert.equal(task.category,category);assert.ok(result.answers[task.example]?.ok,category);
  assert.ok(Object.values(result.answers).some(x=>!x.ok),category);
 }
});
