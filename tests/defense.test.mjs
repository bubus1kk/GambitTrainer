import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from '../vendor/chess/chess.mjs';
import {generate} from '../tactics/generate.mjs';
import {DEFENSE_CATEGORIES} from '../tactics/data.mjs';
import {solve,make,worstCapture,defenseThreats,VALUES} from '../tactics/rules.mjs';
import {legalFen} from '../engine/position.mjs';
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
test('a retreat must not expose a different valuable piece',()=>{
 const t={category:'retreat',fen:'3r3k/8/8/8/3N4/8/8/K2Q4 w - - 0 1',goal:{piece:'d4'}};
 const r=solve(t);assert.equal(r.answers.d4f5.ok,false);assert.equal(r.answers.d4f5.line[1],'d8d1');
});
test('local exchange loss is rejected; cheap capture is accepted',()=>{
 const t={category:'safeExchange',fen:'7k/5n2/8/4p3/3P4/8/4Q3/K7 w - - 0 1',goal:{target:'e5'}};
 const r=solve(t);assert.equal(r.answers.e2e5.ok,false);assert.equal(r.answers.d4e5.ok,true);
 assert.ok(r.answers.e2e5.line.length>1);
});
test('moving a defender can expose a currently defended piece',()=>{
 const t={category:'keepGuard',fen:'3r3k/8/8/8/3N4/4B3/8/K7 w - - 0 1',goal:{piece:'d4',defender:'e3'}};
 const r=solve(t);assert.equal(r.answers.e3f4.ok,false);assert.equal(r.answers.e3f2.ok,true);
});
for(const [category] of DEFENSE_CATEGORIES)test('generated '+category+' at all levels, distinct, with verified answers',()=>{
 const random=rng(1266),recent=[];
 for(const level of [1,2,3])for(let i=0;i<2;i++){
  const {task,result}=generate({category,level:String(level),recent,random,attempts:300});
  assert.equal(task.level,level);assert.equal(task.category,category);assert.ok(!recent.includes(task.fen));recent.push(task.fen);
  assert.ok(result.answers[task.example]?.ok);assert.ok(Object.values(result.answers).some(r=>!r.ok));
  const g=legalFen(Chess,task.fen);assert.equal(g.isCheck(),false);
  for(const v of result.valid){
   const f=task.fen.split(' ');if(category==='defenseScan')f[1]=f[1]==='w'?'b':'w';
   const line=new Chess(f.join(' '));for(const u of v.line)assert.ok(make(line,u));
   if(category==='defenseScan'){assert.ok(defenseThreats(g).some(t=>t.square===v.key));continue}
   const position=new Chess(task.fen),m=make(position,v.key),reply=worstCapture(position);
   assert.ok(!reply.mate);
   const gain=(VALUES[m.captured]||0)+(m.promotion?VALUES[m.promotion]-1:0);
   assert.ok(reply.gain<=((category==='avoidTrade'||category==='safeExchange')?gain:0));
  }
 }
});
