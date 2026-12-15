import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from '../vendor/chess/chess.mjs';
import {BANK} from '../tactics/real-bank.mjs';
import {REAL_CATEGORIES} from '../tactics/real-categories.mjs';
import {generateReal} from '../tactics/real-generate.mjs';
import {solve} from '../tactics/rules.mjs';
import {legalFen} from '../engine/position.mjs';
import {layoutKey} from '../tactics/warm-generate.mjs';
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
const play=(g,u)=>g.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});
test('official bank has thousands of distinct puzzles and every imported theme',()=>{
 assert.ok(BANK.length>=9000);assert.equal(new Set(BANK.map(r=>r[0])).size,BANK.length);
 for(const [id,title,tags] of REAL_CATEGORIES){
  const n=BANK.filter(r=>tags.split(' ').every(t=>r[4].split(' ').includes(t))).length;
  assert.ok(n>=50,id+': '+n);
 }
 for(const [id,fen,raw,rating,tags,url] of BANK){
  assert.match(id,/^[a-zA-Z0-9]+$/);assert.ok(rating>=400&&rating<=2200);assert.match(url,/^https:\/\/lichess\.org\//);
  const g=legalFen(Chess,fen),line=raw.split(' ');assert.equal(line.length%2,1);assert.ok(!g.isGameOver());
  for(const u of line)assert.ok(play(g,u));if(tags.split(' ').includes('mate'))assert.ok(g.isCheckmate());
 }
});
test('all themes and levels return original positions, preserve source and follow full legal lines',()=>{
 const random=rng(553),recent=[];
 for(const [category] of REAL_CATEGORIES)for(const level of [1,2,3]){
  const {task,result}=generateReal({bank:BANK,category,level,density:['sparse','medium','dense'][level-1],recent,random});
  assert.equal(task.category,category);assert.equal(task.source,'lichess-cc0');assert.ok(task.sourceUrl.endsWith(task.puzzleId));
  assert.ok(!recent.some(f=>layoutKey(f)===layoutKey(task.fen)));recent.push(task.fen);
  assert.ok(result.answers[task.example]?.ok);
  const g=new Chess(task.fen);
  for(let i=0;i<task.realLine.length;i+=2){
   const remaining=(task.realLine.length-i+1)/2,r=solve(task,g.fen(),remaining);
   assert.ok(r.answers[task.realLine[i]]?.ok);assert.equal(r.valid.find(x=>x.key===task.realLine[i]).line.join(' '),task.realLine.slice(i).join(' '));
   play(g,task.realLine[i]);if(task.realLine[i+1])play(g,task.realLine[i+1]);
  }
 }
});
test('alternate legal mate-in-one solutions are accepted, not just the stored move',()=>{
 const fen='7k/8/5K2/6Q1/8/8/8/8 w - - 0 1',g=new Chess(fen),mates=g.moves({verbose:true}).filter(m=>m.san.endsWith('#'));
 assert.ok(mates.length);
 const line=[mates[0].from+mates[0].to],t={fen,category:'realMate',goal:{moves:1},realLine:line,realTags:['mate','mateIn1']};
 const r=solve(t);assert.equal(r.valid.length,mates.length);
});
