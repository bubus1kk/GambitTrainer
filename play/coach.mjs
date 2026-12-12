import {Chess} from '../vendor/chess/chess.mjs';
import {moveUci,pvSan} from '../engine/position.mjs';
import {exchange} from '../tactics/rules.mjs?v=910';
const names={p:'пешку',n:'коня',b:'слона',r:'ладью',q:'ферзя',k:'короля'};
const make=(g,u)=>g.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});
const score=(r,color)=>{if(!r?.info)return null;const i=r.info;return (i.kind==='mate'?Math.sign(i.value)*10000:i.value)*(color==='w'?1:-1)};
export function tacticalRisk(fen,u){
 const g=new Chess(fen),m=make(g,u);
 if(g.isGameOver())return null;
 let best=null;
 for(const reply of g.moves({verbose:true})){
  if(!reply.captured)continue;
  const gain=exchange(g,reply.to);
  if(gain.gain>=3&&gain.line[0]===moveUci(reply)&&(!best||gain.gain>best.gain))best={gain:gain.gain,reply:moveUci(reply),san:reply.san,piece:reply.captured,square:reply.to};
 }
 return best;
}
export function assess({fen,u,before,after,color}){
 const g=new Chess(fen),m=make(g,u),risk=tacticalRisk(fen,u),a=score(before,color),b=score(after,color);
 const loss=a===null||b===null?null:a-b;
 const forced=after?.info?.kind==='mate'&&b<0&&!(before?.info?.kind==='mate'&&a<0);
 // A capture is not necessarily a blunder: compare engine scores where available.
 if(!forced&&!(loss!==null&&loss>=100)&&!(loss===null&&risk&&risk.gain>=3))return null;
 const severity=forced||loss!==null&&loss>=200?'Зевок':loss===null?'Опасный ход':'Ошибка';
 let reason;
 if(forced)reason='После этого хода у соперника появляется форсированный мат по оценке движка.';
 else if(risk)reason='Соперник может взять '+names[risk.piece]+' ходом '+risk.san+'. Локальный размен на '+risk.square+' даёт ему до '+risk.gain+' пешек по материалу.';
 else {const replyMove=g.moves({verbose:true}).find(m=>moveUci(m)===after?.best);reason=replyMove?.captured?'В варианте движка соперник отвечает взятием ('+replyMove.san+'). Проследи дальнейший размен.':replyMove?.san.includes('+')?'В варианте движка соперник отвечает шахом '+replyMove.san+' и перехватывает инициативу.':'Оценка позиции ухудшается. Это позиционная оценка движка, а не доказанная потеря конкретной фигуры.'}
 const reply=after?.best||risk?.reply||null;
 const line=after?.info?.pv?.length?pvSan(Chess,g.fen(),after.info.pv,4):risk?.san||'';
 if(line)reason+=' Возможное продолжение: '+line+'.';
 if(loss!==null&&!forced)reason+=' Потеря оценки: около '+(loss/100).toFixed(1)+' пешки.';
 const best=before?.best&&before.best!==u?before.best:null;
 const alternative=best?pvSan(Chess,fen,[best]):'';
 if(alternative)reason+=' Вместо этого рассмотри '+alternative+'.'.replace('рассмотри','рассмотри');
 return {severity,reason,u,best,reply,loss,alternative,risk,symbol:severity==='Зевок'?'??':severity==='Ошибка'?'?':'?!'};
}
