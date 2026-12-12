import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8').replace(",'home','learnHub','analysisHub']","]");
for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
 const b=await type.launch({headless:true});
 try{
  const p=await b.newPage({viewport:{width:393,height:852},reducedMotion:'no-preference'});const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/app.js?v=940',r=>r.fulfill({contentType:'text/javascript',body:app}));
  await p.goto('http://127.0.0.1:8765/?v=940');
  for(const [route,id] of [['home','gHome'],['learnHub','gLearnHub'],['analysisHub','gAnalysisHub'],['play','gPlay'],['home','gHome']]){
   await p.locator('#uiNav [data-route='+route+']').click();
   await p.locator('#'+id).waitFor({state:'visible'});
   assert.ok(await p.locator('#'+id).evaluate(el=>el.clientHeight>50));
   assert.equal(await p.locator('#gambit2>section:visible').count(),1);
  }
  assert.deepEqual(errors,[]);console.log(name,'mixed cache / legacy routing bridge: all primary screens visibly rendered');
 }finally{await b.close()}
}
