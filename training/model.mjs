// Pure scheduler. All timestamps are epoch milliseconds; day intervals are elapsed time, not calendar days.
export const DAY=86400000;
export const INTERVALS=[1,3,7,14,30];
export const BASE=Object.freeze({defense:30,safeCapture:25,pin:20,preventMate:15,fork:10});
export const GROUPS=Object.freeze({defense:['defense'],safeCapture:['safeCapture'],pin:['pin','unpin'],preventMate:['preventMate','backRank'],fork:['fork']});
export const KEY='gambit-training-v83';
export function empty(){return {cards:{},events:[],sessions:[],active:null}}
const count=n=>Number.isFinite(n)?Math.max(0,Math.floor(n)):0;
function validActive(s){return s&&Number.isFinite(s.startedAt)&&[600000,900000].includes(s.targetMs)&&Number.isFinite(s.elapsedMs)&&s.elapsedMs>=0&&s.elapsedMs<=s.targetMs&&Array.isArray(s.items)&&s.items.every(i=>i&&typeof i.id==='string'&&['clean','assisted','skip'].includes(i.outcome))&&(!s.current||(typeof s.current.id==='string'&&[null,'clean','assisted','skip'].includes(s.current.outcome)))}
export function read(storage){
  try{const x=JSON.parse(storage.getItem(KEY)||'null');if(!x||typeof x!=='object')return empty();return {cards:x.cards&&typeof x.cards==='object'&&!Array.isArray(x.cards)?x.cards:{},events:Array.isArray(x.events)?x.events.filter(e=>e&&typeof e.id==='string'&&Number.isFinite(e.at)&&['clean','assisted','skip'].includes(e.outcome)).slice(-3000):[],sessions:Array.isArray(x.sessions)?x.sessions.filter(s=>s&&Number.isFinite(s.startedAt)&&Number.isFinite(s.endedAt)).slice(-100):[],active:validActive(x.active)?x.active:null}}catch{return empty()}
}
export function cardFor(state,id,legacy={}){
  const c=state.cards[id];if(c&&typeof c==='object'&&Number.isFinite(c.due))return {...c,streak:count(c.streak),lastAt:Number(c.lastAt)||0,dirty:!!c.dirty};
  const old=legacy[id]||{};
  return {streak:old.pure&&!old.review?1:0,due:old.solved&&!old.review&&Number.isFinite(old.lastAt)?old.lastAt+DAY:0,lastAt:old.lastAt||0,dirty:!!old.review};
}
export function applyEvent(state,{id,kind,pure=false,at},legacy={}){
  if(!['wrong','hint','solved','skip'].includes(kind)||typeof id!=='string'||!Number.isFinite(at))return state;
  const c=cardFor(state,id,legacy);
  let row={...c,lastAt:at},events=state.events;
  if(kind==='solved'&&pure){
    row.streak=Math.min(INTERVALS.length,count(c.streak)+1);row.due=at+INTERVALS[row.streak-1]*DAY;row.dirty=false;
  }else{row.streak=0;row.due=at;row.dirty=true}
  if(kind==='solved'||kind==='skip')events=[...events,{id,at,outcome:kind==='skip'?'skip':pure?'clean':'assisted'}].slice(-3000);
  return {...state,cards:{...state.cards,[id]:row},events};
}
export function stats(tasks,state,legacy,now){
  const byId=new Map(tasks.map(t=>[t.id,t.category]));
  const rows={};
  for(const t of tasks){const r=rows[t.category]||(rows[t.category]={total:0,solved:0,pure:0,due:0,attempts:0,wrong:0,recent:[],targetLevel:1});const old=legacy[t.id]||{},c=cardFor(state,t.id,legacy);r.total++;r.solved+=+!!old.solved;r.pure+=+!!old.pure;r.attempts+=count(old.attempts);r.wrong+=count(old.wrong);r.due+=+(c.due<=now)}
  for(const e of state.events){const r=rows[byId.get(e.id)];if(r){r.recent.push(e.outcome);if(r.recent.length>5)r.recent.shift()}}
  for(const [category,r] of Object.entries(rows)){
    const max=Math.max(...tasks.filter(t=>t.category===category).map(t=>t.level));
    // Require demonstrated clean attempts; historical "pure once" is not a current streak.
    const recent=r.recent,tail=recent.slice(-3);r.clean=recent.filter(x=>x==='clean').length;
    r.rate=recent.length?r.clean/recent.length:null;
    r.targetLevel=tail.length===3&&tail.every(x=>x==='clean')?Math.min(max,2):1;
    if(max>=3&&recent.length===5&&recent.every(x=>x==='clean'))r.targetLevel=3;
    r.weak=recent.length>=3&&r.rate<0.6;
  }
  return rows;
}
export function weights(rows){
  const raw={};for(const [g,w] of Object.entries(BASE)){
    const recent=GROUPS[g].flatMap(c=>rows[c]?.recent||[]);
    // Small samples leave the initial ratio unchanged. Clamp adjustment to avoid starving a group.
    const rate=recent.length>=3?recent.filter(x=>x==='clean').length/recent.length:null;
    raw[g]=w*(rate===null?1:Math.max(.7,Math.min(1.7,1.3-rate)));
  }
  const total=Object.values(raw).reduce((a,b)=>a+b,0);
  return Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,v/total*100]));
}
export function groupOf(category){return Object.keys(GROUPS).find(g=>GROUPS[g].includes(category))||null}
function priority(t,state,legacy,rows,now){
  const c=cardFor(state,t.id,legacy),old=legacy[t.id]||{},target=rows[t.category]?.targetLevel||1;
  return (c.dirty||old.review?1000:0)+(c.due<=now?250:0)+(!old.solved?80:0)-Math.abs(t.level-target)*35+Math.min(50,Math.max(0,(now-c.due)/DAY))-(c.lastAt?0:1);
}
export function recommend(tasks,state,legacy,now,rows=stats(tasks,state,legacy,now)){
  const sorted=[...tasks].sort((a,b)=>priority(b,state,legacy,rows,now)-priority(a,state,legacy,rows,now)||a.id.localeCompare(b.id));
  return sorted[0]||null;
}
export function pickWarm(tasks,state,legacy,session,now){
  const rows=stats(tasks,state,legacy,now),w=weights(rows),counts={},seen=new Set(session.items.map(x=>x.id));
  for(const x of session.items){const g=groupOf(tasks.find(t=>t.id===x.id)?.category);if(g)counts[g]=(counts[g]||0)+1}
  // Prefer unseen positions across the whole warmup pool before cycling repeats.
  let pool=tasks.filter(t=>groupOf(t.category)&&!seen.has(t.id));
  if(!pool.length)pool=tasks.filter(t=>groupOf(t.category)&&t.id!==session.current?.id&&t.id!==session.items.at(-1)?.id);
  if(!pool.length)return null;
  const groups=Object.keys(w).filter(g=>pool.some(t=>groupOf(t.category)===g));
  const n=session.items.length+1;
  groups.sort((a,b)=>(n*w[b]/100-(counts[b]||0))-(n*w[a]/100-(counts[a]||0)));
  const g=groups[0];
  return recommend(pool.filter(t=>groupOf(t.category)===g),state,legacy,now,rows);
}
export function startSession(minutes,now){
  return {startedAt:now,targetMs:(minutes===15?15:10)*60000,elapsedMs:0,items:[],current:null};
}
export function activeElapsed(session,since,now){return Math.max(0,Math.min(session.targetMs,session.elapsedMs+(since===null?0:Math.max(0,now-since))))}
export function pauseSession(session,since,now){return {...session,elapsedMs:activeElapsed(session,since,now)}}
export function finishItem(session,outcome,now){
  if(!session.current||session.current.outcome)return session;
  const {id,category,level,density,task}=session.current;
  const item={id,outcome,at:now,...(category?{category,level,density,fen:task?.fen||'',signature:task?.signature||'',source:task?.source||''}:{})};
  return {...session,current:{...session.current,outcome},items:[...session.items,item]};
}
export function finishSession(state,session,now){
  const row={startedAt:session.startedAt,endedAt:now,targetMs:session.targetMs,elapsedMs:session.elapsedMs,items:session.items};
  return {...state,active:null,sessions:[...state.sessions,row].slice(-100)};
}
export function daily(events,now,days=14){
  const result=[];
  // Local calendar day boundaries; Date constructor handles daylight-saving changes.
  const today=new Date(now);
  for(let i=days-1;i>=0;i--){const a=new Date(today.getFullYear(),today.getMonth(),today.getDate()-i),b=new Date(today.getFullYear(),today.getMonth(),today.getDate()-i+1);let clean=0,other=0;for(const e of events)if(e.at>=+a&&e.at<+b){if(e.outcome==='clean')clean++;else other++}result.push({at:+a,clean,other})}
  return result;
}

// Generated warm-up outcomes belong to history, not to the fixed spaced-repetition deck.
export function recordWarmEvent(state,current,outcome,at){
 if(!current?.category||!['clean','assisted','skip'].includes(outcome))return state;
 return {...state,events:[...state.events,{id:current.id,category:current.category,level:current.level,outcome,at,generated:true}].slice(-3000)};
}
