import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from '../vendor/chess/chess.mjs';
import {generate} from '../tactics/generate.mjs';
import {pieceCount,densityTarget} from '../tactics/position-variety.mjs';
import {legalFen} from '../engine/position.mjs';
import {solve} from '../tactics/rules.mjs';
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
test('density preference alternates independently of difficulty',()=>{
 assert.ok(densityTarget('dense',[],()=>.1)>=24);
 assert.ok(densityTarget('sparse',[],()=>.1)<=10);
 assert.ok(densityTarget('auto',['8/8/8/8/8/8/8/K6k w - - 0 1'],()=>.1)>=12);
});
test('dense and sparse positions retain verified solutions',()=>{
 for(const category of ['fork','defenseScan','safeCapture','blindDefense']){
  const random=rng(426),recent=[],counts=[];
  for(const density of ['sparse','dense','medium']){
   const {task,result}=generate({category,level:'1',density,random,recent,attempts:150});
   const g=legalFen(Chess,task.fen);assert.ok(!g.isCheck());assert.ok(!recent.includes(task.fen));recent.push(task.fen);
   assert.ok(result.answers[task.example]?.ok);assert.deepEqual(result,solve(task));counts.push(pieceCount(task.fen));
   for(const color of ['w','b']){const p=g.board().flat().filter(x=>x?.color===color);assert.ok(p.length<=16);assert.ok(p.filter(x=>x.type==='p').length<=8)}
  }
  assert.ok(counts[1]>counts[0],category+': '+counts.join(','));
 }
});
test('near-full board generation at easy level',()=>{
 const random=rng(91);let max=0;
 for(let i=0;i<4;i++){const {task}=generate({category:'defenseScan',level:'1',density:'dense',random});max=Math.max(max,pieceCount(task.fen))}
 assert.ok(max>=24,'max '+max);
});
