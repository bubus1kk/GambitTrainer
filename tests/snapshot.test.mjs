import test from 'node:test';
import assert from 'node:assert/strict';
import {snapshot,restore,readActive,ACTIVE_KEY} from '../play/snapshot.mjs';
import {startingPosition,createClock,startClock,play} from '../play/model.mjs';
function match(){
 const g=startingPosition(),initialFen=g.fen();play(g,'e2e4');play(g,'e7e5');
 return {game:g,initialFen,player:'w',level:'easy',control:'600+0',mode:'teach',clock:startClock(createClock('600+0'),'w',100),times:[2000],title:'Training',end:null};
}
test('snapshot saves elapsed time, moves and resumes paused without wall-clock drift',()=>{
 const m=match(),s=snapshot(m,1100),r=restore(s);
 assert.equal(s.clock.w,599000);assert.equal(s.clock.since,null);assert.equal(s.clock.spent,1000);
 assert.equal(r.game.fen(),m.game.fen());assert.deepEqual(r.game.history(),['e4','e5']);assert.equal(r.paused,true);assert.equal(r.last,'e7e5');
 assert.equal(readActive({getItem:k=>{assert.equal(k,ACTIVE_KEY);return JSON.stringify(s)}}).game.fen(),m.game.fen());
 assert.equal(m.clock.since,100);
});
test('reject corrupt snapshots and illegal histories',()=>{
 const s=snapshot(match(),1100);
 for(const x of [{...s,version:0},{...s,moves:['e2e5']},{...s,level:'__proto__'},{...s,clock:{...s.clock,w:-1}},{...s,clock:{...s.clock,side:'b'}},{...s,clock:{...s.clock,since:123}}])assert.throws(()=>restore(x));
 assert.equal(readActive({getItem:()=>'{'}),null);
 assert.equal(snapshot({...match(),end:{result:'1-0'}},1100),null);
});
test('untimed and increment clocks survive persistence',()=>{
 const m=match();m.control='none';m.clock=startClock(createClock('none'),'w',100);assert.equal(restore(snapshot(m,1100)).clock.w,null);
 m.control='900+10';m.clock=startClock(createClock('900+10'),'w',100);assert.equal(restore(snapshot(m,1100)).clock.increment,10000);
});
