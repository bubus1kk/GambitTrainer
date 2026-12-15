import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
 const b=await type.launch({headless:true});try{
  const p=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[];
  p.on('pageerror',e=>errors.push(e.stack||e.message));
  await p.goto('http://127.0.0.1:8765/release-981.html');
  const tab=async t=>p.locator('#gTabs button[data-tab="'+t+'"]').evaluate(el=>el.click());
  const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('gambit-training-v83')));
  const ready=async()=>{await p.locator('#taBoard[data-state=ready]').waitFor({timeout:35000});await p.waitForFunction(()=>!!JSON.parse(localStorage.getItem('gambit-training-v83'))?.active?.current?.task)};
  const solved=()=>p.locator('#taBoard[data-state=solved]').waitFor({timeout:35000});
  const click=async s=>p.locator('#taBoard [data-pos="'+s+'"]').click();
  await p.locator('#gambit2[data-ui=ready]').waitFor();await tab('train');await p.locator('#gBoard .sq').first().waitFor();
  const old=await p.evaluate(()=>localStorage.getItem('gambit-academy-v2'));
  await tab('training');
  assert.equal(await p.locator('#trCategories .tr-cat').count(),40);
  assert.equal(await p.locator('#trDue').textContent(),'34');
  assert.equal(await p.locator('#trAccuracy').textContent(),'Нет данных');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await p.locator('#trStart').click();await ready();
  let s=await state(),t=s.active.current.task;assert.ok(t.generated);assert.ok(t.signature);
  assert.equal(await p.locator('#taNext').isDisabled(),true);assert.equal(await p.locator('#taCategory').isDisabled(),true);
  if(['threat','defenseScan'].includes(t.category))await click(t.example);
  else {const line=t.realLine||[t.example];for(let i=0;i<line.length;i+=2){const u=line[i];if(i)await ready();await click(u.slice(0,2));await click(u.slice(2,4));if(u.length===5)await p.locator('#taPromotion button[value='+u[4]+']').click()}}
  await solved();
  s=await state();assert.equal(s.active.items.length,1);assert.equal(s.active.items[0].outcome,'clean');assert.equal(Object.keys(s.cards).length,0);
  assert.match(await p.locator('#trWarmCount').textContent(),/Задач: 1/);
  await p.locator('#trWarmNext').click();await ready();
  await p.locator('#taHint').click();
  await p.locator('#trWarmNext').click();await ready();
  s=await state();assert.equal(s.active.items.length,2);assert.equal(s.active.items[1].outcome,'skip');
  assert.notEqual(s.active.items[0].fen,s.active.items[1].fen);
  const current=s.active.current.id,fen=s.active.current.task.fen;
  await p.locator('#taHint').click();assert.equal((await state()).active.current.assisted,true);
  await p.locator('#trWarmPause').click();assert.equal(await p.locator('#gTraining').isVisible(),true);assert.equal(await p.locator('#taCategory').isDisabled(),false);
  s=await state();const elapsed=s.active.elapsedMs;
  await p.reload();await p.locator('#gambit2[data-ui=ready]').waitFor();await tab('training');
  assert.equal(await p.locator('#trStart').isDisabled(),true);assert.equal((await state()).active.elapsedMs,elapsed);
  await p.locator('#trResume').click();await ready();
  s=await state();assert.equal(s.active.current.id,current);assert.equal(s.active.current.task.fen,fen);assert.equal(s.active.current.assisted,true);
  for(let i=0;i<3;i++){await p.locator('#trWarmNext').click();await ready()}
  s=await state();assert.equal(s.active.items.length,5);assert.equal(new Set(s.active.items.map(x=>x.category)).size,5);assert.equal(new Set(s.active.items.map(x=>x.fen)).size,5);
  await tab('review');assert.equal(await p.locator('#taNext').isDisabled(),false);
  await tab('training');await p.locator('#trEnd').click();
  s=await state();assert.equal(s.active,null);assert.equal(s.sessions.length,1);assert.equal(s.sessions[0].items.length,5);
  assert.equal(await p.locator('#trSessions').textContent(),'1');assert.match(await p.locator('#trHistory').textContent(),/пропущено 4/);
  assert.equal(await p.locator('#trAccuracy').textContent(),'20% (5)');assert.equal(await p.locator('#trChart .tr-day').count(),14);
  await p.locator('#trPractice').click();await p.locator('#taBoard[data-state=ready]').waitFor({timeout:35000});
  assert.ok(await p.locator('#taSelect').inputValue());assert.equal(await p.locator('#taNext').isDisabled(),false);
  await tab('training');await p.setViewportSize({width:1440,height:900});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.equal(await p.evaluate(()=>localStorage.getItem('gambit-academy-v2')),old);assert.deepEqual(errors,[]);
  console.log(name,'generated warmup, diverse categories, history, pause/reload and separate fixed repetition passed');
 }finally{await b.close()}
}
