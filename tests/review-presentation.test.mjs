import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePgn} from '../review/model.mjs';
import {moveReview,filteredErrors,nextError,describeMove} from '../review/presentation.mjs';
const record=parsePgn('[Result "0-1"]\n\n1. f3 e5 2. g4 Qh4# 0-1');
const cp=value=>({kind:'cp',value}),mate=value=>({kind:'mate',value});
const results=[{info:cp(0),best:'e2e4'},{info:cp(-55),best:'e7e5'},{info:cp(-60),best:'g1h3'},{info:mate(-1),best:'d8h4'},{info:mate(-1),best:null}];
test('classification and filters use same ply and mover perspective',()=>{
 assert.equal(moveReview(record,results,1).level,'inaccuracy');
 assert.equal(moveReview(record,results,2).level,'best');
 assert.equal(moveReview(record,results,3).symbol,'??');
 assert.equal(moveReview(record,results,0),null);
 assert.equal(moveReview(record,results.slice(0,2),3),null);
 assert.deepEqual(filteredErrors(record,results,'w').map(e=>e.ply),[1,3]);
 assert.deepEqual(filteredErrors(record,results,'w','blunder').map(e=>e.ply),[3]);
 assert.equal(filteredErrors(record,results,'b').length,0);
});
test('strict error navigation and explanation',()=>{
 const e=filteredErrors(record,results,null);
 assert.equal(nextError(e,0,1),1);assert.equal(nextError(e,1,1),3);assert.equal(nextError(e,3,1),null);assert.equal(nextError(e,3,-1),1);assert.equal(nextError(e,1,-1),null);
 assert.match(describeMove(record,results,3),/форсированный мат/);
 assert.match(describeMove(record,results,1),/0,55/);
 assert.match(describeMove(record,results,2),/рекомендацией/);
});
