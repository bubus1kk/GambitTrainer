import {Chess} from '../vendor/chess/chess.mjs';
import {legalFen,moveUci} from '../engine/position.mjs';

export const VALUES=Object.freeze({p:1,n:3,b:3,r:5,q:9,k:0});
const enemy=c=>c==='w'?'b':'w';
const fail=reason=>({ok:false,reason});
const pass=(reason,line=[])=>({ok:true,reason,line});
const files='abcdefgh';
const value=p=>VALUES[p]||0;
const promotionGain=m=>m.promotion?value(m.promotion)-1:0;
const delta=m=>value(m.captured)+promotionGain(m);
const make=(g,m)=>g.move(typeof m==='string'&&/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)?{from:m.slice(0,2),to:m.slice(2,4),promotion:m[4]}:m);
const captures=(g,s)=>g.moves({verbose:true}).filter(m=>m.to===s&&m.captured);
function turnAs(g,color){const f=g.fen().split(' ');f[1]=color;f[3]='-';return new Chess(f.join(' '))}
function material(g,c){return g.board().flat().filter(Boolean).reduce((a,p)=>a+(p.color===c?1:-1)*value(p.type),0)}
// Local exchange game: either side may decline further captures on this square.
// This intentionally does NOT evaluate quiet moves or threats elsewhere.
export function exchange(g,s){
  let best={gain:0,line:[]};
  for(const m of captures(g,s)){
    make(g,m);const reply=exchange(g,s);g.undo();
    const gain=delta(m)-reply.gain;
    if(gain>best.gain)best={gain,line:[moveUci(m),...reply.line]};
  }
  return best;
}
function captureResult(g,m){make(g,m);const reply=exchange(g,m.to);g.undo();return {gain:delta(m)-reply.gain,line:[moveUci(m),...reply.line]}}
function profitable(g,s){return exchange(g,s)}
function pin(g,target,anchor,attacking){
  const t=g.get(target),a=g.get(anchor);
  if(!t||!a||t.color!==a.color||t.color===attacking||target===anchor)return null;
  let x=files.indexOf(target[0]),y=+target[1],dx=files.indexOf(anchor[0])-x,dy=+anchor[1]-y;
  if(dx&&dy&&Math.abs(dx)!==Math.abs(dy))return null;
  const sx=Math.sign(dx),sy=Math.sign(dy),diag=!!(dx&&dy);
  for(let i=1;i<Math.max(Math.abs(dx),Math.abs(dy));i++)if(g.get(files[x+sx*i]+(y+sy*i)))return null;
  for(let i=1;i<8;i++){
    const f=x-sx*i,r=y-sy*i;if(f<0||f>7||r<1||r>8)break;
    const square=files[f]+r,p=g.get(square);if(!p)continue;
    return p.color===attacking&&(p.type==='q'||p.type===(diag?'b':'r'))?square:null;
  }
  return null;
}
function mates(g){const found=[];for(const m of g.moves({verbose:true})){make(g,m);const yes=g.isCheckmate();g.undo();if(yes)found.push(moveUci(m))}return found}
function mateProof(g,attacker,plies,memo){
  if(memo.maxNodes!==undefined){memo.nodes=(memo.nodes||0)+1;if(memo.nodes>memo.maxNodes)throw Error('Лимит проверки матовой позиции');}
  const key=g.fen()+'|'+plies;
  if(memo.has(key))return memo.get(key);
  if(g.isCheckmate())return g.turn()!==attacker?[]:null;
  if(plies<=0||g.isDraw())return null;
  const attack=g.turn()===attacker;
  let best=null;
  for(const m of g.moves()){
    const move=make(g,m);let line;try{line=mateProof(g,attacker,plies-1,memo)}finally{g.undo()}
    if(line===null){if(!attack){memo.set(key,null);return null}continue}
    const full=[moveUci(move),...line];
    if(best===null||(attack?full.length<best.length:full.length>best.length))best=full;
    if(attack&&full.length===1)break;
  }
  memo.set(key,best);return best;
}
export const DEFENSE_MOVES=new Set(['retreat','guard','counterCapture','escapeFork','keepGuard','avoidTrade','safeExchange','blindDefense']);
// Worst legal immediate capture, followed by optimal local recaptures. No deep positional evaluation.
export function worstCapture(g){
  const moves=g.moves({verbose:true}),mate=moves.find(m=>m.san.endsWith('#'));
  if(mate)return {gain:Infinity,line:[moveUci(mate)],mate:true};
  let best={gain:0,line:[]};
  for(const s of new Set(moves.filter(m=>m.captured).map(m=>m.to))){
    const ex=exchange(g,s);if(ex.gain>best.gain)best={...ex,square:s};
  }
  return best;
}
export function defenseThreats(g){
  const op=turnAs(g,enemy(g.turn())),out=[];
  for(const s of new Set(op.moves({verbose:true}).filter(m=>m.captured).map(m=>m.to))){
    const p=g.get(s);if(!p||p.color!==g.turn()||value(p.type)<3)continue;
    const ex=exchange(op,s);if(ex.gain>0)out.push({square:s,...ex});
  }
  return out;
}
function defenseMove(task,g,m){
  const cat=task.category,goal=task.goal,uci=moveUci(m),gain=delta(m);
  if(cat==='retreat'&&m.from!==goal.piece)return fail('Передвинь именно атакованную фигуру: '+goal.piece+'.');
  if(cat==='guard'&&(m.from===goal.piece||m.to===goal.attacker&&m.captured))return fail('Здесь тренируем прикрытие: не уводи цель и не бери указанного нападающего.');
  if(cat==='counterCapture'&&(m.to!==goal.attacker||!m.captured))return fail('Нужно взять нападающую фигуру на '+goal.attacker+'.');
  if(cat==='keepGuard'&&m.from!==goal.defender)return fail('Сделай ход именно защитником с '+goal.defender+'.');
  if(cat==='safeExchange'&&(!m.captured||m.to!==goal.target))return fail('Сравни взятия на '+goal.target+' и выбери безопасное.');
  make(g,m);
  try{
    if(g.isCheckmate())return pass('Ход завершает партию матом.',[uci]);
    if(g.isStalemate())return fail('Ход приводит к пату, а не к сохранению игровой позиции.');
    const reply=worstCapture(g),target=m.from===goal.piece?m.to:goal.piece;
    const local=target&&g.get(target)?exchange(g,target):{gain:0,line:[]};
    if(reply.mate)return {...fail('После твоего хода соперник может поставить мат в один ход.'),line:[uci,...reply.line]};
    if(['retreat','guard','counterCapture','keepGuard'].includes(cat)&&local.gain>0)
      return {...fail('Твоя фигура на '+target+' всё ещё под выгодным взятием: потеря '+local.gain+' по материалу.'),line:[uci,...local.line]};
    const trade=cat==='avoidTrade'||cat==='safeExchange';
    if(reply.gain>(trade?gain:0)){
      const attack=reply.line[0];
      return {...fail('Проверь всю доску: '+attack.slice(0,2)+'–'+attack.slice(2,4)+' даёт сопернику локальный выигрыш '+reply.gain+'.'+(gain?' С учётом твоего взятия: '+(gain-reply.gain)+'.':'')),line:[uci,...reply.line]};
    }
    const reason=trade?'Материал после худшего немедленного ответного размена: '+(gain-reply.gain>=0?'+':'')+(gain-reply.gain)+'.': 'Ни одно немедленное взятие соперника не даёт ему положительного локального материального итога.';
    return pass(reason,[uci,...reply.line]);
  }finally{g.undo()}
}
export function checkMove(task,g,m,remaining=task.goal.moves||1,memo=new Map()){
  const c=g.turn(),other=enemy(c),goal=task.goal,uci=moveUci(m);
  const piece=g.get(m.from),category=task.category;
  if(DEFENSE_MOVES.has(category))return defenseMove(task,g,m);
  const before=category==='advantage'?material(g,c):0;
  if(category==='safeCapture'||category==='exchange'){
    if(m.to!==goal.target||!m.captured)return fail('Нужно взять указанную фигуру, а не сделать другой ход.');
    const result=captureResult(g,m);
    return result.gain>=goal.gain?pass('Локальный материальный итог: +'+result.gain+'.',result.line):{...fail('Локальный итог размена: '+(result.gain>0?'+':'')+result.gain+'. Нужно не менее +'+goal.gain+'.'),line:result.line};
  }
  make(g,m);
  let result;
  try{
    switch(category){
      case 'fork':{
        if(piece.type!=='n'||!g.isCheck()||!g.attackers(goal.target,c).includes(m.to)||!g.attackers(goal.king,c).includes(m.to)){result=fail('Конь должен одновременно шаховать короля и нападать на вторую цель.');break}
        let defense=null,variant=[];
        for(const reply of g.moves({verbose:true})){
          make(g,reply);const take=g.moves({square:m.to,verbose:true}).find(x=>x.to===goal.target&&x.captured);g.undo();
          if(!take){defense=reply;break}
          if(!variant.length)variant=[moveUci(reply),moveUci(take)];
        }
        result=defense?{...fail('Соперник может ответить '+defense.san+' и сорвать вилку.'),line:[uci,moveUci(defense)]}:pass('Обе цели под ударом; после любой защиты от шаха доступно взятие.',[uci,...variant]);break;
      }
      case 'pin':{
        const p=pin(g,goal.target,goal.anchor,c);
        result=p===m.to&&profitable(g,p).gain===0?pass('Связка создана: '+goal.target+' прикрывает '+goal.anchor+'.',[uci]):fail('Нужна линия через обе цели без промежуточных фигур и без выгодного взятия связывающей фигуры.');break;
      }
      case 'unpin':{
        const p=m.from===goal.piece?m.to:goal.piece,anchor=m.from===goal.anchor?m.to:goal.anchor;
        if(pin(g,p,anchor,other)){result=fail('Фигура всё ещё связана.');break}
        const ex=profitable(g,p);result=ex.gain>0?{...fail('Связка снята, но соперник может выиграть материал: '+ex.gain+'.'),line:[uci,...ex.line]}:pass('Связка устранена, и выгодного взятия освобождённой фигуры нет.',[uci]);break;
      }
      case 'discovery':
      case 'discoveryCheck':{
        const ok=m.from!==goal.slider&&g.attackers(goal.target,c).includes(goal.slider)&&(category!=='discoveryCheck'||g.isCheck());
        result=ok?pass('Линия открылась: фигура '+goal.slider+' атакует '+goal.target+'.',[uci]):fail('Нужно открыть линию именно указанной неподвижной фигуре.');break;
      }
      case 'defense':{
        const p=m.from===goal.piece?m.to:goal.piece;
        const ex=profitable(g,p);result=ex.gain>0?{...fail('Соперник всё ещё может выгодно взять фигуру: +'+ex.gain+' по материалу.'),line:[uci,...ex.line]}:pass('После этого хода указанную фигуру нельзя выгодно взять в локальном размене.',[uci]);break;
      }
      case 'hanging':{
        const reply=captures(g,m.to)[0];result=value(m.captured)>=3&&!reply?pass('Ценная фигура взята, немедленного ответного взятия нет.',[uci]):reply?{...fail('Соперник может сразу отбить: '+reply.san+'.'),line:[uci,moveUci(reply)]}:fail('Нужно взять незащищённую фигуру ценностью от трёх пешек.');break;
      }
      case 'mate':{
        const tail=mateProof(g,c,2*remaining-2,memo);
        if(tail!==null){result=pass('Форсированный мат: любая легальная защита проигрывает в заданном числе ходов.',[uci,...tail]);break}
        if(g.isStalemate()){result=fail('Получился пат: у короля нет легальных ходов, но шаха нет.');break}
        if(remaining===1&&!g.isCheck()){result=fail('Ход не даёт шах — значит, это не мат. Найди шах, от которого нельзя защититься.');break}
        const replies=g.moves({verbose:true});
        let refutation=null;
        if(remaining===1)refutation=replies[0];
        else for(const reply of replies){
          make(g,reply);let proof;
          try{proof=mateProof(g,c,2*remaining-3,memo)}finally{g.undo()}
          if(proof===null){refutation=reply;break}
        }
        if(refutation){
          const why=remaining===1?(refutation.piece==='k'?'Король может уйти или взять атакующую фигуру.':refutation.captured?'Соперник может взять фигуру, которая даёт шах.':'Соперник может закрыть линию шаха.'):'После этой защиты мат за оставшееся число ходов не гарантирован.';
          result={...fail('Ответ соперника: '+refutation.san+'. '+why),line:[uci,moveUci(refutation)]};
        }else result=fail('Мат в заданное число ходов не гарантирован.');
        break;
      }
      case 'preventMate':
      case 'backRank':{
        const reply=mates(g);result=reply.length?{...fail('Соперник всё ещё может поставить мат в один ход.'),line:[uci,reply[0]]}:pass('Ни один легальный ответ соперника не ставит мат в один ход.',[uci]);break;
      }
      case 'pawn':{
        const reply=g.moves({square:goal.target,verbose:true}).find(x=>x.promotion);
        result=reply?{...fail('Пешка всё ещё может превратиться: '+reply.san+'.'),line:[uci,moveUci(reply)]}:pass('На следующем ходу указанная пешка не может превратиться.',[uci]);break;
      }
      case 'advantage':{
        const replies=captures(g,m.to).filter(x=>x.captured==='q');
        if(piece.type!=='q'||m.captured!=='q'||!replies.length||before<3){result=fail('Нужно предложить именно размен ферзей при существующем материальном перевесе.');break}
        let worst=null;for(const reply of replies){make(g,reply);const gain=material(g,c);g.undo();if(!worst||gain<worst.gain)worst={gain,reply}}
        result=worst.gain>=before?pass('После любого немедленного ответного взятия ферзя сохраняется материальный перевес +'+worst.gain+'.',[uci,moveUci(worst.reply)]):fail('После размена материальный перевес уменьшается.');break;
      }
      default:result=fail('Неизвестный тип задачи.');
    }
  }finally{g.undo()}
  return result;
}
function solveReal(task,g,remaining){
 const line=task.realLine,offset=line.length-(2*remaining-1),expected=new Chess(task.fen);
 if(!Number.isInteger(offset)||offset<0||offset>=line.length||offset%2)throw Error('Некорректный этап решения.');
 for(const u of line.slice(0,offset))make(expected,u);
 if(expected.fen()!==g.fen())throw Error('Позиция не соответствует этапу решения.');
 const tail=line.slice(offset),answers={};
 for(const m of g.moves({verbose:true})){
  const key=moveUci(m);
  if(key===tail[0])answers[key]=pass(remaining===1?'Последовательность решения выполнена.':'Верно. Продолжи после ответа соперника.',tail);
  else if(remaining===1&&task.realTags?.includes('mate')&&m.san.endsWith('#'))answers[key]=pass('Мат поставлен.',[key]);
  else answers[key]=fail('Ход не входит в эталонное решение задачи. Проверь другое продолжение.');
 }
 const valid=Object.entries(answers).filter(([,r])=>r.ok).map(([key,r])=>({key,...r}));
 return {answers,valid};
}
export function solve(task,fen=task.fen,remaining=task.goal.moves||1,memo=new Map()){
  const g=legalFen(Chess,fen),c=g.turn(),answers={};
  if(task.realLine)return solveReal(task,g,remaining);
  if(task.category==='threat'||task.category==='defenseScan'){
    const opponent=turnAs(g,enemy(c));
    for(const row of g.board())for(const p of row)if(p&&p.color===c){
      const ex=profitable(opponent,p.square);
      answers[p.square]=value(p.type)>=3&&ex.gain>0?pass('Фигура на '+p.square+' может быть выгодно взята ходом '+ex.line[0].slice(0,2)+'–'+ex.line[0].slice(2,4)+': потеря '+ex.gain+' по материалу.',ex.line):fail('Эту фигуру соперник не может выгодно взять следующим ходом, либо она стоит меньше трёх пешек.');
    }
  }else for(const move of g.moves({verbose:true}))answers[moveUci(move)]=checkMove(task,g,move,remaining,memo);
  const valid=Object.entries(answers).filter(([,r])=>r.ok).map(([key,r])=>({key,...r}));
  return {answers,valid};
}
export function hasInitialThreat(task){
  const g=legalFen(Chess,task.fen),c=g.turn(),other=enemy(c);
  if(task.category==='defense'||task.category==='unpin')return task.category==='unpin'?!!pin(g,task.goal.piece,task.goal.anchor,other):profitable(turnAs(g,other),task.goal.piece).gain>0;
  if(task.category==='preventMate'||task.category==='backRank')return mates(turnAs(g,other)).length>0;
  if(task.category==='discovery'||task.category==='discoveryCheck')return !g.attackers(task.goal.target,c).includes(task.goal.slider);
  if(task.category==='pin')return !pin(g,task.goal.target,task.goal.anchor,c);
  if(task.category==='pawn')return turnAs(g,other).moves({square:task.goal.target,verbose:true}).some(m=>m.promotion);
  return true;
}
export {make};
