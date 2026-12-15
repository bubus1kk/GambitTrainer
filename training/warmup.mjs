import {CATEGORIES,DEFENSE_CATEGORIES} from '../tactics/data.mjs';
import {REAL_CATEGORIES} from '../tactics/real-categories.mjs?v=980';
import {difficulty} from '../tactics/difficulty.mjs?v=920';
export const ALL=[...CATEGORIES,...DEFENSE_CATEGORIES,...REAL_CATEGORIES].map(c=>c[0]);
export const WARM_GROUPS={
 awareness:['threat','defenseScan','blindDefense','realQuiet'],
 protection:['defense','retreat','guard','counterCapture','escapeFork','keepGuard','unpin','realDefense','realSaveDraw'],
 trades:['safeCapture','exchange','avoidTrade','safeExchange','hanging','advantage','realCaptureDefender','realDeflection','realIntermezzo'],
 king:['preventMate','backRank','mate','pawn','realMate','realEndgame','realUnderpromotion','realZugzwang'],
 tactics:['fork','pin','discovery','discoveryCheck','realSkewer','realXRay','realDoubleCheck','realInterference','realAttraction','realClearance']
};
const BASE={awareness:19,protection:28,trades:23,king:17,tactics:13};
export const family=c=>Object.keys(WARM_GROUPS).find(g=>WARM_GROUPS[g].includes(c));
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
export function warmWeights(events=[]){
 const raw={};
 for(const [g,cats] of Object.entries(WARM_GROUPS)){
  const tail=events.filter(e=>cats.includes(e.category)).slice(-12);
  const rate=tail.length>=3?tail.filter(e=>e.outcome==='clean').length/tail.length:null;
  raw[g]=BASE[g]*(rate===null?1:clamp(1.35-rate,.75,1.65));
 }
 const sum=Object.values(raw).reduce((a,b)=>a+b,0);
 return Object.fromEntries(Object.entries(raw).map(([g,w])=>[g,w/sum*100]));
}
export function nextWarm(session,events=[],generated={},random=Math.random){
 const items=session.items.filter(i=>ALL.includes(i.category)),cycle=items.slice(Math.floor(items.length/ALL.length)*ALL.length);
 const seen=new Set(cycle.map(i=>i.category)),last=items.at(-1),w=warmWeights(events);
 const candidates=ALL.filter(c=>!seen.has(c));
 const others=candidates.filter(c=>family(c)!==family(last?.category));
 const pool=others.length?others:candidates;
 const counts={};for(const i of cycle){const g=family(i.category);counts[g]=(counts[g]||0)+1}
 const scored=pool.map(category=>{
  const g=family(category),tail=events.filter(e=>e.category===category).slice(-5);
  const weakness=tail.length?1-tail.filter(e=>e.outcome==='clean').length/tail.length:0.5;
  return {category,score:(cycle.length+1)*w[g]/100-(counts[g]||0)+weakness*.65+random()*.8};
 }).sort((a,b)=>b.score-a.score);
 const category=scored[0].category,base=difficulty(generated,category).level;
 const level=base===1&&items.length>=4&&random()<.18?2:base;
 const densities=['sparse','medium','dense'],available=densities.filter(x=>x!==last?.density);
 const density=available[Math.floor(random()*available.length)];
 return {id:'warm:'+session.startedAt+':'+session.items.length,category,level,density,outcome:null,task:null,mistake:false,assisted:false};
}
export function warmRecent(state){
 const items=[...state.sessions.flatMap(s=>s.items||[]),...(state.active?.items||[])];
 return items.filter(i=>i.fen).slice(-192).map(i=>({fen:i.fen,signature:i.signature||''}));
}
