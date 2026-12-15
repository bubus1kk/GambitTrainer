import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
 const b=await type.launch({headless:true});try{
 const p=await b.newPage({viewport:{width:393,height:852},reducedMotion:'reduce'}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:8765/release-980.html');await p.locator('#gambit2[data-ui=ready]').waitFor();
 const nav=t=>p.locator('#uiNav [data-route='+t+']').click(),ready=()=>p.locator('#taBoard[data-state=ready]').waitFor({timeout:35000});
 const move=async (board,u)=>{for(const s of [u.slice(0,2),u.slice(2,4)])await p.locator('#'+board+' [data-pos='+s+']').click()};
 await nav('learnHub');await p.locator('#gLearnHub [data-route=practiceMate]').click();await ready();
 const last=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('gambit-generated-v91')).recent.at(-1));
 const fen=await last();await p.locator('#taShow').click();const u=(await p.locator('#taState').textContent()).match(/[a-h][1-8][a-h][1-8]/)[0];await move('taBoard',u);
 await p.locator('#taBoard[data-state=solved]').waitFor();await p.waitForFunction(f=>JSON.parse(localStorage.getItem('gambit-generated-v91')).recent.at(-1)!==f,fen,{timeout:35000});await ready();
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('gambit-generated-v91')).counts.mate.solved),1);
 await p.locator('#uiBack').click();await nav('play');await p.locator('#plOpening').selectOption('fen');await p.locator('#plFen').fill('3r3k/8/8/8/8/8/3Q4/K7 w - - 0 1');await p.locator('#plTime').selectOption('none');await p.locator('#plLevel').selectOption('easy');await p.locator('#plStart').click();
 await move('plBoard','d2d4');await p.locator('#plBoard[data-state=warning]').waitFor({timeout:45000});assert.match(await p.locator('#plWarnReason').textContent(),/ферзя/);
 assert.equal(await p.locator('#plBoard .coach-bad').count(),1);assert.equal(await p.locator('#plBoard .coach-good').count(),1);
 assert.match(await p.locator('#plMoves').textContent(),/Ходов после/);
 await p.locator('#plRetry').click();await p.locator('#plBoard[data-state=human]').waitFor();assert.equal(await p.locator('#plWarning').isVisible(),false);
 await move('plBoard','d2d4');await p.locator('#plBoard[data-state=warning]').waitFor({timeout:45000});await p.locator('#plAccept').click();
 await p.waitForFunction(()=>document.querySelector('#plMoves').textContent.includes('Qd4'),{},{timeout:45000});
 assert.deepEqual(errors,[]);console.log(name,'continuous mate and real pre-move coach retry/accept passed');
 }finally{await b.close()}
}
