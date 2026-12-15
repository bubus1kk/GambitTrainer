import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
 const b=await type.launch({headless:true});try{
  const p=await b.newPage({viewport:{width:393,height:852},reducedMotion:'reduce'}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:8765/release-980.html');await p.locator('#gambit2[data-ui=ready]').waitFor();
  await p.locator('#uiNav [data-route=learnHub]').click();
  await p.locator('#gLearnHub [data-route=practiceDefense]').click();
  const ready=()=>p.locator('#taBoard[data-state=ready]').waitFor({timeout:35000});
  await p.waitForFunction(()=>document.querySelector('#taCategory').value==='defenseMix');
  await ready();
  assert.equal(await p.locator('#taCategory').inputValue(),'defenseMix');
  await p.locator('#uiTacticFilters').evaluate(el=>el.open=true);
  for(const category of ['defenseScan','retreat','guard','counterCapture','escapeFork','keepGuard','avoidTrade','safeExchange','blindDefense']){
   await p.locator('#taCategory').selectOption(category);await ready();
   assert.equal(await p.locator('#taBoard .sq').count(),64);
   assert.equal(await p.locator('#taContinuous').isDisabled(),true);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  await p.locator('#taCategory').selectOption('defenseScan');await ready();
  const fen=await p.evaluate(()=>JSON.parse(localStorage.getItem('gambit-generated-v91')).recent.at(-1));
  const square=await p.evaluate(async fen=>{const {solve}=await import('/tactics/rules.mjs?v=980');return solve({category:'defenseScan',fen,goal:{}}).valid[0].key},fen);
  await p.locator('#taBoard [data-pos='+square+']').click();
  await p.locator('#taBoard[data-state=solved]').waitFor();
  assert.ok(await p.evaluate(()=>JSON.parse(localStorage.getItem('gambit-generated-v91')).counts.defenseScan.solved>=1));
  await p.waitForTimeout(2600);assert.equal(await p.locator('#taBoard').getAttribute('data-state'),'solved');
  await p.locator('#taNext').click();await ready();
  assert.deepEqual(errors,[]);console.log(name,'defense practice, generated modes, mobile layout, manual next and progress passed');
 }finally{await b.close()}
}
