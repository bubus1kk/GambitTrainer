import { chromium, webkit } from 'playwright';
import assert from 'node:assert/strict';
for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
  const b=await type.launch({headless:true});
  try{
    const page=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto('http://127.0.0.1:8765/');
    const tab=async t=>page.locator('#gTabs button[data-tab="'+t+'"]').evaluate(el=>el.click());
    await page.locator('#gambit2[data-ui=ready]').waitFor();await page.locator('#gTabs [data-tab=train]').evaluate(el=>el.click());await page.locator('#gBoard .sq').first().waitFor();
    const legacy=await page.evaluate(()=>localStorage.getItem('gambit-academy-v2'));
    await tab('tactics');
    const ready=()=>page.locator('#taBoard[data-state="ready"]').waitFor({timeout:35000});
    const solved=()=>page.locator('#taBoard[data-state="solved"]').waitFor({timeout:35000});
    const click=async s=>page.locator('#taBoard [data-pos="'+s+'"]').click();
    const move=async u=>{await click(u.slice(0,2));await click(u.slice(2,4))};
    const choose=async(c,id)=>{await page.locator('#uiTacticFilters').evaluate(el=>el.open=true);await page.locator('#uiTacticPicker').evaluate(el=>el.open=true);await page.locator('#taCategory').selectOption(c);await page.locator('#taLevel').selectOption('all');await page.locator('#taSelect').selectOption(id);await ready()};
    await ready();await page.locator('#uiTacticFilters').evaluate(el=>el.open=true);await page.locator('#taContinuous').uncheck();await ready();assert.equal(await page.locator('#taBoard .sq').count(),64);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await choose('safeCapture','safe-1');await move('e2e5');
    assert.match(await page.locator('#taState').textContent(),/итог/);
    await page.locator('#taPreview').click();await page.locator('#taForward').click();
    await page.locator('#taReturn').click();await ready();
    await move('d4e5');await solved();
    let progress=await page.evaluate(()=>JSON.parse(localStorage.getItem('gambit-tactics-v81')));
    assert.equal(progress['safe-1'].solved,true);assert.equal(progress['safe-1'].pure,false);assert.equal(progress['safe-1'].wrong,1);
    await choose('backRank','back-1');await move('g2g3');await solved();
    progress=await page.evaluate(()=>JSON.parse(localStorage.getItem('gambit-tactics-v81')));assert.equal(progress['back-1'].pure,true);
    await choose('threat','threat-2');assert.equal(await page.locator('#taBoard .sq').first().getAttribute('data-pos'),'h1');await click('d4');await solved();
    await choose('mate','mate-2a');await move('e1f2');await ready();await page.locator('#taShow').click();
    const hint=(await page.locator('#taState').textContent()).match(/[a-h][1-8][a-h][1-8]/)[0];await move(hint);await solved();
    await page.locator('#taReview').check();
    assert.equal(await page.locator('#taSelect option[value="mate-2a"]').count(),0);
    await tab('train');assert.equal(await page.evaluate(()=>localStorage.getItem('gambit-academy-v2')),legacy);
    await page.reload();await page.locator('#gambit2[data-ui=ready]').waitFor();await tab('tactics');await ready();await page.locator('#uiTacticFilters').evaluate(el=>el.open=true);await page.locator('#taContinuous').uncheck();await ready();
    assert.equal(await page.locator('#taTotal').textContent(),'4');
    await page.setViewportSize({width:1440,height:900});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.ok(await page.evaluate(()=>document.querySelector('#gTactics').getBoundingClientRect().width>900));
    // Leave during the opponent's animation, then verify the task has been restarted.
    await choose('mate','mate-2a');await page.emulateMedia({reducedMotion:'no-preference'});
    const interrupted=await page.evaluate(()=>new Promise(resolve=>{
      const board=document.querySelector('#taBoard'),history=document.querySelector('#taHistory');let first=false;
      const ob=new MutationObserver(()=>{if(board.querySelector('.motion-layer')){first=true;if(history.textContent.trim().split(/\s+/).length>=3){ob.disconnect();clearTimeout(timer);document.querySelector('#gTabs button[data-tab="train"]').click();resolve(true)}}});
      const timer=setTimeout(()=>{ob.disconnect();resolve(false)},4000);ob.observe(board,{childList:true,subtree:true});
      board.querySelector('[data-pos=e1]').click();board.querySelector('[data-pos=f2]').click();
    }));assert.equal(interrupted,true);
    await tab('tactics');await ready();assert.equal(await page.locator('#taHistory').textContent(),'');assert.equal(await page.locator('#taHistory').isVisible(),false);
    assert.deepEqual(errors,[]);console.log(name,'tactics, alternative moves, preview, mate sequence, progress and legacy passed');
  }finally{await b.close()}
}
