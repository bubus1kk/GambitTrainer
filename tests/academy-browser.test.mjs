import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
 const b=await type.launch({headless:true});try{
  const p=await b.newPage({viewport:{width:393,height:852}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:8765/academy.html');await p.locator('#modes button').first().waitFor();
  const mode=id=>p.locator('#modes [data-mode='+id+']').click();
  await mode('basics');assert.equal(await p.locator('#board button').count(),64);assert.equal(await p.locator('#board .mark').count(),5);
  await mode('coordinates');await p.getByRole('button',{name:'Старт',exact:true}).click();
  const target=await p.locator('#feedback').textContent();await p.locator('#board [data-square='+target+']').click();assert.match(await p.locator('#metric').textContent(),/1 верно/);
  await mode('logic');assert.equal(await p.locator('#board button').count(),25);await p.getByRole('button',{name:'Подсказка',exact:true}).click();assert.match(await p.locator('#metric').textContent(),/1\/5/);
  await mode('practice');await p.getByRole('button',{name:'Начать',exact:true}).click();await p.locator('#board button').first().waitFor({timeout:30000});assert.equal(await p.locator('#board button').count(),64);
  await p.getByRole('button',{name:'Подсказка',exact:true}).click();assert.equal(await p.locator('#board .target').count(),1);
  await mode('sprint');await p.getByRole('button',{name:'Начать',exact:true}).click();await p.locator('#board button').first().waitFor({timeout:30000});assert.match(await p.locator('#metric').textContent(),/с · 0/);
  await mode('survival');await p.getByRole('button',{name:'Начать',exact:true}).click();await p.locator('#board button').first().waitFor({timeout:30000});await p.getByRole('button',{name:'Пропустить (1)',exact:true}).click();assert.ok(await p.getByRole('button',{name:'Пропустить (1)',exact:true}).isDisabled());
  await mode('wood');await p.getByRole('button',{name:'Начать',exact:true}).click();await p.locator('#board button').first().waitFor({timeout:30000});assert.match(await p.locator('#metric').textContent(),/Цикл 1\/7/);
  await mode('analysis');assert.equal(await p.locator('#board button').count(),64);await p.locator('#board [data-square=e2]').click();await p.locator('#board [data-square=e4]').click();assert.match(await p.locator('#options input').inputValue(),/ b /);
  await mode('endgame');assert.equal(await p.locator('#board button').count(),64);
  await mode('rival');assert.equal(await p.locator('#options input').count(),1);
  for(const width of [320,393,1024]){await p.setViewportSize({width,height:852});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))}
  assert.deepEqual(errors,[]);console.log(name,'academy training modes smoke tests passed');
 }finally{await b.close()}
}
