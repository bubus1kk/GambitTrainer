import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,unlinkSync,mkdirSync} from 'node:fs';
const index=readFileSync('index.html','utf8');
assert.equal(readFileSync('release-903.html','utf8'),index,'release must match canonical entry');
const base='http://127.0.0.1:8765/';
const legacy='legacy-sw-test.js';
// Reproduce a still-active cache-first worker that serves old HTML at the original address.
writeFileSync(legacy,"self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));self.addEventListener('fetch',e=>{if(e.request.url===self.registration.scope)e.respondWith(new Response('<title>Old 9.0</title><p>Old cached shell</p>',{headers:{'Content-Type':'text/html'}}))});");
mkdirSync('test-artifacts',{recursive:true});
try{
 for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
  const b=await type.launch({headless:true});
  try{
   const ctx=await b.newContext({viewport:{width:393,height:852},reducedMotion:'no-preference'}),p=await ctx.newPage(),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.goto(base+'release-903.html');
   await p.locator('#gambit2[data-ui=ready]').waitFor();
   if(name==='chromium'){
    await p.evaluate(async script=>{await navigator.serviceWorker.register('./'+script);await navigator.serviceWorker.ready},legacy);
    await p.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('legacy-sw-test.js'));
    await p.goto(base);assert.match(await p.title(),/Old 9.0/);
    await p.goto(base+'release-903.html');
    await p.locator('#gambit2[data-ui=ready]').waitFor();
   }
   assert.equal(await p.locator('meta[name=gambit-release]').getAttribute('content'),'9.0.3');
   assert.equal(await p.locator('.ui-version-label').textContent(),'9.0.3');
   assert.deepEqual(await p.locator('#uiNav svg').evaluateAll(els=>els.map(e=>e.getAttribute('class'))),['lucide lucide-house','lucide lucide-book-open','lucide lucide-gamepad-2','lucide lucide-chart-no-axes-combined']);
   for(const width of [320,375,393,430]){
    await p.setViewportSize({width,height:852});
    for(const [r,id] of [['home','gHome'],['learnHub','gLearnHub'],['analysisHub','gAnalysisHub'],['play','gPlay']]){
     await p.locator('#uiNav [data-route='+r+']').click();await p.locator('#'+id).waitFor();
     assert.equal(await p.locator('#gambit2>section:visible').count(),1);
    }
    await p.locator('#uiAntiTilt > summary').click();
    const m=await p.locator('#plManual').evaluate(el=>({display:getComputedStyle(el).display,columns:getComputedStyle(el).gridTemplateColumns.split(' ').length,buttons:[...el.querySelectorAll('button')].map(b=>{const r=document.createRange();r.selectNodeContents(b);return {name:b.textContent,nowrap:getComputedStyle(b).whiteSpace,fit:r.getBoundingClientRect().width<=b.clientWidth&&b.scrollWidth<=b.clientWidth+1}})}));
    assert.equal(m.display,'grid');assert.equal(m.columns,2);assert.ok(m.buttons.every(b=>b.nowrap==='nowrap'&&b.fit),JSON.stringify(m));
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    assert.equal(await p.locator('#uiNav button[aria-current=page]').evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
    if(width===393)await p.screenshot({path:'test-artifacts/'+name+'-903-result.png',fullPage:true});
    await p.locator('#uiAntiTilt > summary').click();
   }
   assert.deepEqual(errors,[]);
   console.log(name,'release 9.0.3: old-cache escape, official icons, compact nav, two columns and unbroken labels passed');
  }finally{await b.close()}
 }
}finally{unlinkSync(legacy)}
