import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from '../vendor/chess/chess.mjs';
import {LEVELS,startingPosition,createClock,startClock,remaining,pauseClock,completeClock,resultOf,flagResult,chooseMove,completedPgn,outcome,acceleration,lossStreak,archiveOutcomes,archiveTimes,play} from '../play/model.mjs';
import {parsePgn} from '../review/model.mjs';
import {KEY,empty,read} from '../play/storage.mjs';
import {UciEngine} from '../engine/uci.mjs';
test('standard, gambit, FEN and legal move validation',()=>{
 const g=startingPosition({opening:{moves:['e2e4','e7e5','f2f4','e5f4']}});assert.equal(g.turn(),'w');assert.equal(g.get('f4').color,'b');assert.equal(g.history().length,0);
 assert.throws(()=>startingPosition({opening:{moves:['e2e5']}}));assert.throws(()=>startingPosition({fen:'invalid'}));
 assert.equal(startingPosition().moves().length,20);
});
test('clock monotonic time, pause, increment, flag and untimed decision timing',()=>{
 let c=createClock('900+10');c=startClock(c,'w',100);assert.equal(remaining(c,'w',1100),899000);assert.equal(remaining(c,'b',1100),900000);
 c=pauseClock(c,1100);assert.equal(remaining(c,'w',100000),899000);
 c=startClock(c,'w',200000);let r=completeClock(c,202000);assert.equal(r.spent,3000);assert.equal(r.clock.w,907000);assert.equal(r.flag,false);
 c=startClock(createClock('300+0'),'b',0);r=completeClock(c,300001);assert.equal(r.flag,true);assert.equal(r.clock.b,0);
 c=startClock(createClock('none'),'w',0);r=completeClock(c,5000);assert.equal(r.flag,false);assert.equal(r.clock.w,null);assert.equal(r.spent,5000);
});
test('mate, stalemate, repetition, timeout and bare king',()=>{
 const g=new Chess();for(const m of ['f3','e5','g4','Qh4#'])g.move(m);assert.equal(resultOf(g).result,'0-1');
 assert.equal(resultOf(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')).reason,'Пат');
 const repeat=new Chess();for(let i=0;i<2;i++)for(const u of ['g1f3','g8f6','f3g1','f6g8'])play(repeat,u);assert.equal(resultOf(repeat).reason,'Троекратное повторение');
 assert.equal(flagResult(new Chess(),'w').result,'0-1');
 assert.equal(flagResult(new Chess('7k/8/8/8/8/8/R7/K7 w - - 0 1'),'w').result,'1/2-1/2');
});
test('beginner choice is legal, other levels respect engine answer',()=>{
 const g=new Chess();assert.equal(chooseMove(g,'e2e4','easy',()=>0),'e2e4');assert.equal(chooseMove(g,'e2e4','starter',()=>.9),'e2e4');
 const random=chooseMove(g,'e2e4','starter',()=>0);assert.ok(g.moves({verbose:true}).some(m=>m.from+m.to===random));assert.throws(()=>chooseMove(g,'e2e5','starter'));
 assert.equal(LEVELS.strong.skill,20);
});
test('completed PGN from FEN roundtrips through review',()=>{
 const g=startingPosition({fen:'7k/8/5KQ1/8/8/8/8/8 w - - 0 1'});g.move('Qg7#');
 const pgn=completedPgn(g,'w','1-0','Мат'),r=parsePgn(pgn);
 assert.equal(r.result,'1-0');assert.equal(r.white,'GambitPlayer');assert.equal(r.moves[0].san,'Qg7#');assert.equal(r.initialFen,'7k/8/5KQ1/8/8/8/8/8 w - - 0 1');
 assert.throws(()=>completedPgn(g,'w','*',''));assert.equal(outcome('0-1','b'),'win');
});
test('anti-tilt thresholds and archive result filtering',()=>{
 assert.equal(lossStreak([{outcome:'loss'},{outcome:'loss'},{outcome:'draw'},{outcome:'loss'}]),2);
 assert.equal(acceleration([8000,7000,6000,1000,2000,1500]).fast,true);assert.equal(acceleration([8000,7000,1000,1000,1000]).fast,false);assert.equal(acceleration([1000,1000,1000,100,100,100]).fast,false);
 const row={rules:'chess',rated:true,time_class:'rapid',end_time:100,url:'x',white:{username:'ME',result:'resigned'},black:{username:'Other',result:'win'}};
 const a=archiveOutcomes([row,{...row,rated:false},{...row,time_class:'blitz'}],'me');assert.equal(a.length,1);assert.equal(a[0].outcome,'loss');
 const pgn='[White "ME"]\n[Black "Other"]\n[Result "1-0"]\n\n1. e4 {[%clk 0:09:52]} e5 {[%clk 0:09:59]} 2. Nf3 {[%clk 0:09:45]} Nc6 3. Bb5 {[%clk 0:09:44]} 1-0';
 assert.deepEqual(archiveTimes({time_control:'600',pgn},'me'),[8000,7000,1000]);assert.deepEqual(archiveTimes({time_control:'600+5',pgn},'me'),[]);
});
test('storage has independent sources and malformed JSON fallback',()=>{
 const a={...empty(),manual:[{outcome:'loss',at:10}],source:'archive'};assert.deepEqual(read({getItem:k=>{assert.equal(k,KEY);return JSON.stringify(a)}}),a);assert.deepEqual(read({getItem:()=>'{'}),empty());
});
test('UCI skill option applied on each search and default restored',async()=>{
 const worker={sent:[],postMessage(m){this.sent.push(m)},terminate(){}};const e=new UciEngine(()=>worker),args={fen:new Chess().fen(),turn:'w'};
 const first=e.analyze({...args,skill:0});worker.onmessage({data:'uciok'});worker.onmessage({data:'readyok'});assert.ok(worker.sent.includes('setoption name Skill Level value 0'));worker.onmessage({data:'bestmove e2e4'});await first;
 const second=e.analyze(args);assert.ok(worker.sent.includes('setoption name Skill Level value 20'));worker.onmessage({data:'bestmove d2d4'});assert.equal((await second).best,'d2d4');e.dispose();
});
