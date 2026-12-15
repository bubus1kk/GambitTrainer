import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
 const b=await type.launch({headless:true});try{
  const p=await b.newPage({viewport:{width:1440,height:1000},reducedMotion:'no-preference'}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:8765/academy.html?mode=analysis');
  await p.locator('#board .piece-art').first().waitFor();
  assert.equal(await p.locator('#modes button svg').count(),10);assert.equal(await p.locator('#board .piece-art svg').count(),32);
  const metrics=()=>p.evaluate(()=>{const b=document.querySelector('#board').getBoundingClientRect(),c=document.querySelector('.control-panel').getBoundingClientRect();return {width:b.width,height:b.height,boardRight:b.right,controlsLeft:c.left,scroll:document.documentElement.scrollWidth,viewport:innerWidth}});
  const desktop=await metrics();assert.ok(desktop.width>=650,JSON.stringify(desktop));assert.ok(desktop.boardRight<=desktop.controlsLeft);
  await p.evaluate(()=>{window.motionSeen=false;new MutationObserver(()=>{if(document.querySelector('#board .academy-motion-layer'))window.motionSeen=true}).observe(document.querySelector('#board'),{childList:true})});
  const move=async(a,b)=>{await p.locator('#board [data-square='+a+']').click();await p.locator('#board [data-square='+b+']').click();await p.waitForFunction(()=>!document.querySelector('#board').dataset.moving)};
  await p.locator('#board [data-square=e2]').click();assert.ok(await p.locator('#board [data-square=e4]').evaluate(el=>el.classList.contains('legal')));
  await p.locator('#board [data-square=e4]').click();await p.waitForFunction(()=>!document.querySelector('#board').dataset.moving);
  assert.ok(await p.evaluate(()=>window.motionSeen));assert.equal(await p.locator('#board [data-square=e4] .piece-art').getAttribute('data-piece'),'wP');
  await move('d7','d5');await move('e4','d5');assert.equal(await p.locator('#board .piece-art').count(),31);
  await p.locator('#motionToggle').click();assert.equal(await p.locator('#motionToggle').getAttribute('aria-pressed'),'false');await p.evaluate(()=>window.motionSeen=false);
  await move('g8','f6');assert.equal(await p.evaluate(()=>window.motionSeen),false);
  for(const width of [320,393,768,807,1024,1440]){await p.setViewportSize({width,height:900});const m=await metrics();assert.ok(m.scroll<=width+1,JSON.stringify(m));assert.ok(Math.abs(m.width-m.height)<2);if(width<=393)assert.ok(m.width>=width-24,JSON.stringify(m));if(width===807)assert.ok(m.width>=700,JSON.stringify(m))}
  await p.locator('#modes [data-mode=basics]').click();assert.equal(await p.locator('#board .piece-art').count(),1);assert.equal(await p.locator('#board .goal-star svg').count(),5);
  assert.deepEqual(errors,[]);console.log(name,'academy SVG pieces, movement/capture, toggle, legal highlights and responsive layout passed');
 }finally{await b.close()}
}
