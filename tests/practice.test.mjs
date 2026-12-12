import test from 'node:test';
import assert from 'node:assert/strict';
import {generate} from '../tactics/generate.mjs';
import {TASKS,CATEGORIES} from '../tactics/data.mjs';
import {legalFen} from '../engine/position.mjs';
import {Chess} from '../vendor/chess/chess.mjs';
import {hasInitialThreat} from '../tactics/rules.mjs';
import {generatedEvent,totals,readGenerated} from '../tactics/generated-progress.mjs';
import {assess,tacticalRisk} from '../play/coach.mjs';
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
test('generated positions: all 15 categories, legal and verified, not fixed FENs',()=>{
 const recent=[],random=rng(731);
 for(const [category] of CATEGORIES){
  const {task,result}=generate({category,level:'1',recent,random,attempts:80});
  assert.equal(task.category,category);assert.equal(task.level,1);assert.ok(result.valid.length);assert.ok(result.answers[task.example]?.ok);
  assert.ok(!TASKS.some(t=>t.fen===task.fen));assert.ok(!recent.includes(task.fen));assert.ok(hasInitialThreat(task));assert.ok(!legalFen(Chess,task.fen).isGameOver());recent.push(task.fen);
 }
});
test('new mate positions do not repeat recent FEN, and every answer is a mate',()=>{
 const random=rng(29),recent=[];
 for(let i=0;i<8;i++){const {task,result}=generate({category:'mate',level:'1',recent,random});assert.ok(!recent.includes(task.fen));recent.push(task.fen);for(const r of result.valid){const g=new Chess(task.fen);g.move({from:r.key.slice(0,2),to:r.key.slice(2,4),promotion:r.key[4]});assert.ok(g.isCheckmate())}}
});
test('generated stats are separate from fixed progress',()=>{
 let s=readGenerated(null);s=generatedEvent(s,'mate','wrong');s=generatedEvent(s,'mate','solved',true);assert.deepEqual(totals(s),{solved:1,pure:1});assert.equal(s.counts.mate.wrong,1);
});
test('coach identifies a hanging queen and recommends alternative without forcing the move',()=>{
 const fen='3r3k/8/8/8/8/8/3Q4/K7 w - - 0 1',u='d2d4';
 const risk=tacticalRisk(fen,u);assert.equal(risk.piece,'q');assert.equal(risk.gain,9);
 const w=assess({fen,u,color:'w',before:{best:'d2d8',info:{kind:'cp',value:400}},after:{best:'d8d4',info:{kind:'cp',value:-500,pv:['d8d4']}}});
 assert.equal(w.severity,'Зевок');assert.equal(w.best,'d2d8');assert.match(w.reason,/ферзя/);assert.equal(assess({fen,u,color:'w',before:{info:{kind:'cp',value:50}},after:{info:{kind:'cp',value:10}}}),null);
});

test('mate wrong answer gives concrete defense or missing check',async()=>{
 const {solve}=await import('../tactics/rules.mjs');
 const t=TASKS.find(x=>x.id==='mate-1b'),r=solve(t);
 assert.ok(Object.values(r.answers).some(x=>!x.ok&&/не даёт шах/.test(x.reason)));
 assert.ok(Object.values(r.answers).some(x=>!x.ok&&x.line?.length===2&&/Ответ соперника/.test(x.reason)));
});
test('generate a verified mate in two and a verified mate in three',()=>{
 for(const level of ['2','3']){
  const {task,result}=generate({category:'mate',level,random:rng(19+Number(level)),attempts:20});
  assert.equal(task.goal.moves,+level);assert.ok(result.valid.every(x=>x.line.length===2*Number(level)-1));
 }
});
