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
 await p.locator('#gambit2[data-ui=ready]').waitFor();await p.locator('#gTabs [data-tab=train]').evaluate(el=>el.click());await p.locator('#gBoard .sq').first().waitFor();await tab('play');
 assert.equal(await p.locator('#plOpening option').count(),14);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await p.locator('#plLevel').selectOption('easy');await p.locator('#plStart').click();await state('human');
 assert.equal(await p.locator('#plBoard .sq').count(),64);assert.match(await p.locator('#plMeClock').textContent(),/^(10:00|9:\d\d)$/);
 await p.locator('#plHint').click();await p.locator('#plBoard .an-arrow').waitFor({timeout:45000});await state('human');
 await move('e2e4');await p.waitForFunction(()=>document.querySelector('#plMoves').textContent.trim().split(/\s+/).length===2,{},{timeout:45000});await state('human');
 await tab('training');await tab('play');await state('paused');const clock=await p.locator('#plMeClock').textContent();await p.waitForTimeout(1200);assert.equal(await p.locator('#plMeClock').textContent(),clock);
 await p.locator('#plPause').click();await state('human');await p.locator('#plResign').click();await state('ended');
 assert.match(await p.locator('#plResult').textContent(),/0-1.*Сдача/);
 await p.locator('#plReview').click();assert.equal(await p.locator('#gReview').isVisible(),true);assert.match(await p.locator('#rvMeta').textContent(),/GambitPlayer.*Stockfish/);
 await tab('play');await p.locator('#plSetup > summary').click();await p.locator('#plOpening').selectOption('g3');assert.equal(await p.locator('#plColor').inputValue(),'w');
 await p.locator('#plColor').selectOption('b');await p.locator('#plMode').selectOption('solo');await p.locator('#plTime').selectOption('none');await p.locator('#plStart').click();await state('human');
 assert.equal(await p.locator('#plHint').isVisible(),false);assert.equal(await p.locator('#plBoard .sq').first().getAttribute('data-pos'),'h1');
 await p.locator('#plDraw').click();await state('ended');assert.equal(await p.locator('#plPost').isVisible(),false);
 await p.locator('#plSetup > summary').click();await p.locator('#plOpening').selectOption('fen');await p.locator('#plFen').fill('7k/8/5KQ1/8/8/8/8/8 w - - 0 1');await p.locator('#plColor').selectOption('w');await p.locator('#plStart').click();await state('human');
 await move('g6g7');await state('ended');assert.match(await p.locator('#plResult').textContent(),/1-0.*Мат/);
 await p.locator('#uiAntiTilt').evaluate(el=>el.open=true);await p.locator('#plManual [data-result=loss]').click();await p.locator('#plManual [data-result=loss]').click();assert.match(await p.locator('#plTiltAdvice').textContent(),/Поражений подряд: 2.*перерыв/);
 await p.locator('#plUndoLog').click();assert.match(await p.locator('#plTiltAdvice').textContent(),/Поражений подряд: 1/);
 const prefix='https://api.chess.com/pub/player/bubusikk666/games/';
 const raw={rules:'chess',rated:true,time_class:'rapid',time_control:'600',end_time:1760000000,url:'https://www.chess.com/game/live/123',white:{username:'bubusikk666',result:'resigned'},black:{username:'Other',result:'win'},pgn:'[White "bubusikk666"]\n[Black "Other"]\n[Result "0-1"]\n\n1. e4 e5 0-1'};
 await p.route('https://api.chess.com/**',r=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(r.request().url().endsWith('archives')?{archives:[prefix+'2026/11']}:{games:[raw]})}));
 await p.locator('#plSource').selectOption('archive');assert.equal(await p.locator('#plSource').inputValue(),'archive');await p.locator('#plSync').click();
 await p.waitForFunction(()=>document.querySelector('#plSyncStatus').textContent.includes('Rapid: 1'));
 assert.match(await p.locator('#plTiltAdvice').textContent(),/Поражений подряд: 1/);
 await p.locator('#plSource').selectOption('manual');assert.equal(await p.locator('#plSource').inputValue(),'manual');
 await p.reload();await p.locator('#gambit2[data-ui=ready]').waitFor();await tab('play');await p.locator('#uiAntiTilt').evaluate(el=>el.open=true);assert.match(await p.locator('#plHistory').textContent(),/Мат/);assert.match(await p.locator('#plTiltAdvice').textContent(),/Поражений подряд: 1/);
 await p.locator('#plWarm').click();assert.equal(await p.locator('#gTraining').isVisible(),true);
 await tab('play');await p.setViewportSize({width:1440,height:900});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.deepEqual(errors,[]);console.log(name,'real Stockfish game, hint, pause, PGN handoff, black orientation, mate, anti-tilt and history passed');
 }finally{await b.close()}
}
