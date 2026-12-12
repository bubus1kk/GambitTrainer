import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePgn} from '../review/model.mjs';
import {explainMove} from '../review/presentation.mjs';
const cp=(value,best,pv=[])=>({best,info:{kind:'cp',value,pv}});
function explain(pgn,i,pre,post){const r=parsePgn(pgn),a=[];a[i-1]=pre;a[i]=post;return explainMove(r,a,i)}
test('good moves: center control and development, both colors',()=>{
 const p='[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 1-0';
 assert.match(explain(p,1,cp(0,'e2e4'),cp(20,'e7e5')).reason,/центр/);
 assert.match(explain(p,3,cp(20,'g1f3'),cp(20,'b8c6')).reason,/выводит коня/);
 assert.match(explain(p,4,cp(20,'b8c6'),cp(20,'f1b5')).reason,/выводит коня/);
});
test('bad move: queen capture and legal alternative with material comparison',()=>{
 const p='[SetUp "1"]\n[FEN "3r3k/8/8/8/8/8/3Q4/K7 w - - 0 1"]\n[Result "0-1"]\n\n1. Qd4 Rxd4 0-1';
 const x=explain(p,1,cp(400,'d2d8',['d2d8','h8g7']),cp(-500,'d8d4',['d8d4']));
 assert.match(x.reason,/берёт ферзя на d4/);assert.match(x.alternative,/Лучше Qxd8/);assert.match(x.detail,/9,00/);
});
test('terminal mate and castling are concrete reasons',()=>{
 const p='[Result "0-1"]\n\n1. f3 e5 2. g4 Qh4# 0-1';
 assert.match(explain(p,4,{best:'d8h4',info:{kind:'mate',value:-1}},{best:null,info:{kind:'mate',value:-1}}).reason,/ставит мат/);
 const castle='[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. O-O 1-0';
 assert.match(explain(castle,7,cp(10,'e1g1'),cp(10,'g8f6')).reason,/Рокировка/);
});
test('unanalysed positions and uncertain strategic reasons do not invent facts',()=>{
 const p='[SetUp "1"]\n[FEN "7k/8/8/8/8/8/6R1/K7 w - - 0 1"]\n[Result "1-0"]\n\n1. Ka2 1-0';
 assert.match(explain(p,1,null,null).reason,/после анализа/);
 const x=explain(p,1,cp(500,'a1a2'),cp(500,'h8h7'));assert.match(x.reason,/мотив.*не установлен/);
});
test('invalid engine reply is not presented as a legal move',()=>{
 const p='[Result "1-0"]\n\n1. a3 1-0';
 const x=explain(p,1,cp(100,'e2e4'),cp(-100,'a1a8',['a1a8']));assert.match(x.reason,/не рассчитано/);assert.doesNotMatch(x.reason,/a1a8/);
});

test('quiet pawn move can explain concrete center control even if already defended',()=>{
 const p='[Result "1-0"]\n\n1. e4 c6 1-0';
 assert.match(explain(p,2,cp(20,'c7c6'),cp(20,'d2d4')).reason,/центральное поле d5/);
});

test('saving an attacked piece is explained without inventing a capture',()=>{
 const p='[SetUp "1"]\n[FEN "3r3k/8/8/8/8/8/3Q4/K7 w - - 0 1"]\n[Result "1-0"]\n\n1. Qc2 1-0';
 assert.match(explain(p,1,cp(400,'d2c2'),cp(400,'h8g7')).reason,/d2.*под нападением.*c2/);
});
test('a positive material change is stated only for a legal calculated continuation',()=>{
 const p='[SetUp "1"]\n[FEN "3r3k/8/8/8/8/8/3Q4/K7 w - - 0 1"]\n[Result "1-0"]\n\n1. Qxd8+ Kg7 1-0';
 const x=explain(p,1,cp(400,'d2d8'),cp(900,'h8g7',['h8g7']));
 assert.match(x.reason,/материальный баланс улучшается на 5 пешек/);
});
