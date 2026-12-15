export const GENERATED_KEY='gambit-generated-v91';
export function readGenerated(storage){try{const x=JSON.parse(storage.getItem(GENERATED_KEY)||'{}');return {counts:x.counts&&typeof x.counts==='object'?x.counts:{},recent:Array.isArray(x.recent)?x.recent.filter(x=>typeof x==='string').slice(-96):[],difficulty:x.difficulty&&typeof x.difficulty==='object'?x.difficulty:{},modes:x.modes&&typeof x.modes==='object'?x.modes:{},byLevel:x.byLevel&&typeof x.byLevel==='object'?x.byLevel:{}}}catch{return {counts:{},recent:[],difficulty:{},modes:{},byLevel:{}}}}
export function generatedEvent(state,category,kind,pure=false){
 const old=state.counts[category]||{},row={solved:+old.solved||0,pure:+old.pure||0,wrong:+old.wrong||0,hints:+old.hints||0};
 if(kind==='solved'){row.solved++;if(pure)row.pure++}else if(kind==='wrong')row.wrong++;else if(kind==='hint')row.hints++;
 return {...state,counts:{...state.counts,[category]:row}};
}
export function totals(s){return Object.values(s.counts).reduce((a,r)=>({solved:a.solved+(+r.solved||0),pure:a.pure+(+r.pure||0)}),{solved:0,pure:0})}
