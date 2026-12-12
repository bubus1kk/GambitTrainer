// Outcomes are counted once per generated exercise, not once per click.
export const MODES=['adaptive','1','2','3'];
export function normalizeMode(m){return MODES.includes(m)?m:'adaptive'}
export function difficulty(state,category){
 const r=state.difficulty?.[category]||{};
 const level=[1,2,3].includes(r.level)?r.level:1;
 return {level,clean:Number.isInteger(r.clean)&&r.clean>=0&&r.clean<5?r.clean:0,errors:Number.isInteger(r.errors)&&r.errors>=0&&r.errors<2?r.errors:0};
}
export function modeFor(state,category){return normalizeMode(state.modes?.[category])}
export function setMode(state,category,mode){return {...state,modes:{...state.modes,[category]:normalizeMode(mode)}}}
export function recordOutcome(state,category,level,outcome,adaptive){
 if(![1,2,3].includes(level)||!['clean','error','assisted','skip'].includes(outcome))return state;
 const old=state.byLevel?.[category]?.[level]||{},row={clean:0,error:0,assisted:0,skip:0,...old};
 row[outcome]=(Number(row[outcome])||0)+1;
 const next={...state,byLevel:{...state.byLevel,[category]:{...state.byLevel?.[category],[level]:row}}};
 if(!adaptive)return next;
 const d=difficulty(state,category);
 if(d.level!==level)return next;
 if(outcome==='clean'){d.clean++;d.errors=0;if(d.clean===5){d.level=Math.min(3,d.level+1);d.clean=0}}
 else if(outcome==='error'){d.errors++;d.clean=0;if(d.errors===2){d.level=Math.max(1,d.level-1);d.errors=0}}
 else {d.clean=0;d.errors=0}
 return {...next,difficulty:{...state.difficulty,[category]:d}};
}
export function requestedLevel(state,category,mode){return normalizeMode(mode)==='adaptive'?difficulty(state,category).level:Number(mode)}
// All-category mode chooses a real category before selecting its personal level.
export function chooseCategory(categories,selected,random=Math.random){return selected==='all'?categories[Math.min(categories.length-1,Math.floor(random()*categories.length))][0]:selected}
