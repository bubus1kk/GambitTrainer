import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
const pgn='[Event "Test"]\n[White "bubusikk666"]\n[Black "Opponent"]\n[WhiteElo "400"]\n[BlackElo "420"]\n[Result "0-1"]\n\n1. f3 e5 2. g4 Qh4# 0-1';
const prefix='https://api.chess.com/pub/player/bubusikk666/games/';
const fixture={rules:'chess',pgn,end_time:1760000000,white:{username:'bubusikk666',rating:390},black:{username:'Opponent',rating:430},url:'https://www.chess.com/game/live/123'};
for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
  const b=await type.launch({headless:true});
  try{
    const page=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[];
    page.on('pageerror',e=>errors.push(e.stack||e.message));
    await page.route('https://api.chess.com/**',r=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(r.request().url().endsWith('archives')?{archives:[prefix+'2026/11']}:{games:[fixture]})}));
    await page.goto('http://127.0.0.1:8765/');
    const tab=async t=>page.locator('#gTabs button[data-tab="'+t+'"]').evaluate(el=>el.click());
    await page.locator('#gambit2[data-ui=ready]').waitFor();await page.locator('#gTabs [data-tab=train]').evaluate(el=>el.click());await page.locator('#gBoard .sq').first().waitFor();
    const legacy=await page.evaluate(()=>localStorage.getItem('gambit-academy-v2'));
    await tab('review');await page.locator('#rvPgn').fill('1. e4 e5 *');await page.locator('#rvLoadPgn').click();assert.match(await page.locator('#rvImportStatus').textContent(),/завершённые/);
    await page.locator('#rvRecent').click();await page.locator('#rvLoadGame:not([disabled])').waitFor();
    await page.locator('#rvLoadGame').click();await page.locator('#rvBoard .sq').first().waitFor();
    assert.match(await page.locator('#rvMeta').textContent(),/390.*430.*после партии/);
    assert.equal(await page.locator('#rvBoard .sq').count(),64);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await page.locator('#rvNext').click();assert.match(await page.locator('#rvPly').textContent(),/f3/);
    await page.locator('#rvLast').click();assert.match(await page.locator('#rvPly').textContent(),/Qh4#/);
    await page.locator('#rvFirst').click();await page.locator('#rvAnalyze').click();
    await page.waitForFunction(()=>document.querySelector('#rvStatus').textContent.startsWith('Анализ завершён: 5/5'),{},{timeout:45000});
    assert.equal(await page.locator('#rvChart svg circle').count(),5);
    assert.match(await page.locator('#rvErrorList').textContent(),/Зевок.*g4/);
    await page.locator('#rvChart [data-error][data-ply="3"]').click();assert.match(await page.locator('#rvVerdict').textContent(),/Зевок/);assert.equal(await page.locator('#rvBoard .rv-square-mark').textContent(),'??');assert.match(await page.locator('#rvReason').textContent(),/мат/);
    assert.ok(await page.locator('#rvAlternative').isVisible());await page.locator('#rvLast').click();assert.match(await page.locator('#rvReason').textContent(),/мат/);await page.locator('#rvChart [data-error][data-ply="3"]').click();
    await page.locator('#rvVariant').click();assert.ok(await page.locator('#rvBoard [data-pos=g2]').evaluate(el=>!!el.querySelector('svg')));await page.locator('#rvVarReturn').click();assert.ok(await page.locator('#rvBoard [data-pos=g4]').evaluate(el=>!!el.querySelector('svg')));
    await page.locator('#rvFirst').click();await page.locator('#rvErrNext').scrollIntoViewIfNeeded();const scroll=await page.evaluate(()=>scrollY);await page.locator('#rvErrNext').click();assert.ok(Math.abs(await page.evaluate(()=>scrollY)-scroll)<150,'inline error navigation must not scroll after the button is in view');assert.match(await page.locator('#rvVerdict').textContent(),/Зевок|Ошибка|Неточность/);
    await page.locator('#rvErrorOpen').click();await page.locator('#rvErrorFilters [data-level=blunder]').click();await page.locator('#rvErrorList [data-error-ply="3"]').click();assert.equal(await page.locator('#rvErrorDialog').isVisible(),false);assert.match(await page.locator('#rvPly').textContent(),/g4/);
    for(const width of [320,393,430,768,850,1024,1440]){
      await page.setViewportSize({width,height:852});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      const r=await page.evaluate(()=>{const q=s=>document.querySelector(s),box=s=>q(s).getBoundingClientRect();return {chart:box('#rvChart').top,board:box('#rvBoard').top,boardRight:box('#rvBoard').right,nav:box('.rv-control-deck').top,navLeft:box('.rv-control-deck').left,inside:['rvMoves','rvNext','rvErrNext','rvFlip'].every(id=>q('#rvSide').contains(q('#'+id))),moves:getComputedStyle(q('#rvMoves')).overflowY,rows:q('#rvMoves').querySelectorAll('.rv-move-row').length,columns:getComputedStyle(q('.rv-move-row')).gridTemplateColumns,reason:box('#rvCurrent').top}});
      assert.ok(r.inside&&r.rows===2&&r.chart<r.board,JSON.stringify(r));
      if(width>=850){assert.ok(r.navLeft>=r.boardRight-1&&r.moves==='auto'&&r.columns.split(' ').length===3,JSON.stringify(r))}
      else assert.ok(r.board<r.nav&&r.nav<r.reason,JSON.stringify(r));
      await page.locator('#rvFirst').click();await page.locator('#rvNext').click();assert.match(await page.locator('#rvPly').textContent(),/f3/);
      await page.locator('#rvMoves button[data-ply="3"]').click();assert.match(await page.locator('#rvPly').textContent(),/g4/);
    }await page.setViewportSize({width:390,height:844});
    await page.locator('#rvErrorOpen').click();await page.locator('#rvMistakes').click();await page.locator('#rvErrorClose').click();
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('gambit-review-v82')));
    const item=saved.find(x=>x.played==='g2g4');assert.ok(item);
    const row=page.locator('#rvCollection .rv-item').filter({hasText:'g4'});await row.getByText('Повторить',{exact:true}).click();
    await page.locator('#rvDrillShow').click();assert.equal(await page.locator('#rvDrillBoard .an-arrow').count(),1);
    await page.locator('#rvDrillBoard [data-pos="'+item.best.slice(0,2)+'"]').click();
    await page.locator('#rvDrillBoard [data-pos="'+item.best.slice(2,4)+'"]').click();
    await page.waitForFunction(()=>!document.querySelector('#rvDrillShow').disabled,{},{timeout:45000});
    const updated=await page.evaluate(()=>JSON.parse(localStorage.getItem('gambit-review-v82')));
    assert.equal(updated.find(x=>x.id===item.id).attempts,1);
    assert.equal(updated.find(x=>x.id===item.id).solved,true);
    await page.locator('#rvDrillClose').click();
    await page.locator('#rvMoves button[data-ply="0"]').click();await page.locator('#rvVariant').click();await page.locator('#rvVarNext').click();
    assert.match(await page.locator('#rvPly').textContent(),/Вариант · 1/);
    await page.locator('#rvVarReturn').click();
    await page.locator('#rvImport summary').click();await page.locator('#rvLink').fill(fixture.url);await page.locator('#rvFind').click();
    await page.waitForFunction(()=>document.querySelector('#rvCancelImport').disabled&&document.querySelector('#rvImportStatus').textContent.includes('послематчевые'));
    assert.equal(await page.locator('#rvProgress').getAttribute('value'),'0');
    await page.locator('#rvBudget').selectOption('deep');
    const stopped=await page.evaluate(()=>{document.querySelector('#rvAnalyze').click();const active=!document.querySelector('#rvStop').disabled;document.querySelector('#rvStop').click();return active});
    assert.equal(stopped,true);assert.match(await page.locator('#rvStatus').textContent(),/остановлен/);
    await tab('train');assert.equal(await page.evaluate(()=>localStorage.getItem('gambit-academy-v2')),legacy);
    await page.reload();await page.locator('#gambit2[data-ui=ready]').waitFor();await tab('review');assert.match(await page.locator('#rvCollection').textContent(),/g4/);
    await page.setViewportSize({width:1440,height:900});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.deepEqual(errors,[]);console.log(name,'game review: PGN, mocked archive, actual WASM, chart, errors, drill, cancellation, persisted collection passed');
  }finally{await b.close()}
}
