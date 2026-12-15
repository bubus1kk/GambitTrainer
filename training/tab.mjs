import {REAL_CATEGORIES} from '../tactics/real-categories.mjs?v=980';
import {TASKS,CATEGORIES,DEFENSE_CATEGORIES} from '../tactics/data.mjs';
import {nextWarm,warmRecent,warmWeights} from './warmup.mjs?v=980';
import {readProgress} from '../tactics/progress.mjs';
import {readGenerated,totals} from '../tactics/generated-progress.mjs?v=960';
import {difficulty} from '../tactics/difficulty.mjs?v=920';
import {read as readPersonal} from '../review/collection.mjs';
import {KEY,read,cardFor,applyEvent,stats,weights,recommend,pickWarm,startSession,activeElapsed,pauseSession,finishItem,finishSession,daily,recordWarmEvent} from './model.mjs?v=970';
const root=document.getElementById('gambit2'),$=id=>document.getElementById(id);
const allCategories=[...CATEGORIES,...DEFENSE_CATEGORIES,...REAL_CATEGORIES],titles=Object.fromEntries(allCategories.map(([id,title])=>[id,title]));
const groupNames={awareness:'Внимание к угрозам',protection:'Защита фигур',trades:'Взятия и размены',king:'Безопасность короля',tactics:'Тактические комбинации'};
const levelNames={1:'лёгкие',2:'средние',3:'трудные'};
let storage=null;try{storage=localStorage}catch{}
let state=read(storage),legacy=readProgress(storage),since=null,tab='train',nextRecommendation=null,lastCheckpoint=0;
const now=()=>Date.now(),text=(id,v)=>{$(id).textContent=v};
const element=(tag,content='',cls='')=>{const el=document.createElement(tag);el.textContent=content;if(cls)el.className=cls;return el};
const taskBy=id=>TASKS.find(t=>t.id===id);
const running=()=>state.active&&since!==null;
function persist(){try{storage.setItem(KEY,JSON.stringify(state))}catch{storage=null}}
function lock(value){root.dispatchEvent(new CustomEvent('gambit:training-lock',{detail:{lock:value}}))}
function openTask(id,locked=false){
  if(!taskBy(id))return;
  root.dispatchEvent(new CustomEvent('gambit:training-request',{detail:{id,lock:locked}}));
  if(tab!=='tactics')root.querySelector('[data-tab="tactics"]').click();
}
function openWarm(current){
  root.dispatchEvent(new CustomEvent('gambit:training-request',{detail:{lock:true,warm:{...current,history:warmRecent(state)}}}));
  if(tab!=='tactics')navigate('tactics');
}
function navigate(t){root.querySelector('[data-tab="'+t+'"]').click()}
function mmss(ms){const n=Math.max(0,Math.ceil(ms/1000));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')}
function describe(t){return titles[t.category]+' · '+levelNames[t.level]}
function updateWarm(){
  const s=state.active,bar=$('trWarmBar');
  bar.classList.toggle('hidden',!s);
  if(!s)return;
  const elapsed=activeElapsed(s,since,now());
  text('trClock',mmss(s.targetMs-elapsed));
  const clean=s.items.filter(i=>i.outcome==='clean').length;
  text('trWarmCount','Задач: '+s.items.length+' · чисто: '+clean);
  $('trWarmProgress').max=s.targetMs;$('trWarmProgress').value=elapsed;
  $('trWarmNext').disabled=!running()||$('taBoard').dataset.state==='moving';
  $('trWarmNext').textContent=s.current?.outcome?'Следующая':'Пропустить задачу';
  $('trWarmPause').textContent=running()?'Пауза':'Продолжить';
  text('trWarmStatus',!running()?'Пауза':s.current?.outcome?'Разбор перед следующей задачей':s.current?.task?'':s.current?.failed?'Не удалось подобрать позицию. Можно пропустить.':'Подбираю новую позицию…');
}
function renderDashboard(){
  const n=now(),rows=stats(TASKS,state,legacy,n),list=Object.values(rows);
  const recent=state.events.slice(-20),clean=recent.filter(e=>e.outcome==='clean').length;
  const generated=readGenerated(storage);text('trSolved',list.reduce((a,r)=>a+r.solved,0)+totals(generated).solved);
  text('trDue',list.reduce((a,r)=>a+r.due,0));
  text('trAccuracy',recent.length?Math.round(clean/recent.length*100)+'% ('+recent.length+')':'Нет данных');
  text('trSessions',state.sessions.length);
  text('trStorage',storage?'История и расписание хранятся на этом устройстве.':'Хранилище недоступно: тренировка сохранится только до закрытия страницы.');
  const w=warmWeights(state.events),weightsEl=$('trWeights');weightsEl.replaceChildren();
  for(const [id,p] of Object.entries(w)){
    const row=element('div','','tr-weight'),track=element('div','','track'),fill=element('div','','fill');
    fill.style.width=p+'%';track.append(fill);row.append(element('span',groupNames[id]),element('strong',Math.round(p)+'%'),track);weightsEl.append(row);
  }
  $('trStart').disabled=!!state.active;$('trResumeBar').classList.toggle('hidden',!state.active);
  $('trMinutes').disabled=!!state.active;
  text('trSessionInfo',state.active?'Незавершённая разминка · осталось '+mmss(state.active.targetMs-activeElapsed(state.active,since,n)):'Готов к новой разминке.');
  nextRecommendation=recommend(TASKS,state,legacy,n,rows);
  const rec=$('trRecommendation');rec.replaceChildren();
  if(nextRecommendation){const c=cardFor(state,nextRecommendation.id,legacy);rec.append(element('strong',describe(nextRecommendation)),element('p',c.dirty?'Приоритет: ошибка или подсказка.':c.due<=n?'Приоритет: задача ещё не изучена или подошёл срок повторения.':'Все интервалы актуальны; можно потренироваться дополнительно.','mut'))}
  $('trPractice').disabled=!nextRecommendation;
  const personal=readPersonal(storage),unresolved=personal.filter(x=>!x.solved).length;
  text('trPersonal','Ошибки из своих партий: '+unresolved+' на повторение из '+personal.length+'. Категории не определяются автоматически по потере оценки.');
  const categories=$('trCategories');categories.replaceChildren();
  const order=[...allCategories].sort(([a],[b])=>+!!rows[b]?.weak-+!!rows[a]?.weak||(rows[b]?.due||0)-(rows[a]?.due||0));
  for(const [id,title] of order){
    const r=rows[id]||{total:0,solved:0,wrong:0,due:0,recent:[],clean:0,targetLevel:difficulty(generated,id).level};
    const row=element('div','','tr-cat'),details=element('div'),heading=element('strong',title);
    if(r.weak)heading.classList.add('tr-weak');
    const rate=r.recent.length?r.clean+'/'+r.recent.length+' чистых':'нет новых попыток';
    details.append(heading);if(r.total)details.append(element('div','Повторение: '+r.solved+'/'+r.total+' · к повторению '+r.due,'mut'));else details.append(element('div','Новые позиции · '+levelNames[r.targetLevel],'mut'));
    const gen=generated.counts[id],d=difficulty(generated,id);if(gen?.solved||gen?.wrong){details.append(element('div','Новые позиции: '+(gen.solved||0)+' решено · '+(gen.wrong||0)+' ошибок','mut'));details.append(element('div','Адаптивный уровень: '+['','лёгкий','средний','сложный'][d.level],'mut'));for(const n of [1,2,3]){const r=generated.byLevel?.[id]?.[n];if(r)details.append(element('div',['','Лёгкие','Средние','Сложные'][n]+': '+r.clean+' чистых · '+r.error+' с ошибкой · '+r.assisted+' с подсказкой · '+r.skip+' пропусков','mut'))}}
    const btn=element('button','Тренировать');btn.type='button';btn.onclick=()=>{root.dispatchEvent(new CustomEvent('gambit:practice-category',{detail:{category:id}}));navigate('tactics')};
    row.append(details,btn);categories.append(row);
  }
  const graph=$('trChart');graph.replaceChildren();
  const days=daily(state.events,n),max=Math.max(1,...days.map(d=>d.clean+d.other));
  for(const d of days){
    const date=new Date(d.at),row=element('div','','tr-day'),bars=element('div','','tr-day-bars'),a=element('span','','tr-other'),b=element('span','','tr-clean');
    a.style.height=(d.other/max*100)+'%';b.style.height=(d.clean/max*100)+'%';
    bars.append(a,b);row.append(bars,element('span',String(date.getDate())));
    row.title=date.toLocaleDateString('ru-RU')+': чисто '+d.clean+', остальные '+d.other;row.setAttribute('aria-label',row.title);graph.append(row);
  }
  const hist=$('trHistory');hist.replaceChildren();
  if(!state.sessions.length)hist.append(element('p','Истории пока нет.','mut'));
  for(const s of [...state.sessions].reverse().slice(0,12)){
    const items=Array.isArray(s.items)?s.items:[],clean=items.filter(x=>x.outcome==='clean').length;
    const row=element('div','','tr-history-row');row.append(element('strong',new Date(s.startedAt).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'})),element('div',mmss(s.elapsedMs||0)+' / '+mmss(s.targetMs||0)+' · задач '+items.length+' · чисто '+clean+' · пропущено '+items.filter(x=>x.outcome==='skip').length,'mut'));hist.append(row);
  }
  updateWarm();
}
function checkpoint(t=now()){
  if(!running())return;
  state={...state,active:pauseSession(state.active,since,t)};since=t;lastCheckpoint=t;persist();
}
function pause(){
  if(!running())return;
  checkpoint();since=null;lock(false);persist();renderDashboard();
}
function end(){
  if(!state.active)return;
  const t=now();if(running())checkpoint(t);since=null;
  state=finishSession(state,state.active,t);lock(false);persist();renderDashboard();
}
function next(){
  const s=state.active;if(!s||!running()||$('taBoard').dataset.state==='moving')return;
  const t=now();if(activeElapsed(s,since,t)>=s.targetMs){end();return}
  if(s.current&&!s.current.outcome){state=s.current.category?recordWarmEvent(state,s.current,'skip',t):applyEvent(state,{id:s.current.id,kind:'skip',at:t},legacy);state={...state,active:finishItem(s,'skip',t)}}
  const current=nextWarm(state.active,state.events,readGenerated(storage));
  state={...state,active:{...state.active,current}};
  checkpoint(t);openWarm(current);updateWarm();
}
function resume(){
  if(!state.active||running()||document.hidden)return;
  if(state.active.elapsedMs>=state.active.targetMs){end();return}
  since=now();lastCheckpoint=since;
  if(!state.active.current||state.active.current.outcome){next();return}
  if(!state.active.current.category){state={...state,active:{...state.active,current:null}};next();return}
  openWarm(state.active.current);updateWarm();
}
$('trStart').onclick=()=>{if(state.active)return;state={...state,active:startSession(+$('trMinutes').value,now())};persist();resume()};
$('trResume').onclick=resume;$('trEnd').onclick=end;
$('trWarmNext').onclick=next;$('trWarmPause').onclick=()=>{if(running()){pause();navigate('training')}else resume()};
$('trWarmFinish').onclick=()=>{end();navigate('training')};
$('trPractice').onclick=()=>{if(nextRecommendation)openTask(nextRecommendation.id)};
$('trPersonalOpen').onclick=()=>navigate('review');
root.addEventListener('gambit:warm-ready',e=>{
  if(!running()||state.active.current?.id!==e.detail.id)return;
  const current={...state.active.current,task:e.detail.task,failed:false};
  state={...state,active:{...state.active,current}};checkpoint();updateWarm();
});
root.addEventListener('gambit:warm-failed',e=>{
  if(!running()||state.active.current?.id!==e.detail.id)return;
  state={...state,active:{...state.active,current:{...state.active.current,failed:true}}};persist();updateWarm();
});
root.addEventListener('gambit:tactic-event',e=>{
  const d=e.detail;
  if(d.warmId){
    const s=state.active;if(!running()||s.current?.id!==d.warmId||s.current.outcome)return;
    const current={...s.current,mistake:s.current.mistake||d.kind==='wrong',assisted:s.current.assisted||d.kind==='hint'};
    state={...state,active:{...s,current}};
    if(d.kind==='solved'){const outcome=d.pure&&!current.mistake&&!current.assisted?'clean':'assisted';state=recordWarmEvent(state,current,outcome,d.at);state={...state,active:finishItem(state.active,outcome,d.at)};checkpoint(d.at)}
    persist();updateWarm();return;
  }
  if(!taskBy(d.id))return;
  state=applyEvent(state,d,legacy);
  legacy={...legacy,[d.id]:d.row};
  if(running()&&state.active.current?.id===d.id&&d.kind==='solved'&&!state.active.current.outcome){
    state={...state,active:finishItem(state.active,d.pure?'clean':'assisted',d.at)};checkpoint(d.at);
  }
  persist();if(tab==='training')renderDashboard();else updateWarm();
});
root.addEventListener('gambit:tab',e=>{
  tab=e.detail.tab;
  if(tab!=='tactics'&&running())pause();
  if(tab==='training')renderDashboard();
  else if(tab==='tactics')updateWarm();
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else if(tab==='training')renderDashboard()});
window.addEventListener('pagehide',pause);
setInterval(()=>{
  if(!running())return;
  const t=now();if(activeElapsed(state.active,since,t)>=state.active.targetMs){end();return}
  if(t-lastCheckpoint>=5000)checkpoint(t);
  updateWarm();
},1000);
renderDashboard();
