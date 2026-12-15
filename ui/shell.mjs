import {KEY,read,validRoute,group,TITLES,LEARNING,FOCUS} from './model.mjs';
import {createMotion} from './motion.mjs?v=941';
import {TASKS} from '../tactics/data.mjs';
import {readProgress} from '../tactics/progress.mjs';
import {readGenerated,totals} from '../tactics/generated-progress.mjs?v=920';
import {read as readTraining,stats} from '../training/model.mjs?v=970';
const root=document.getElementById('gambit2'),$=id=>document.getElementById(id);
let storage=null;try{storage=localStorage}catch{}
let prefs=read(storage),route='train';
const motion=createMotion(root);
const small=matchMedia('(max-width:849px)'),system=matchMedia('(prefers-color-scheme:light)');
function save(){try{storage.setItem(KEY,JSON.stringify(prefs))}catch{storage=null;root.dataset.storageFailed='true'}}
function text(id,v){$(id).textContent=v}
function themeColor(){document.querySelector('meta[name=theme-color]').content=getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()}
function apply(){
 const d=document.documentElement.dataset;d.theme=prefs.theme;d.board=prefs.board;d.motion=prefs.motion?'on':'off';motion.setEnabled(prefs.motion);
 root.dataset.focus=prefs.focus&&small.matches&&FOCUS.includes(route)?'on':'off';themeColor();
}
function home(){
 const old=readProgress(storage),s=readTraining(storage),rows=Object.values(stats(TASKS,s,old,Date.now()));
 text('uiSolved',rows.reduce((n,x)=>n+x.solved,0)+totals(readGenerated(storage)).solved);
 text('uiDue',rows.reduce((n,x)=>n+x.due,0));text('uiSessions',s.sessions.length);
 text('uiContinueTitle',TITLES[prefs.lesson]);
 text('uiContinueText',prefs.lesson==='train'?($('gName').textContent||'12 гамбитов'):'Последний раздел');
 text('uiWarmStart',s.active?'Продолжить разминку':'Начать разминку');
}
function navigate(t){
 if(!validRoute(t))return;
 const button=root.querySelector('#gTabs [data-tab="'+t+'"]');
 button?.click();
 // The event normally synchronizes state; enforce visibility even if a cached bridge omitted a hub.
 if(route!==t||$('g'+t[0].toUpperCase()+t.slice(1))?.classList.contains('hidden'))update(t);
}
function update(t){
 const changed=route!==t;if(changed)motion.settle();route=t;
 const target='g'+t[0].toUpperCase()+t.slice(1);
 for(const section of Array.from(root.children).filter(el=>el.tagName==='SECTION'&&el.id)){const show=section.id===target;section.classList.toggle('hidden',!show);}
 if(changed&&t==='play')$('uiAntiTilt').open=false;
 if(t==='home')root.dataset.homeVisible='true';
 prefs.last=t;if(LEARNING.includes(t))prefs.lesson=t;save();
 root.dataset.route=t;
 text('uiLocation',TITLES[t]);
 const p=group(t);$('uiBack').classList.toggle('hidden',t===p);
 for(const b of $('uiNav').querySelectorAll('[data-primary]')){
  if(b.dataset.primary===p)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
 }
 apply();if(t==='home')home();
 if(changed){motion.enter($(target));window.scrollTo(0,0);requestAnimationFrame(()=>{if(route===t)window.scrollTo(0,0)})}
}
root.addEventListener('gambit:tab',e=>{if(validRoute(e.detail.tab))update(e.detail.tab)});
root.addEventListener('gambit:training-request',e=>{root.dataset.warmLock=e.detail.lock?'on':'off'});
root.addEventListener('gambit:training-lock',e=>{root.dataset.warmLock=e.detail.lock?'on':'off'});
root.addEventListener('click',e=>{
 const b=e.target.closest('button[data-route]');if(!b||!root.contains(b))return;
 const t=b.dataset.route;
 if(t==='practiceMate'||t==='practiceFork'||t==='practiceDefense'||t==='practiceReal'||t==='tactics'){root.dispatchEvent(new CustomEvent('gambit:practice-category',{detail:{category:t==='practiceMate'?'mate':t==='practiceFork'?'fork':t==='practiceDefense'?'defenseMix':t==='practiceReal'?'realMix':'all'}}));navigate('tactics');return}
 if(t==='collection'){navigate('review');$('rvCollection').scrollIntoView({block:'start'});return}
 navigate(t);
});
$('uiBack').onclick=()=>navigate(group(route));
$('uiContinue').onclick=()=>navigate(prefs.lesson);
$('uiWarmStart').onclick=()=>{
 navigate('training');
 const resume=$('trResumeBar');(resume.classList.contains('hidden')?$('trStart'):$('trResume')).click();
};
small.addEventListener?.('change',apply);system.addEventListener?.('change',themeColor);
const dialog=$('uiSettingsDialog');
function fill(){
 $('uiTheme').value=prefs.theme;$('uiBoardTheme').value=prefs.board;$('uiMotion').checked=prefs.motion;$('uiFocus').checked=prefs.focus;$('uiResume').checked=prefs.resume;$('uiBudget').value=prefs.budget;
}
function close(){if(dialog.open&&dialog.close)dialog.close();else dialog.removeAttribute('open')}
$('uiSettings').onclick=()=>{fill();if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');offlineStatus()};
$('uiSettingsClose').onclick=close;$('uiSettingsDone').onclick=close;
for(const [id,key,checkbox] of [['uiTheme','theme'],['uiBoardTheme','board'],['uiMotion','motion',true],['uiFocus','focus',true],['uiResume','resume',true],['uiBudget','budget']]){
 $(id).onchange=()=>{prefs={...prefs,[key]:checkbox?$(id).checked:$(id).value};if(key==='budget')for(const el of [$('anBudget'),$('rvBudget')]){if(!el.disabled)el.value=prefs.budget}save();apply()};
}
const CACHE='gambit-ui-9.8.1';
// Check existing registrations only; offline installation remains opt-in.
if('serviceWorker'in navigator)navigator.serviceWorker.getRegistration('./').then(reg=>reg?.update()).catch(()=>{});
async function offlineStatus(){
 if(!('serviceWorker'in navigator)||!('caches'in window)){text('uiOfflineStatus','Этот браузер не поддерживает офлайн-кеш.');$('uiOffline').disabled=true;return}
 try{if(await caches.has(CACHE))text('uiOfflineStatus','Ресурсы сохранены. Офлайн-режим готов.');else text('uiOfflineStatus','Для первой загрузки или обновления нужен интернет.')}catch{text('uiOfflineStatus','Не удалось проверить кеш.')}
}
$('uiOffline').onclick=async()=>{
 if(!('serviceWorker'in navigator))return;
 const b=$('uiOffline');b.disabled=true;text('uiOfflineStatus','Сохраняю файлы приложения и движка…');
 try{
  const reg=await navigator.serviceWorker.register('./sw.js');
  const w=reg.installing||reg.waiting||reg.active;
  if(!w)throw Error('Не удалось запустить кеширование.');
  if(!['activated','installed'].includes(w.state))await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{w.removeEventListener('statechange',check);reject(Error('Кеширование не завершилось. Повтори попытку.'))},60000);
   function check(){if(['activated','installed','redundant'].includes(w.state)){clearTimeout(timer);w.removeEventListener('statechange',check);w.state==='redundant'?reject(Error('Не удалось сохранить файлы.')):resolve()}}
   w.addEventListener('statechange',check);check();
  });
  if(!await caches.has(CACHE))throw Error('Кеш не создан. Попробуй обновить страницу.');
  text('uiOfflineStatus','Ресурсы сохранены. '+(reg.waiting?'Закрой и снова открой приложение для обновления.':'Можно тренироваться без интернета.'));
 }catch(e){text('uiOfflineStatus',e.message||'Ошибка кеширования.')}
 finally{b.disabled=false}
};
apply();fill();
for(const id of ['anBudget','rvBudget'])$(id).value=prefs.budget;
const initial=prefs.resume?prefs.last:'home';
root.dataset.ui='ready';navigate(initial);

