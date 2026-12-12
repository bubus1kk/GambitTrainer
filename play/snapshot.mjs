import {Chess} from '../vendor/chess/chess.mjs';
import {legalFen,moveUci} from '../engine/position.mjs';
import {LEVELS,TIMES,play,pauseClock,resultOf} from './model.mjs';
export const ACTIVE_KEY='gambit-play-active-v84';
export function snapshot(m,now){
  if(!m||m.end)return null;
  return {version:1,initialFen:m.initialFen,moves:m.game.history({verbose:true}).map(moveUci),player:m.player,level:m.level,control:m.control,mode:m.mode,clock:pauseClock(m.clock,now),times:m.times.slice(-2000),title:m.title};
}
export function restore(raw){
  if(!raw||raw.version!==1||typeof raw.initialFen!=='string'||raw.initialFen.length>200||!Array.isArray(raw.moves)||raw.moves.length>2000||!['w','b'].includes(raw.player)||!Object.hasOwn(LEVELS,raw.level)||!Object.hasOwn(TIMES,raw.control)||!['teach','solo'].includes(raw.mode))throw Error('Некорректная сохранённая партия.');
  const game=legalFen(Chess,raw.initialFen);
  for(const u of raw.moves){
    if(typeof u!=='string'||!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u)||resultOf(game))throw Error('Некорректная история ходов.');
    play(game,u);
  }
  if(resultOf(game))throw Error('Сохранённая партия уже завершена.');
  const t=TIMES[raw.control],c=raw.clock;
  const validTime=v=>t.base===null?v===null:Number.isFinite(v)&&v>=0&&v<=t.base+raw.moves.length*t.increment;
  if(!c||!validTime(c.w)||!validTime(c.b)||c.increment!==t.increment||c.since!==null||![null,game.turn()].includes(c.side)||!Number.isFinite(c.spent)||c.spent<0||(c.side===null&&c.spent!==0))throw Error('Некорректный сохранённый таймер.');
  const times=Array.isArray(raw.times)?raw.times.filter(x=>Number.isFinite(x)&&x>=0).slice(-2000):[];
  return {game,initialFen:raw.initialFen,player:raw.player,level:raw.level,control:raw.control,mode:raw.mode,clock:{w:c.w,b:c.b,increment:c.increment,side:c.side,since:null,spent:c.spent},times,title:typeof raw.title==='string'?raw.title.slice(0,200):'Восстановленная партия',last:raw.moves.at(-1)||null,paused:true,end:null,pgn:null};
}
export function readActive(storage){try{const raw=JSON.parse(storage.getItem(ACTIVE_KEY)||'null');return raw?restore(raw):null}catch{return null}}
