// Position-derived explanations, not an interpretation of Stockfish's hidden evaluation terms.
import {Chess} from '../vendor/chess/chess.mjs';
import {play,material} from './model.mjs';
import {moveUci} from '../engine/position.mjs';
const genitive={p:'пешки',n:'коня',b:'слона',r:'ладьи',q:'ферзя',k:'короля'};
const acc={p:'пешку',n:'коня',b:'слона',r:'ладью',q:'ферзя',k:'короля'};
const subject={p:'пешка',n:'конь',b:'слон',r:'ладья',q:'ферзь',k:'король'};
const values={p:1,n:3,b:3,r:5,q:9,k:0};
const other=c=>c==='w'?'b':'w';
const pieces=g=>g.board().flat().filter(Boolean);
const center=['d4','e4','d5','e5'];
const number=n=>String(n.toFixed(2)).replace('.',',');
const squares=s=>s.join(', ');
function legalMove(g,u){if(typeof u!=='string'||!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u))return null;try{return play(g,u)}catch{return null}}
function attack(g,p,to){
 const dx=to.charCodeAt(0)-p.square.charCodeAt(0),dy=+to[1]-+p.square[1],x=Math.abs(dx),y=Math.abs(dy);
 if(!x&&!y)return false;
 if(p.type==='p')return x===1&&dy===(p.color==='w'?1:-1);
 if(p.type==='n')return x*y===2;
 if(p.type==='k')return Math.max(x,y)===1;
 if(!(p.type==='q'&&(x===y||!x||!y)||p.type==='b'&&x===y||p.type==='r'&&(!x||!y)))return false;
 for(let i=1;i<Math.max(x,y);i++){const s=String.fromCharCode(p.square.charCodeAt(0)+Math.sign(dx)*i)+(+p.square[1]+Math.sign(dy)*i);if(g.get(s))return false}
 return true;
}
function passed(g,p){return p.type==='p'&&!pieces(g).some(x=>x.type==='p'&&x.color!==p.color&&Math.abs(x.square.charCodeAt(0)-p.square.charCodeAt(0))<=1&&(p.color==='w'?+x.square[1]>+p.square[1]:+x.square[1]<+p.square[1]))}
function facts(before,after,m){
 const out=[],c=m.color,p=after.get(m.to),old=before.get(m.from);
 const add=s=>{if(s&&!out.includes(s))out.push(s)};
 if(after.isCheckmate())return ['Этот ход ставит мат: король соперника под шахом и не имеет легальной защиты.'];
 if(after.isStalemate())return ['Ход приводит к пату: у соперника нет легальных ходов, но шаха нет. Партия заканчивается вничью.'];
 if(m.promotion)add('Пешка превращается в '+acc[m.promotion]+' на '+m.to+'.');
 if(m.flags.includes('k')||m.flags.includes('q'))add('Рокировка уводит короля с центральной вертикали и выводит ладью ближе к центру.');
 if(before.isCheck())add('Ход устраняет шах своему королю.');
 if(m.captured)add('Взятие '+genitive[m.captured]+' на '+m.to+(m.flags.includes('e')?' взятием на проходе':'')+'.');
 if(after.isCheck())add('Ход даёт шах — соперник обязан защищаться.');
 if(!m.captured&&['n','b'].includes(m.piece)&&m.from[1]===(c==='w'?'1':'8')&&m.to[1]!==m.from[1]&&('n'===m.piece?['b','g']:['c','f']).includes(m.from[0]))add('Ход выводит '+acc[m.piece]+' с начальной клетки '+m.from+' на '+m.to+' и вводишь фигуру в игру.');
 if(p&&old){
  if(m.piece!=='k'&&before.isAttacked(m.from,other(c))&&!after.isAttacked(m.to,other(c)))add('На '+m.from+' фигура была под нападением. На '+m.to+' соперник больше не атакует её напрямую.');
  const targets=pieces(after).filter(x=>x.color!==c&&x.type!=='k'&&attack(after,{...p,square:m.to},x.square)&&!attack(before,{...old,square:m.from},x.square)).sort((a,b)=>values[b.type]-values[a.type]);
  if(targets.length)add('С '+m.to+' '+subject[p.type]+' теперь атакует '+targets.slice(0,2).map(x=>acc[x.type]+' на '+x.square).join(' и ')+'. Это угроза, а не гарантированное взятие.');
  const saved=pieces(before).filter(x=>x.color===c&&x.type!=='k'&&before.isAttacked(x.square,other(c))&&after.get(x.square)?.color===c&&!after.isAttacked(x.square,other(c)));
  if(saved.length)add('После хода '+saved.slice(0,2).map(x=>subject[x.type]+' на '+x.square).join(' и ')+' больше не '+(saved.length===1?'находится':'находятся')+' под непосредственным нападением.');
  const guarded=pieces(after).filter(x=>x.color===c&&x.square!==m.to&&x.type!=='k'&&attack(after,{...p,square:m.to},x.square)&&!attack(before,{...old,square:m.from},x.square)&&after.isAttacked(x.square,other(c)));
  if(guarded.length)add('Перемещённая фигура теперь прикрывает '+acc[guarded[0].type]+' на '+guarded[0].square+', которая находится под нападением.');
  const gained=center.filter(s=>attack(after,{...p,square:m.to},s)&&!attack(before,{...old,square:m.from},s));
  if(gained.length)add('Перемещённая фигура начинает контролировать '+(gained.length===1?'центральное поле ':'центральные поля ')+squares(gained)+'.');
  const supported=pieces(after).filter(x=>x.color===c&&x.square!==m.to&&x.type!=='k'&&attack(after,{...p,square:m.to},x.square)&&!attack(before,{...old,square:m.from},x.square));
  if(supported.length&&!guarded.length)add('С '+m.to+' '+subject[p.type]+' дополнительно защищает '+acc[supported[0].type]+' на '+supported[0].square+'.');
  if(['r','q'].includes(p.type)&&m.from[0]!==m.to[0]&&!pieces(after).some(x=>x.type==='p'&&x.square[0]===m.to[0]))add('Фигура выходит на открытую '+m.to[0]+'-вертикаль: на ней нет пешек.');
  if(m.piece==='p'){
   const sliders=pieces(after).filter(x=>x.color===c&&['b','r','q'].includes(x.type));
   const opened=sliders.find(x=>attack(after,x,m.from)&&!attack(after,x,m.to)&&['b','q'].includes(x.type)&&['b','q'].includes(before.get(x.square)?.type));
   if(opened)add('Пешка освобождает поле '+m.from+' на линии '+genitive[opened.type]+' с '+opened.square+'.');
  }
  if(m.piece==='p'&&(center.includes(m.to)||passed(after,{...p,square:m.to})))add(center.includes(m.to)?'Пешка занимает центральное поле '+m.to+'.':'Пешка продвигается по '+m.to[0]+'-вертикали; перед ней и на соседних вертикалях нет пешек соперника, способных остановить её встречным движением.');
 }
 return out;
}
// Replay only legal engine moves; compare material at the same horizon, not arbitrary line lengths.
function line(fen,first,tail,max=6){
 const g=new Chess(fen),moves=[],balances=[material(g).balance];
 for(const u of [first,...tail].filter(Boolean).slice(0,max)){
  const m=legalMove(g,u);if(!m)break;moves.push(m);balances.push(material(g).balance);
 }
 return {moves,balances};
}
function pv(result){const a=result?.info?.pv;return Array.isArray(a)?a:[]}
function afterLine(fen,m,result){
 const tail=pv(result),best=result?.best;
 return line(fen,moveUci(m),tail[0]===best?tail:best?[best]:[]);
}
function alternativeLine(fen,result){
 const tail=pv(result),best=result?.best;
 return line(fen,best,tail[0]===best?tail.slice(1):[]);
}
function materialComparison(actual,alternative,c){
 const n=Math.min(actual.moves.length,alternative.moves.length);
 // Compare after an opponent reply, never assume an unplayed recapture is impossible.
 const k=n-n%2;if(k<2)return null;
 const sign=c==='w'?1:-1,a=actual.balances[k]*sign,b=alternative.balances[k]*sign,d=b-a;
 if(d<1)return null;
 return 'В двух рассмотренных движком продолжениях после '+k+' полуходов разница по материалу составляет '+d+' '+(d===1?'пешку':d>=2&&d<=4?'пешки':'пешек')+' в пользу альтернативы.';
}
function replyText(actual){
 const m=actual.moves[1];if(!m)return '';
 if(m.san.endsWith('#'))return 'Ответ '+m.san+' ставит мат.';
 if(m.captured){
  const rec=actual.moves[2],recaptures=rec?.captured&&rec.to===m.to;
  return 'В варианте движка соперник отвечает '+m.san+' и берёт '+acc[m.captured]+' на '+m.to+(recaptures?'; затем следует ответное взятие '+rec.san: '')+'.';
 }
 return 'Вариант движка: соперник отвечает '+m.san+(m.san.includes('+')?' с шахом':'')+'.';
}
export function explainPosition(record,results,i,r){
 const row=record.moves[i-1],before=new Chess(record.fens[i-1]),after=new Chess(record.fens[i-1]),m=legalMove(after,row.uci);
 if(!m)return {reason:'Не удалось разобрать позицию.',alternative:'',detail:''};
 const f=facts(before,after,m),bad=['inaccuracy','mistake','blunder'].includes(r.level),a=results[i-1],b=results[i],actual=afterLine(record.fens[i-1],m,b),alt=alternativeLine(record.fens[i-1],a);
 let reason='',alternative='',detail='';
 if(r.mateLost){reason=after.isCheckmate()?'Ход завершил партию матом.':'Этот ход допускает форсированный мат соперника по расчёту движка.';const reply=replyText(actual);if(reply)reason+=' '+reply}
 else if(r.mateMissed){reason='До хода движок находил форсированный мат. После хода такой мат больше не найден.';const reply=replyText(actual);if(reply)reason+=' '+reply}
 else if(bad){
  const reply=replyText(actual),comparison=materialComparison(actual,alt,m.color);
  if(after.isStalemate())reason=f[0];
  else if(comparison)reason=[reply,comparison].filter(Boolean).join(' ');
  else if(actual.moves[1]?.captured||actual.moves[1]?.san.includes('+'))reason=reply+' По оценке движка этот вариант хуже; само по себе взятие или шах ещё не доказывает потерю материала.';
  else reason='Ход '+m.san+' ухудшает позицию по расчёту движка. '+(reply||'Продолжение соперника ещё не рассчитано.')+' Точную позиционную причину по доступной линии установить не удалось.';
  detail='Потеря оценки ≈ '+number(r.loss/100)+' пешки (не обязательно потеря материала).';
 }else{
  if(f.length)reason=f.slice(0,2).join(' ');
  else reason='Ход перемещает '+acc[m.piece]+' с '+m.from+' на '+m.to+'. Движок не видит существенного ухудшения, но конкретный тактический или позиционный мотив по доступным данным не установлен.';
  const reply=actual.moves[1];
  const k=actual.moves.length-actual.moves.length%2,sign=m.color==='w'?1:-1;
  const gain=k>=2?(actual.balances[k]-actual.balances[0])*sign:0;
  if(gain>=1&&!after.isCheckmate()&&!after.isStalemate())reason+=' В показанном продолжении после '+k+' полуходов материальный баланс улучшается на '+gain+' '+(gain===1?'пешку':gain>=2&&gain<=4?'пешки':'пешек')+'.';
  if(reply?.captured&&actual.moves[2]?.captured&&actual.moves[2].to===reply.to)reason+=' В расчётной линии соперник отвечает взятием '+reply.san+', после чего возможен ответ '+actual.moves[2].san+'.';
  else if(reply?.captured&&!after.isCheckmate())reason+=' Учитывай возможное взятие '+reply.san+' в продолжении движка.';
  if(!after.isCheckmate()&&!after.isStalemate()&&f.length)detail=r.level==='best'?'Это признаки позиции; точный вклад каждого из них в оценку движка неизвестен.':'Ход сохраняет оценку в пределах учебного допуска.';
 }
 if(bad&&alt.moves.length&&moveUci(alt.moves[0])!==row.uci){
  const g=new Chess(record.fens[i-1]),altMove=legalMove(g,moveUci(alt.moves[0])),af=altMove?facts(before,g,altMove):[];
  alternative='Лучше '+alt.moves[0].san+'. '+(af[0]||'Движок оценивает это продолжение выше.');
  if(alt.moves[1]&&alt.moves[2])alternative+=' Возможная линия: '+alt.moves.slice(0,3).map(x=>x.san).join(' ')+'.';
 }
 return {reason,alternative,detail};
}
