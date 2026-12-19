import { chromium, webkit } from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const legacy=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const data=name=>runInNewContext(new RegExp('const '+name+'=(\\[[\\s\\S]*?\\]);').exec(legacy)[1],{}, {timeout:1000});
const L=runInNewContext(legacy.slice(legacy.indexOf('const L='),legacy.indexOf('const SOURCE='))+';L'),M=data('M'),F=data('F');
const url='http://127.0.0.1:8765/';
for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
  const browser=await type.launch({headless:true});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>localStorage.setItem('gambit-academy-v2',JSON.stringify({learn:{1:true},master:{1:true},best:5,idx:0,mode:'guide',ply:0,assisted:false})));
    await page.goto(url);await page.locator('#gambit2[data-ui=ready]').waitFor();await page.locator('#gTabs [data-tab=train]').evaluate(el=>el.click());await page.locator('#gBoard .sq').first().waitFor();
    assert.equal(await page.locator('#gLearn').textContent(),'1/19');
    assert.equal(await page.locator('#gMaster').textContent(),'1/19');
    const original=await page.evaluate(()=>localStorage.getItem('gambit-academy-v2'));
    const tab=async t=>{await page.locator('#gTabs button[data-tab="'+t+'"]').evaluate(el=>el.click())};
    await tab('analysis');await page.locator('#anBoard .sq').first().waitFor();
    assert.equal(await page.locator('#anBoard .sq').count(),64);
    assert.equal(await page.locator('#anBoard .sq').first().getAttribute('data-pos'),'a8');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    const click=async s=>page.locator('#anBoard [data-pos="'+s+'"]').click();
    await click('e2');await click('e5');assert.match(await page.locator('#anFeedback').textContent(),/невозможен/);
    await click('e4');await page.waitForFunction(()=>document.querySelector('#anHistory').textContent==='e4');
    await page.locator('#anRun').click();
    await page.waitForFunction(()=>document.querySelector('#anFeedback').textContent==='Анализ завершён.',{},{timeout:45000});
    assert.match(await page.locator('#anBest').textContent(),/Лучший ход:/);
    assert.equal(await page.locator('#anBoard .an-arrow').count(),1);
    assert.match(await page.locator('#anPV').textContent(),/Продолжение: \S/);
    console.log(name,'real Worker:',await page.locator('#anScore').textContent(),await page.locator('#anBest').textContent());
    await page.locator('#anFlip').click();assert.equal(await page.locator('#anBoard .sq').first().getAttribute('data-pos'),'h1');
    await page.locator('#anUndo').click();assert.equal(await page.locator('#anBoard .an-arrow').count(),0);
    await page.locator('#anBudget').selectOption('deep');
    // Do both actions in one task so a fast engine cannot finish before Stop is clicked.
    const stopped=await page.evaluate(()=>{const run=document.querySelector('#anRun'),stop=document.querySelector('#anStop');run.click();const searching=!stop.disabled;stop.click();return searching});
    assert.equal(stopped,true);
    assert.match(await page.locator('#anFeedback').textContent(),/остановлен/);
    await page.locator('#gAnalysis details').first().locator('summary').click();
    await page.locator('#anFen').fill('7k/P7/8/8/8/8/8/7K w - - 0 1');
    await page.locator('#anLoadFen').click();await click('a7');await click('a8');
    await page.locator('#anPromotion button[value=n]').click();
    await page.waitForFunction(()=>document.querySelector('#anHistory').textContent.includes('=N'));
    assert.match(await page.locator('#anState').textContent(),/Ничья/);
    assert.equal(await page.evaluate(()=>localStorage.getItem('gambit-academy-v2')),original);
    // Verify legacy modules still open and retain their counts.
    for(const t of ['train','catalog','theory','mates','forks','tips','quiz'])await tab(t);
    await tab('train');assert.equal(await page.locator('#gSelect option').count(),19);
    assert.equal(await page.locator('#mSelect option').count(),9);
    assert.equal(await page.locator('#gLearn').textContent(),'1/19');
    await page.locator('#gBoard [data-pos=d2]').click();await page.locator('#gBoard [data-pos=d4]').click();
    assert.match(await page.locator('#gFeedback').textContent(),/Верно/);
    await page.setViewportSize({width:1440,height:900});await tab('analysis');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.ok(await page.evaluate(()=>document.querySelector('#gAnalysis').getBoundingClientRect().width>900));
    await page.emulateMedia({reducedMotion:'no-preference'});await page.locator('#anReset').click();
    const motion=await page.evaluate(()=>{document.querySelector('#anBoard [data-pos=e2]').click();document.querySelector('#anBoard [data-pos=e4]').click();return !!document.querySelector('#anBoard .motion-layer')});
    assert.equal(motion,true);await page.locator('#anBoard .motion-layer').waitFor({state:'detached'});
    // Regression: complete every original scripted lesson and tactical exercise.
    await page.emulateMedia({reducedMotion:'reduce'});
    const choose=async(id,value)=>page.locator('#'+id).selectOption(String(value));
    const move=async(id,m)=>page.evaluate(({id,m})=>{const cell=p=>document.querySelector('#'+id+' [data-pos='+p+']');cell(m.slice(0,2)).click();cell(m.slice(2,4)).click()},{id,m});
    await tab('train');
    for(let i=0;i<L.length;i++){await choose('gSelect',i);await page.locator('#gGuide').click();for(const [n,m] of L[i][4].split(' ').entries()){if(n%2===(L[i][1]==='w'?0:1))await move('gBoard',m)}assert.match(await page.locator('#gStep').textContent(),/завершён/)}
    assert.equal(await page.locator('#gLearn').textContent(),'19/19');
    await tab('mates');for(let i=0;i<M.length;i++){await choose('mSelect',i);await move('mBoard',M[i][3]);assert.equal(await page.locator('#mTask').textContent(),'Мат!')}
    assert.equal(await page.locator('#gMateCount').textContent(),'9/9');
    await tab('forks');for(let i=0;i<F.length;i++){await page.locator('#fLevels button[data-level="'+F[i].level+'"]').click();await choose('fSelect',i);for(const [n,m] of F[i].line.entries())if(n%2===0)await move('fBoard',m);assert.equal(await page.locator('#fTask').textContent(),'Вилка найдена!')}
    assert.equal(await page.locator('#gForkCount').textContent(),'12/12');
    console.log(name,'all 19 gambits, 9 mates and 12 forks completed');
    assert.deepEqual(errors,[]);
    console.log(name,'rules, UI, storage and legacy smoke checks passed');
  }finally{await browser.close()}
}
