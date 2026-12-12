import {Chess} from '../vendor/chess/chess.mjs';
import {classify,errorsOf,scoreCp} from './model.mjs';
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
const names={p:'пешку',n:'коня',b:'слона',r:'ладью',q:'ферзя'};
export function describeMove(record,results,i){
 const r=moveReview(record,results,i);if(!r)return i?'Оценка появится после анализа.':'Выбери ход на графике или в ленте.';
 if(r.level==='best')return 'Совпадает с рекомендацией движка.';
 if(r.level==='good')return 'Существенного ухудшения оценки не обнаружено.';
 if(r.mateLost)return 'Этот ход допускает форсированный мат соперника.';
 if(r.mateMissed)return 'После хода движок больше не находит прежний форсированный мат.';
 let reason='Потеря оценки ≈ '+(r.loss/100).toFixed(2).replace('.',',')+' пешки.';
 const reply=results[i]?.best;
 if(reply){try{const g=new Chess(record.fens[i]);const m=g.move({from:reply.slice(0,2),to:reply.slice(2,4),promotion:reply[4]});reason+=' Возможный ответ: '+m.san+(m.captured&&names[m.captured]?' (взятие '+({p:'пешки',n:'коня',b:'слона',r:'ладьи',q:'ферзя'})[m.captured]+')':m.san.includes('+')?' (шах)':'')+'.'}catch{}}
 return reason;
}
