import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
 const b=await type.launch({headless:true});
 try{
  const p=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[];
  p.on('pageerror',e=>errors.push(e.stack||e.message));
  await p.goto('http://127.0.0.1:8765/');
  const tab=t=>p.locator('#gTabs [data-tab="'+t+'"]').evaluate(el=>el.click()),state=s=>p.locator('#plBoard[data-state="'+s+'"]').waitFor({timeout:45000});
  const move=async u=>{for(const s of [u.slice(0,2),u.slice(2,4)])await p.locator('#plBoard [data-pos="'+s+'"]').click()};
  const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('gambit-play-active-v84')||'null'));
  await p.locator('#gambit2[data-ui=ready]').waitFor();await p.locator('#gTabs [data-tab=train]').evaluate(el=>el.click());await p.locator('#gBoard .sq').first().waitFor();
  await tab('review');await p.locator('#rvUser').fill('custom-user');await tab('play');
  // Validate all existing gambit positions using the actual event bridge.
  const openings=await p.evaluate(async()=>{
    const root=document.querySelector('#gambit2'),{startingPosition}=await import('/play/model.mjs');let rows;
    root.addEventListener('gambit:tab',e=>rows=e.detail.openings,{once:true});root.querySelector('[data-tab=play]').click();
    return rows.map(o=>({name:o.name,fen:startingPosition({opening:o}).fen()}));
  });assert.equal(openings.length,12);assert.equal(new Set(openings.map(o=>o.fen)).size,12);
  await p.locator('#plLevel').selectOption('easy');await p.locator('#plStart').click();await state('human');
  await move('e2e4');await p.waitForFunction(()=>document.querySelector('#plBoard').dataset.state==='human'&&document.querySelector('#plMoves').textContent.trim().split(/\s+/).length===2,{},{timeout:45000});
  await p.locator('#plPause').click();await state('paused');const before=await saved(),clock=await p.locator('#plMeClock').textContent();
  assert.equal(before.moves.length,2);assert.equal(before.clock.since,null);
  await p.reload();await p.locator('#gambit2[data-ui=ready]').waitFor();await tab('play');await state('paused');
  assert.equal(await p.locator('#plMeClock').textContent(),clock);
  assert.deepEqual((await saved()).moves,before.moves);
  await p.waitForTimeout(1100);assert.equal(await p.locator('#plMeClock').textContent(),clock);
  await p.locator('#plPause').click();await state('human');await p.locator('#plResign').click();await state('ended');
  assert.equal(await saved(),null);
  // Preserve the actual account field during local PGN handoff.
  await tab('review');await p.locator('#rvUser').fill('custom-user');await tab('play');
  await p.locator('#plReview').click();assert.equal(await p.locator('#rvUser').inputValue(),'custom-user');
  assert.match(await p.locator('#rvMeta').textContent(),/GambitPlayer/);
  await tab('play');await p.locator('#plSetup > summary').click();await p.locator('#plOpening').selectOption('fen');await p.locator('#plFen').fill('7k/P7/8/8/8/8/8/7K w - - 0 1');
  await p.locator('#plTime').selectOption('none');await p.locator('#plStart').click();await state('human');
  await move('a7a8');await p.locator('#plPromo button[value=n]').click();await state('ended');
  assert.match(await p.locator('#plResult').textContent(),/1\/2-1\/2.*Недостаточно/);assert.equal(await saved(),null);
  // Seed a legal paused clock with 0.8 seconds left, then verify actual timeout.
  await p.evaluate(async()=>{
    const {snapshot,ACTIVE_KEY}=await import('/play/snapshot.mjs'),{startingPosition,createClock}=await import('/play/model.mjs');
    const g=startingPosition(),clock=createClock('600+0');clock.w=800;
    localStorage.setItem(ACTIVE_KEY,JSON.stringify(snapshot({game:g,initialFen:g.fen(),player:'w',level:'easy',control:'600+0',mode:'solo',clock,times:[],title:'Timeout'},0)));
  });
  await p.reload();await p.locator('#gambit2[data-ui=ready]').waitFor();await tab('play');await state('paused');await p.locator('#plPause').click();await state('ended');
  assert.match(await p.locator('#plResult').textContent(),/0-1.*Время истекло/);assert.equal(await saved(),null);
  assert.deepEqual(errors,[]);console.log(name,'acceptance: 12 starts, checkpoint, paused reload, account isolation, promotion and timeout passed');
 }finally{await b.close()}
}
