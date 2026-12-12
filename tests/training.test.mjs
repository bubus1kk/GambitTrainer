import test from 'node:test';
import assert from 'node:assert/strict';
import {TASKS} from '../tactics/data.mjs';
import {DAY,KEY,BASE,empty,read,cardFor,applyEvent,stats,weights,recommend,pickWarm,startSession,activeElapsed,pauseSession,finishItem,finishSession,daily,groupOf} from '../training/model.mjs';
const now=Date.UTC(2026,11,12,12);
const event=(state,id,kind,pure=false,at=now,legacy={})=>applyEvent(state,{id,kind,pure,at},legacy);

test('legacy migration is read-only and does not invent attempts',()=>{
  const legacy={'defense-1':{solved:true,pure:true,lastAt:now-2*DAY,attempts:5,wrong:2},'safe-1':{solved:true,pure:true,review:true,lastAt:now}};
  const original=JSON.stringify(legacy),s=empty();
  assert.equal(cardFor(s,'defense-1',legacy).due,now-DAY);
  assert.equal(cardFor(s,'safe-1',legacy).dirty,true);
  const rows=stats(TASKS,s,legacy,now);
  assert.equal(rows.defense.solved,1);assert.equal(rows.defense.wrong,2);assert.equal(rows.defense.rate,null);
  assert.deepEqual(s.events,[]);assert.equal(JSON.stringify(legacy),original);
});
test('spaced repetition intervals and dirty reset',()=>{
  let s=empty();
  for(const [i,d] of [1,3,7,14,30,30].entries()){
    const at=now+i*DAY;s=event(s,'defense-1','solved',true,at);
    assert.equal(cardFor(s,'defense-1').due,at+d*DAY);
  }
  s=event(s,'defense-1','hint',false,now+8*DAY);
  assert.equal(cardFor(s,'defense-1').streak,0);assert.equal(cardFor(s,'defense-1').dirty,true);assert.equal(s.events.length,6);
  s=event(s,'defense-1','solved',false,now+8*DAY);
  assert.equal(cardFor(s,'defense-1').due,now+8*DAY);assert.equal(s.events.at(-1).outcome,'assisted');
  s=event(s,'defense-1','wrong');assert.equal(cardFor(s,'defense-1').due,now);
  s=event(s,'defense-1','solved',true,now+9*DAY);assert.equal(cardFor(s,'defense-1').due,now+10*DAY);
});
test('difficulty changes with sample and weakness, not old pure flag',()=>{
  let s=empty();let rows=stats(TASKS,s,{},now);
  assert.deepEqual(Object.fromEntries(Object.entries(weights(rows)).map(([k,v])=>[k,Math.round(v)])),BASE);
  for(let i=0;i<5;i++)s=event(s,'mate-1a','solved',true,now+i);
  for(let i=0;i<3;i++)s=event(s,'defense-1','solved',false,now+i);
  rows=stats(TASKS,s,{},now+10);
  assert.equal(rows.mate.targetLevel,3);assert.equal(rows.defense.weak,true);
  const w=weights(rows);assert.ok(w.defense>30);assert.ok(Math.abs(Object.values(w).reduce((a,b)=>a+b,0)-100)<1e-8);
  s=event(s,'mate-1a','skip');rows=stats(TASKS,s,{},now+11);assert.equal(rows.mate.targetLevel,1);
});
test('priority chooses failed card before an unfamiliar easy task',()=>{
  let s=empty();s=event(s,'fork-2','wrong');assert.equal(recommend(TASKS,s,{},now).id,'fork-2');
});
test('warmup initial ordering, unseen pool and fair cycling',()=>{
  const state=empty(),s=startSession(10,now),ids=[],groups=[];
  let session=s;
  for(let i=0;i<14;i++){const t=pickWarm(TASKS,state,{},session,now);assert.ok(t);ids.push(t.id);groups.push(groupOf(t.category));session=finishItem({...session,current:{id:t.id,outcome:null}},'clean',now+i)}
  assert.equal(new Set(ids).size,14);assert.deepEqual(groups.slice(0,5),['defense','safeCapture','pin','preventMate','defense']);
  const t=pickWarm(TASKS,state,{},session,now);assert.ok(t);assert.notEqual(t.id,ids.at(-1));assert.ok(groupOf(t.category));
});
test('active duration pauses, clamps and records item only once',()=>{
  let s=startSession(15,now);
  assert.equal(s.targetMs,900000);assert.equal(activeElapsed(s,now,now+1000),1000);
  s=pauseSession(s,now,now+60000);assert.equal(activeElapsed(s,null,now+DAY),60000);
  s={...s,current:{id:'defense-1',outcome:null}};
  s=finishItem(s,'clean',now);const again=finishItem(s,'skip',now+1);assert.equal(again.items.length,1);assert.equal(again.items[0].outcome,'clean');
  s=pauseSession(s,now+DAY,now+DAY+900000);assert.equal(s.elapsedMs,900000);
  const result=finishSession(empty(),s,now+DAY);assert.equal(result.active,null);assert.equal(result.sessions.length,1);
});
test('local history, skipped task, storage recovery',()=>{
  let s=event(empty(),'defense-1','skip');s=event(s,'defense-1','solved',true,now+1);
  const rows=daily(s.events,now+1000);assert.equal(rows.length,14);assert.deepEqual([rows.at(-1).clean,rows.at(-1).other],[1,1]);
  s={...s,active:startSession(10,now)};
  assert.deepEqual(read({getItem:k=>{assert.equal(k,KEY);return JSON.stringify(s)}}),s);
  assert.equal(read({getItem:()=>JSON.stringify({...s,active:{bad:true}})}).active,null);
  assert.deepEqual(read({getItem:()=>'{'}),empty());
});
