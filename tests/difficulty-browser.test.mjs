import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
 const b=await type.launch({headless:true});try{
  const p=await b.newPage({viewport:{width:393,height:852},reducedMotion:'reduce'}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{if(!localStorage.getItem('gambit-generated-v91'))localStorage.setItem('gambit-generated-v91',JSON.stringify({counts:{mate:{solved:7,pure:4,wrong:2,hints:1}},recent:[],difficulty:{fork:{level:1,clean:4,errors:0}},modes:{},byLevel:{}}))});
  await p.goto('http://127.0.0.1:8765/release-960.html');await p.locator('#gambit2[data-ui=ready]').waitFor();
  const ready=()=>p.locator('#taBoard[data-state=ready]').waitFor({timeout:35000}),read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('gambit-generated-v91')));
  const open=async()=>{await p.locator('#uiNav [data-route=learnHub]').click();await p.locator('#gLearnHub [data-route=practiceFork]').click();await ready()};
  const key=async good=>p.evaluate(async good=>{const state=JSON.parse(localStorage.getItem('gambit-generated-v91')),fen=state.recent.at(-1),{TASKS}=await import('/tactics/data.mjs'),{Chess}=await import('/vendor/chess/chess.mjs'),{solve}=await import('/tactics/rules.mjs');const g=new Chess(fen),turn=g.turn(),pieces=g.board().flat().filter(Boolean),king=pieces.find(x=>x.color!==turn&&x.type==='k').square;for(const seed of TASKS.filter(t=>t.category==='fork')){for(const target of pieces.filter(x=>x.color!==turn&&['q','r'].includes(x.type))){const prompt=document.querySelector('#taPrompt').textContent;if(!prompt.includes(target.square))continue;const r=solve({...seed,fen,goal:{king,target:target.square}});if(r.valid.length)return good?r.valid[0].key:Object.keys(r.answers).find(k=>!r.answers[k].ok)}}throw Error('No fork')},good);
  const move=async u=>{for(const s of [u.slice(0,2),u.slice(2,4)])await p.locator('#taBoard [data-pos='+s+']').click()};
  await open();assert.equal(await p.locator('#taLevel').inputValue(),'adaptive');assert.match(await p.locator('#taName').textContent(),/Лёгкая/);
  const initial=(await read()).recent.at(-1);await move(await key(true));await p.locator('#taBoard[data-state=solved]').waitFor();
  assert.equal((await read()).difficulty.fork.level,2);
  await p.waitForFunction(f=>JSON.parse(localStorage.getItem('gambit-generated-v91')).recent.at(-1)!==f,initial,{timeout:35000});await ready();assert.match(await p.locator('#taName').textContent(),/Средняя/);
  for(let i=0;i<2;i++){const u=await key(false);await move(u);await move(u);await p.locator('#taNext').click();await ready();assert.equal((await read()).difficulty.fork.level,i===0?2:1)}
  assert.equal((await read()).byLevel.fork[2].error,2);
  await p.locator('#uiTacticFilters > summary').click();await p.locator('#taLevel').selectOption('3');await ready();assert.match(await p.locator('#taName').textContent(),/Сложная/);
  assert.equal((await read()).modes.fork,'3');assert.equal((await read()).counts.mate.solved,7);
  await p.reload();await p.locator('#gambit2[data-ui=ready]').waitFor();await open();assert.equal(await p.locator('#taLevel').inputValue(),'3');assert.match(await p.locator('#taName').textContent(),/Сложная/);
  await p.locator('#uiTacticFilters > summary').click();await p.locator('#taContinuous').uncheck();await ready();assert.equal(await p.locator('#taLevel').inputValue(),'all');
  assert.deepEqual(errors,[]);console.log(name,'adaptive promote/demote, multiple wrong clicks, per-category mode, hard level, reload and fixed review passed');
 }finally{await b.close()}
}
