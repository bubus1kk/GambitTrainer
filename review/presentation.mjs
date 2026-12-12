import {explainPosition} from './explain.mjs?v=940';
import {classify,errorsOf} from './model.mjs';
export const reviewSymbols={inaccuracy:'?!',mistake:'?',blunder:'??',best:'✓',good:'·'};
const labels={inaccuracy:'Неточность',mistake:'Ошибка',blunder:'Зевок',best:'Лучший ход',good:'Хороший ход'};
export function moveReview(record,results,i){
 const m=record?.moves[i-1];if(!m)return null;
 const r=classify(results[i-1]?.info,results[i]?.info,m.color);if(!r)return null;
 const level=r.level||(results[i-1]?.best===m.uci?'best':'good');
 return {...r,level,label:labels[level],symbol:reviewSymbols[level]};
}
export function filteredErrors(record,results,only,level='all'){
 return record?errorsOf(record,results,only).filter(e=>level==='all'||e.level===level):[];
}
export function nextError(errors,ply,direction){
 return direction<0?([...errors].reverse().find(e=>e.ply<ply)?.ply??null):(errors.find(e=>e.ply>ply)?.ply??null);
}
export function explainMove(record,results,i){
 const r=moveReview(record,results,i);
 if(!r)return {reason:i?'Оценка появится после анализа.':'Выбери ход на графике или в ленте.',alternative:'',detail:''};
 try{return explainPosition(record,results,i,r)}catch{return {reason:'Не удалось получить конкретное объяснение для этой позиции.',alternative:'',detail:''}}
}
export function describeMove(record,results,i){const x=explainMove(record,results,i);return [x.reason,x.alternative,x.detail].filter(Boolean).join(' ')}
