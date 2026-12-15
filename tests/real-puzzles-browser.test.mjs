import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
 const b=await type.launch({headless:true});try{
  const p=await b.newPage({viewport:{width:393,height:852},reducedMotion:'reduce'}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:8765/release-980.html');await p.locator('#gambit2[data-ui=ready]').waitFor();
  await p.locator('#uiNav [data-route=learnHub]').click();await p.locator('#gLearnHub [data-route=practiceReal]').click();
  const ready=()=>p.locator('#taBoard[data-state=ready]').waitFor({timeout:35000});
  await p.waitForFunction(()=>document.querySelector('#taCategory').value==='realMix');await ready();
  await p.locator('#uiTacticFilters').evaluate(el=>el.open=true);await p.locator('#taCategory').selectOption('realIntermezzo');await ready();
  assert.ok(await p.locator('#taContinuous').isDisabled());assert.match(await p.locator('#taName').textContent(),/Промежуточный ход/);
  const readFen=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('gambit-generated-v91')).recent.at(-1)),before=await readFen();
  await p.locator('#uiTacticFilters').evaluate(el=>el.open=false);
  for(let i=0;i<4;i++){
   await ready();await p.locator('#taShow').click();
   const u=(await p.locator('#taState').textContent()).match(/[a-h][1-8][a-h][1-8][qrbn]?/)[0];
   for(const s of [u.slice(0,2),u.slice(2,4)])await p.locator('#taBoard [data-pos='+s+']').click();
   if(u.length===5)await p.locator('#taPromotion button[value='+u[4]+']').click();
   await p.waitForFunction(()=>['ready','solved'].includes(document.querySelector('#taBoard').dataset.state),{},{timeout:35000});
   if(await p.locator('#taBoard').getAttribute('data-state')==='solved')break;
  }
  await p.locator('#taBoard[data-state=solved]').waitFor();await p.locator('#taExplanation details').evaluate(el=>el.open=true);
  assert.match(await p.locator('#taSource').getAttribute('href'),/^https:\/\/lichess\.org\/training\//);
  assert.ok(await p.locator('#taSource').isVisible());
  await p.locator('#taNext').click();await ready();assert.notEqual(await readFen(),before);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);
  console.log(name,'real multi-move puzzles, source attribution and next-position selection passed');
 }finally{await b.close()}
}
