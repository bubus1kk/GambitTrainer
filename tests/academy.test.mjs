import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from '../vendor/chess/chess.mjs';
import {BANK} from '../tactics/real-bank.mjs';
import {geometry,basics,reachable,logic,countLogic,poolFor,endings,validEnding,scoreCategory,uci} from '../academy/model.mjs';
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
test('piece movement and reachable star targets',()=>{assert.equal(geometry('n','e4','f6'),true);assert.equal(geometry('n','e4','e6'),false);assert.equal(geometry('r','e4','e8'),true);assert.equal(geometry('b','e4','h7'),true);assert.equal(geometry('k','e4','g4'),false);for(const type of ['r','b','q','k','n']){const p=basics(type,rng(13));assert.equal(p.stars.length,5);assert.ok(p.stars.every(x=>reachable(type,p.at,x)));assert.equal(new Set(p.stars).size,5)}});
test('logic puzzles are uniquely solvable',()=>{for(const n of [5,6,7]){const p=logic(n,rng(180+n));assert.ok(p,'size '+n);const result=countLogic(p.regions,n);assert.equal(result.total,1);assert.deepEqual(result.solution,p.solution)}});
test('woodpecker pools have no repeated IDs and retain legal solutions',()=>{const p=poolFor(BANK,'all',1000,1000,rng(86));assert.equal(p.length,1000);assert.equal(new Set(p.map(x=>x[0])).size,1000);for(const x of p.slice(0,20)){const g=new Chess(x[1]);for(const u of x[2].split(' '))assert.ok(uci(g,u))}});
test('defensive and draw themed samples come from tagged official bank',()=>{for(const x of poolFor(BANK,'draw',900,50,rng(2)))assert.ok(x[4].includes('defensiveMove')&&x[4].includes('equality'));assert.equal(scoreCategory('win'),1);assert.equal(scoreCategory('loss'),-1);assert.equal(scoreCategory('draw'),0);assert.equal(scoreCategory('cursed-win'),0);assert.equal(scoreCategory('blessed-loss'),0)});
test('endgame catalog includes legal basic mating positions',()=>{for(const x of endings.slice(0,5))assert.ok(validEnding(x[1]),x[0]);assert.ok(endings.filter(x=>{try{return validEnding(x[1])}catch{return false}}).length>=12)});
