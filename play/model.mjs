import {Chess} from '../vendor/chess/chess.mjs';
import {legalFen,moveUci} from '../engine/position.mjs';
export const LEVELS=Object.freeze({starter:{skill:0,budget:'quick',random:.45},easy:{skill:0,budget:'quick',random:0},medium:{skill:5,budget:'normal',random:0},strong:{skill:20,budget:'deep',random:0}});
export const TIMES=Object.freeze({none:{base:null,increment:0},'600+0':{base:600000,increment:0},'900+10':{base:900000,increment:10000},'300+0':{base:300000,increment:0}});
export const other=c=>c==='w'?'b':'w';
export const win=c=>c==='w'?'1-0':'0-1';
export function play(g,u){return g.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]})}
export function startingPosition({fen,opening}={}){
  if(fen!==undefined)return legalFen(Chess,fen);
  const g=new Chess();if(opening)for(const u of opening.moves)play(g,u);
  // Treat the resulting position as the start of the training game.
  return new Chess(g.fen());
}
export function createClock(control){
  const t=TIMES[control]||TIMES.none;return {w:t.base,b:t.base,increment:t.increment,side:null,since:null,spent:0};
}
export function startClock(c,side,now){return c.since!==null?c:{...c,side,since:now}}
export function elapsed(c,now){return c.since===null?0:Math.max(0,now-c.since)}
export function remaining(c,side,now){return c[side]===null?null:Math.max(0,c[side]-(c.side===side?elapsed(c,now):0))}
export function pauseClock(c,now){return c.since===null?c:{...c,[c.side]:remaining(c,c.side,now),spent:c.spent+elapsed(c,now),since:null}}
export function completeClock(c,now){
  const p=pauseClock(c,now);if(!p.side)return {clock:p,spent:0,flag:false};
  const flag=p[p.side]===0,spent=p.spent;
  return {clock:{...p,[p.side]:p[p.side]===null?null:p[p.side]+(flag?0:p.increment),side:null,spent:0},spent,flag};
}
export function resultOf(g){
  if(g.isCheckmate())return {result:win(other(g.turn())),reason:'Мат'};
  if(g.isStalemate())return {result:'1/2-1/2',reason:'Пат'};
  if(g.isInsufficientMaterial())return {result:'1/2-1/2',reason:'Недостаточно материала'};
  if(g.isThreefoldRepetition())return {result:'1/2-1/2',reason:'Троекратное повторение'};
  if(g.isDrawByFiftyMoves())return {result:'1/2-1/2',reason:'Правило 50 ходов'};
  return null;
}
export function flagResult(g,flagged){
  const opponent=other(flagged),pieces=g.board().flat().filter(p=>p&&p.color===opponent&&p.type!=='k');
  return !pieces.length||g.isInsufficientMaterial()?{result:'1/2-1/2',reason:'Время истекло; соперник не имеет матующего материала'}:{result:win(opponent),reason:'Время истекло'};
}
export function chooseMove(g,best,level,random=Math.random){
  const moves=g.moves({verbose:true}).map(moveUci);
  if(!moves.includes(best))throw Error('Stockfish не вернул легальный ход.');
  const chance=LEVELS[level]?.random||0;
  if(chance&&random()<chance)return moves[Math.min(moves.length-1,Math.floor(random()*moves.length))];
  return best;
}
export function completedPgn(g,player,result,reason){
  if(!result||!['1-0','0-1','1/2-1/2'].includes(result))throw Error('Партия не завершена.');
  const clone=new Chess(g.history({verbose:true})[0]?.before||g.fen());
  for(const m of g.history({verbose:true}))play(clone,moveUci(m));
  clone.setHeader('Event','GambitTrainer training');clone.setHeader('White',player==='w'?'GambitPlayer':'Stockfish');clone.setHeader('Black',player==='b'?'GambitPlayer':'Stockfish');clone.setHeader('Result',result);clone.setHeader('Termination',reason||'Training');
  return clone.pgn();
}
export function outcome(result,player){return result==='1/2-1/2'?'draw':result===win(player)?'win':'loss'}
export function median(values){if(!values.length)return null;const a=[...values].sort((a,b)=>a-b),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2}
export function acceleration(values){
  const a=values.filter(x=>Number.isFinite(x)&&x>=0);
  if(a.length<6)return {fast:false,recent:null,baseline:null,count:a.length};
  const recent=median(a.slice(-3)),baseline=median(a.slice(-8,-3));
  return {fast:baseline>=2000&&recent<=baseline*.5&&recent<=3000,recent,baseline,count:a.length};
}
export function lossStreak(rows){let n=0;for(const x of rows){if(x.outcome!=='loss')break;n++}return n}
export function archiveOutcomes(games,user){
  const key=user.trim().toLowerCase();
  return games.filter(g=>g.rated===true&&g.time_class==='rapid'&&g.rules==='chess').flatMap(g=>{
    const mine=g.white?.username?.toLowerCase()===key?g.white:g.black?.username?.toLowerCase()===key?g.black:null;
    const opp=mine===g.white?g.black:g.white;
    if(!mine||!opp)return [];
    const draws=['agreed','repetition','stalemate','insufficient','50move','timevsinsufficient'];
    const losses=['checkmated','resigned','timeout','abandoned','lose'];
    const o=mine.result==='win'?'win':draws.includes(mine.result)?'draw':opp.result==='win'&&losses.includes(mine.result)?'loss':null;
    return o?[{id:String(g.url||g.end_time),at:g.end_time*1000,outcome:o,source:'archive',opponent:opp.username}]:[];
  }).sort((a,b)=>b.at-a.at);
}
// Clock comments in archived 10+0 PGN only; missing/invalid clocks break the sequence.
export function archiveTimes(raw,user){
  if(!raw?.pgn||raw.time_control!=='600')return [];
  try{
    const g=new Chess();g.loadPgn(raw.pgn);const h=g.getHeaders(),c=h.White?.toLowerCase()===user.toLowerCase()?'w':h.Black?.toLowerCase()===user.toLowerCase()?'b':null;
    if(!c||h.FEN)return [];
    const comments=new Map(g.getComments().map(x=>[x.fen,x.comment]));let prev=600000,out=[];
    for(const m of g.history({verbose:true}))if(m.color===c){
      const match=/\[%clk\s+(\d+):(\d{2}):(\d{2})(?:\.(\d+))?\]/.exec(comments.get(m.after)||'');
      if(!match){prev=null;out=[];continue}
      const n=(+match[1]*3600+ +match[2]*60+ +match[3]+Number('0.'+(match[4]||'0')))*1000;
      if(n>600000||+match[2]>=60||+match[3]>=60||prev!==null&&n>prev){prev=null;out=[];continue}
      if(prev!==null)out.push(prev-n);prev=n;
    }
    return out;
  }catch{return []}
}
