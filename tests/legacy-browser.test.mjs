import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
  const b=await type.launch({headless:true});
  try{
    const page=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto('http://127.0.0.1:8765/');
    await page.locator('#gambit2[data-ui=ready]').waitFor();await page.locator('#gTabs [data-tab=train]').evaluate(el=>el.click());await page.locator('#gBoard .sq').first().waitFor();
    const counts=await page.evaluate(()=>{
      const $=s=>document.querySelector(s),click=s=>{const el=$(s);if(!el)throw Error('Missing '+s);el.click()},tab=t=>click('#gTabs [data-tab='+t+']');
      const choose=(id,i)=>{const x=$(id);x.value=String(i);x.dispatchEvent(new Event('change',{bubbles:true}))};
      function solve(prefix,max){
        for(let i=0;i<max&&!$('#'+prefix+'Show').disabled;i++){
          click('#'+prefix+'Show');
          const board='#'+prefix+'Board';
          click(board+' .sq.hint');click(board+' .sq.goal');
        }
        if(!$('#'+prefix+'Show').disabled)throw Error('Not solved: '+prefix+' '+$('#'+prefix+'Select').value);
      }
      tab('train');click('#gGuide');
      for(let i=0;i<12;i++){choose('#gSelect',i);solve('g',10)}
      tab('mates');for(let i=0;i<9;i++){choose('#mSelect',i);solve('m',1)}
      tab('forks');for(let level=0;level<3;level++){click('#fLevels [data-level="'+level+'"]');for(let i=level*4;i<level*4+4;i++){choose('#fSelect',i);solve('f',3)}}
      tab('tips');for(let i=0;i<9;i++)click('#tipNext');if(!$('#tipNext').disabled)throw Error('Tips not completed');
      click('#tipChecklist input');
      tab('quiz');for(let i=0;i<8;i++){click('#gQuiz .quizanswer');click('#gQuiz .wide')}
      return [$('#gLearn').textContent,$('#gMateCount').textContent,$('#gForkCount').textContent,$('#gBest').textContent,$('#tipCheckCount').textContent];
    });
    assert.deepEqual(counts.slice(0,3),['12/12','9/9','12/12']);assert.match(counts[3],/\/8$/);assert.match(counts[4],/1 из 5/);
    await page.reload();await page.locator('#gambit2[data-ui=ready]').waitFor();await page.locator('#gTabs [data-tab=train]').evaluate(el=>el.click());await page.locator('#gBoard .sq').first().waitFor();
    assert.equal(await page.locator('#gLearn').textContent(),'12/12');assert.equal(await page.locator('#gMateCount').textContent(),'9/9');assert.equal(await page.locator('#gForkCount').textContent(),'12/12');
    await page.locator('#gTabs [data-tab=tips]').evaluate(el=>el.click());assert.equal(await page.locator('#tipChecklist input').first().isChecked(),true);
    assert.deepEqual(errors,[]);console.log(name,'all 12 gambits, 9 mates, 12 forks, tips, quiz, and persisted legacy progress passed');
  }finally{await b.close()}
}
