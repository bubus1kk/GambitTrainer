import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
 const b=await type.launch({headless:true});try{
  const p=await b.newPage({viewport:{width:393,height:852},reducedMotion:'reduce'}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:8765/release-980.html');await p.locator('#gambit2[data-ui=ready]').waitFor();
  await p.locator('#uiNav [data-route=learnHub]').click();await p.locator('#gLearnHub [data-route=practiceDefense]').click();
  const ready=()=>p.locator('#taBoard[data-state=ready]').waitFor({timeout:35000});await ready();
  assert.equal(await p.locator('#taExplanation').isVisible(),false);assert.equal(await p.locator('#taProgress').isVisible(),false);
  assert.ok((await p.locator('#taPrompt').textContent()).length<=100);
  await p.locator('#uiTacticFilters > summary').click();await p.locator('#taCategory').selectOption('defenseScan');await ready();
  await p.locator('#taDensity').selectOption('dense');await ready();
  assert.equal(await p.evaluate(()=>localStorage.getItem('gambit-density-v96')),'dense');
  await p.locator('#uiTacticFilters > summary').click();
  for(const width of [320,375,393,430,1024]){
   await p.setViewportSize({width,height:852});
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   if(width<850){const r=await p.evaluate(()=>({board:document.querySelector('#taBoard').getBoundingClientRect().top,button:document.querySelector('#taNext').getBoundingClientRect().bottom}));assert.ok(r.board<260,JSON.stringify(r));assert.ok(r.button<850,JSON.stringify(r))}
  }
  await p.setViewportSize({width:393,height:852});await p.locator('#taShow').click();assert.equal(await p.locator('#taExplanation').isVisible(),true);assert.deepEqual(errors,[]);
  console.log(name,'compact practice, persistent density and responsive board passed');
 }finally{await b.close()}
}
