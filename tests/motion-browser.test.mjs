import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
 const b=await type.launch({headless:true});
 try{
  const p=await b.newPage({viewport:{width:393,height:852},reducedMotion:'no-preference'}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:8765/release-970.html');
  await p.locator('#gambit2[data-ui=ready]').waitFor();
  const nav=async t=>p.locator('#uiNav [data-route='+t+']').click();
  await nav('learnHub');assert.equal(await p.locator('#gLearnHub').isVisible(),true);
  // Capture synchronous animation state, avoiding Playwright's stability wait.
  const route=await p.evaluate(()=>{document.querySelector('#uiNav [data-route=analysisHub]').click();const el=document.querySelector('#gAnalysisHub');return {visible:el.getBoundingClientRect().height>0,animations:el.getAnimations().length,sections:[...document.querySelectorAll('#gambit2>section')].filter(s=>s.getClientRects().length).length}});
  assert.equal(route.visible,true);assert.equal(route.sections,1);assert.ok(route.animations>0);
  await nav('play');
  const fold=p.locator('#uiAntiTilt');
  const first=await fold.evaluate(el=>{el.querySelector('summary').click();return {open:el.open,animations:el.getAnimations().length}});
  assert.equal(first.open,true);assert.ok(first.animations>0);
  await p.waitForFunction(()=>document.querySelector('#uiAntiTilt').getAnimations().length===0);
  const closing=await fold.evaluate(el=>{el.querySelector('summary').click();return {closing:el.dataset.motionClosing,animations:el.getAnimations().length}});
  assert.equal(closing.closing,'true');assert.ok(closing.animations>0);
  await p.waitForFunction(()=>!document.querySelector('#uiAntiTilt').open);
  // Rapid reversal returns to stable open state with no retained inline overflow or height.
  await fold.evaluate(el=>{const s=el.querySelector('summary');s.click();s.click();s.click()});
  await p.waitForFunction(()=>{const e=document.querySelector('#uiAntiTilt');return e.open&&e.getAnimations().length===0});
  assert.equal(await fold.evaluate(el=>el.style.overflow),'');
  assert.equal(await fold.evaluate(el=>el.style.height),'');
  // Closing on a route switch must settle immediately.
  await fold.evaluate(el=>el.querySelector('summary').click());await nav('home');
  assert.equal(await fold.getAttribute('open'),null);
  assert.equal(await p.locator('#gHome').isVisible(),true);
  await p.locator('#uiSettings').click();
  assert.equal(await p.locator('#uiSettingsDialog').isVisible(),true);
  await p.locator('#uiMotion').uncheck();await p.locator('#uiSettingsDone').click();
  await nav('play');
  assert.equal(await fold.evaluate(el=>{el.querySelector('summary').click();return el.getAnimations().length}),0);
  assert.equal(await fold.evaluate(el=>{el.querySelector('summary').click();return el.open}),false);
  await p.locator('#uiSettings').click();await p.locator('#uiMotion').check();await p.locator('#uiSettingsDone').click();
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.waitForFunction(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
  assert.equal(await fold.evaluate(el=>{el.querySelector('summary').click();return el.getAnimations().length}),0);
  assert.equal(await fold.evaluate(el=>{el.querySelector('summary').click();return el.open}),false);
  assert.deepEqual(errors,[]);console.log(name,'motion: immediate navigation, smooth fold and reverse, route cancellation, settings and reduced motion passed');
 }finally{await b.close()}
}
