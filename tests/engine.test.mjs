import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from '../vendor/chess/chess.mjs';
import {parseInfo,UciEngine} from '../engine/uci.mjs';
import {legalFen,terminal,pvSan,positionMap,evaluation,moveUci} from '../engine/position.mjs';

test('initial position and illegal move',()=>{const g=new Chess();assert.equal(g.moves().length,20);assert.throws(()=>g.move('e5'));assert.equal(positionMap(g).e1,'wK')});
test('castling and en passant',()=>{const a=new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');a.move('O-O');assert.equal(a.get('f1').type,'r');a.move('O-O-O');assert.equal(a.get('d8').type,'r');const b=new Chess();for(const m of ['e4','a6','e5','d5','exd6'])b.move(m);assert.equal(b.get('d5'),undefined);assert.equal(b.get('d6').type,'p')});
test('all four promotions',()=>{for(const promotion of ['q','r','b','n']){const g=new Chess('7k/P7/8/8/8/8/8/7K w - - 0 1');const m=g.move({from:'a7',to:'a8',promotion});assert.equal(g.get('a8').type,promotion);assert.equal(moveUci(m),'a7a8'+promotion)}});
test('mate, stalemate, material, repetition and 50 moves',()=>{const g=new Chess();for(const m of ['f3','e5','g4','Qh4#'])g.move(m);assert.match(terminal(g),/Мат/);assert.match(terminal(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')),/Пат/);assert.match(terminal(new Chess('7k/8/8/8/8/8/8/K7 w - - 0 1')),/материала/);const r=new Chess();for(let i=0;i<2;i++)for(const m of ['Nf3','Nf6','Ng1','Ng8'])r.move(m);assert.match(terminal(r),/повторение/);assert.match(terminal(new Chess('7k/8/8/8/8/8/R7/K7 w - - 100 51')),/50/)});
test('FEN rejection and notation',()=>{assert.throws(()=>legalFen(Chess,'x'));assert.throws(()=>legalFen(Chess,'8/8/8/8/8/8/4k3/4K3 w - - 0 1'));assert.throws(()=>legalFen(Chess,'4k3/8/8/8/8/8/8/4K3 w K - 0 1'));assert.equal(pvSan(Chess,new Chess().fen(),['e2e4','e7e5','g1f3']),'e4 e5 Nf3')});
test('score perspective and bound rejection',()=>{assert.equal(parseInfo('info depth 10 score cp 100 pv e2e4','b').value,-100);assert.equal(parseInfo('info depth 10 score mate -3 pv e2e4','b').value,3);assert.equal(parseInfo('info depth 10 score cp 5 lowerbound pv e2e4','w'),null);assert.equal(evaluation({kind:'cp',value:0}).white,50)});
class FakeWorker {
  constructor(){this.sent=[];this.dead=false}
  postMessage(m){this.sent.push(m)}
  emit(data){this.onmessage?.({data})}
  terminate(){this.dead=true}
}
test('UCI handshake, cancellation and stale messages',async()=>{
  const workers=[];const e=new UciEngine(()=>{const w=new FakeWorker();workers.push(w);return w});
  const args={fen:new Chess().fen(),turn:'w',budget:'quick'};
  const a=e.analyze(args);const w=workers[0];assert.deepEqual(w.sent,['uci']);w.emit('uciok');w.emit('readyok');assert.ok(w.sent.includes('go depth 8 movetime 300'));
  const rejected=assert.rejects(a,{name:'AbortError'});const b=e.analyze(args);await rejected;assert.equal(w.dead,true);
  w.emit('bestmove e2e4');const v=workers[1];v.emit('uciok');v.emit('readyok');v.emit('info depth 8 score cp 25 pv d2d4 d7d5');v.emit('bestmove d2d4');
  assert.equal((await b).best,'d2d4');e.dispose();
});
test('worker load error is surfaced and allows retry',async()=>{const workers=[];const e=new UciEngine(()=>{const w=new FakeWorker();workers.push(w);return w});const p=e.analyze({fen:new Chess().fen(),turn:'w'});workers[0].onerror({preventDefault(){}});await assert.rejects(p,/загрузить Stockfish/);assert.equal(workers[0].dead,true)});
