import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
await mkdir('test-artifacts',{recursive:true});
for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
 const b=await type.launch({headless:true});
 try{
  const context=await b.newContext({viewport:{width:390,height:844},reducedMotion:'no-preference'}),p=await context.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.stack||e.message));
  await p.goto('http://127.0.0.1:8765/');
  const ready=()=>p.locator('#gambit2[data-ui=ready]').waitFor(),route=async t=>{await p.locator('#gambit2[data-route="'+t+'"]').waitFor();const id='g'+t[0].toUpperCase()+t.slice(1);const section=p.locator('#'+id);await section.waitFor({state:'visible'});assert.ok(await section.evaluate(el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.opacity!=='0'&&s.visibility==='visible'}),'blank section '+t);assert.equal(await p.locator('#gambit2>section:visible').count(),1)};
  await ready();await route('home');
  assert.equal(await p.locator('#uiNav svg.lucide').count(),4);assert.equal(await p.locator('svg[stroke-width="1.7"]').count(),0);
  assert.equal(await p.locator('#uiNav button:visible').count(),4);assert.equal(await p.locator('#gTabs').isVisible(),false);
  assert.equal(await p.locator('#uiSolved').textContent(),'0/34');
  const check=async()=>{const r=await p.evaluate(()=>({w:innerWidth,scroll:document.documentElement.scrollWidth,route:document.querySelector('#gambit2').dataset.route,over:[...document.querySelectorAll('#gambit2 *')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>innerWidth+1}).slice(0,12).map(e=>({tag:e.tagName,id:e.id,cls:typeof e.className==='string'?e.className:'svg',right:e.getBoundingClientRect().right,width:e.getBoundingClientRect().width,scroll:e.scrollWidth}))}));if(r.scroll>r.w+1)await p.screenshot({path:'test-artifacts/'+name+'-overflow-'+r.route+'-'+r.w+'.png',fullPage:true});assert.ok(r.scroll<=r.w+1,JSON.stringify(r))};
  await check();await p.screenshot({path:'test-artifacts/'+name+'-home-mobile.png',fullPage:true});
  // Public navigation only: group -> tile. Focus Back must always be available.
  const primary=async t=>{if(!await p.locator('#uiNav').isVisible())await p.locator('#uiBack').click();await p.locator('#uiNav [data-route="'+t+'"]').click();await route(t)};
  const tile=async t=>{await p.locator('section:not(.hidden) [data-route="'+t+'"]').first().click();await route(t==='collection'?'review':t)};
  await primary('learnHub');await tile('tactics');await p.locator('#taBoard[data-state=ready]').waitFor({timeout:35000});
  await p.evaluate(()=>{window.routeEvents=0;document.querySelector('#gambit2').addEventListener('gambit:tab',()=>window.routeEvents++)});
  await p.locator('#taBoard [data-pos=d4]').click();assert.equal(await p.evaluate(()=>window.routeEvents),0,'ordinary board click must not navigate');
  assert.equal(await p.locator('#uiNav').isVisible(),false);assert.equal(await p.locator('#uiBack').isVisible(),true);assert.equal(await p.locator('#uiTacticFilters').getAttribute('open'),null);
  await p.locator('#uiTacticFilters summary').click();assert.equal(await p.locator('#taCategory').isVisible(),true);await p.locator('#uiTacticFilters summary').click();
  await p.screenshot({path:'test-artifacts/'+name+'-tactics-mobile.png',fullPage:true});
  await p.locator('#uiBack').click();await route('learnHub');await primary('analysisHub');await tile('analysis');await p.locator('#anBoard .sq').first().waitFor();
  await p.locator('#uiBack').click();await route('analysisHub');
  await p.locator('#uiSettings').click();await p.locator('#uiTheme').selectOption('light');await p.locator('#uiBoardTheme').selectOption('slate');await p.locator('#uiMotion').uncheck();await p.locator('#uiFocus').uncheck();await p.locator('#uiResume').check();await p.locator('#uiBudget').selectOption('deep');await p.locator('#uiSettingsDone').click();
  assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()),'#f5f3ee');
  await tile('analysis');await p.locator('#anBoard .sq').first().waitFor();
  assert.equal(await p.locator('#anBudget').inputValue(),'deep');assert.equal(await p.locator('#anBoard .sq.light').first().evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(222, 224, 228)');
  await p.emulateMedia({reducedMotion:'no-preference'});
  assert.equal(await p.evaluate(()=>{document.querySelector('#anBoard [data-pos=e2]').click();document.querySelector('#anBoard [data-pos=e4]').click();return !!document.querySelector('#anBoard .motion-layer')}),false);
  await p.reload();await ready();await route('analysis');assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),'light');assert.equal(await p.locator('#anBudget').inputValue(),'deep');
  await p.locator('#uiSettings').click();await p.locator('#uiTheme').selectOption('dark');await p.locator('#uiBoardTheme').selectOption('sage');await p.locator('#uiMotion').check();await p.locator('#uiSettingsDone').click();
  await primary('home');await p.locator('#uiWarmStart').click();await route('tactics');await p.locator('#taBoard[data-state=ready]').waitFor({timeout:35000});
  assert.equal(await p.locator('#trWarmBar').isVisible(),true);await p.locator('#trWarmFinish').click();await route('training');
  await primary('home');assert.equal(await p.locator('#uiSessions').textContent(),'1');
  // Responsive public paths. No horizontal scrolling at any tested width.
  for(const [w,h] of [[320,568],[375,667],[393,852],[430,932],[768,1024],[852,393],[1024,768],[1440,900]]){
   await p.setViewportSize({width:w,height:h});
   await primary('home');await check();if(w===393)await p.screenshot({path:'test-artifacts/'+name+'-home-393.png',fullPage:true});
   await primary('learnHub');await check();
   for(const t of ['train','catalog','theory','mates','forks','tips','quiz','tactics','training']){
    await tile(t);await check();await p.locator('#uiBack').click();await route('learnHub');
   }
   await primary('play');await check();await p.locator('#uiAntiTilt summary').first().click();await check();assert.equal(await p.locator('#plManual button').first().evaluate(el=>getComputedStyle(el).overflowWrap),'normal');assert.ok(await p.locator('#plManual [data-result=loss]').evaluate(el=>{const r=document.createRange();r.selectNodeContents(el);return r.getClientRects().length===1&&r.getBoundingClientRect().width<=el.clientWidth}),'loss label must fit a single line');if(w===393)await p.screenshot({path:'test-artifacts/'+name+'-antitilt-mobile.png',fullPage:true});await p.locator('#uiAntiTilt summary').first().click();await primary('analysisHub');
   for(const t of ['analysis','review']){await tile(t);await check();await p.locator('#uiBack').click();await route('analysisHub')}
   if(w===1440){await primary('learnHub');await tile('train');const dims=await p.evaluate(()=>{const n=document.querySelector('#uiNav').getBoundingClientRect(),s=document.querySelector('#gTrain').getBoundingClientRect(),b=document.querySelector('#gBoard').getBoundingClientRect();return {nav:n.right,section:s.left,width:b.width,height:b.height}});assert.ok(dims.section>=dims.nav&&dims.width>=350&&Math.abs(dims.width-dims.height)<2,JSON.stringify(dims));await p.screenshot({path:'test-artifacts/'+name+'-desktop.png',fullPage:true})}
  }
  await primary('home');await p.setViewportSize({width:390,height:844});await p.locator('#uiSettings').click();await p.locator('#uiResume').uncheck();await p.locator('#uiSettingsDone').click();
  // Offline integration: explicitly download same-origin assets, reload without network and run real WASM.
  if(name==='chromium'){
   await p.locator('#uiSettings').click();await p.locator('#uiOffline').click();
   await p.waitForFunction(()=>document.querySelector('#uiOfflineStatus').textContent.includes('Ресурсы сохранены'),{},{timeout:90000});
   await p.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:30000});
   await p.locator('#uiSettingsDone').click();
   await context.setOffline(true);await p.reload();await ready();await route('home');
   await primary('analysisHub');await tile('analysis');await p.locator('#anBoard .sq').first().waitFor();await p.locator('#anRun').click();
   await p.waitForFunction(()=>document.querySelector('#anFeedback').textContent==='Анализ завершён.',{},{timeout:45000});
   await context.setOffline(false);
  }
  assert.deepEqual(errors,[]);console.log(name,'redesign navigation, focus, themes, persisted settings, real home stats, responsive 320–1440 and offline (Chromium) passed');
 }finally{await b.close()}
}
