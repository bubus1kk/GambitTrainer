import {Chess} from '../vendor/chess/chess.mjs';
import {legalFen,moveUci} from '../engine/position.mjs';

export const MAX_PLIES=600;
const resultSet=new Set(['1-0','0-1','1/2-1/2']);
export function parsePgn(pgn,meta={}){
  if(typeof pgn!=='string'||!pgn.trim()||pgn.length>500000)throw Error('Нужен PGN одной партии (до 500 КБ).');
  const clean=pgn.replace(/^\uFEFF/,'').trim();
  const game=new Chess();
  try{game.loadPgn(clean)}catch{throw Error('PGN не распознан. Проверь нотацию и импортируй одну партию.')}
  const headers=game.getHeaders(),moves=game.history({verbose:true});
  if(headers.Variant&&!/^(standard|chess|normal)$/i.test(headers.Variant))throw Error('Поддерживаются только стандартные шахматы.');
  if(!moves.length||moves.length>MAX_PLIES)throw Error('Партия должна содержать от 1 до '+MAX_PLIES+' полуходов.');
  const result=headers.Result;
  // chess.js may normalize a contradictory Result tag. Validate the original text as well.
  const headerBlock=clean.match(/^(?:\s*\[[^\r\n]*\]\s*)+/)?.[0]||'';
  const declared=[...headerBlock.matchAll(/\[\s*Result\s+"([^"]*)"\s*\]/gi)].map(m=>m[1]);
  if(declared.some(x=>x!==result))throw Error('Тег Result противоречит завершению PGN.');
  const tail=clean.replace(/\{[^}]*\}/g,'').replace(/;[^\n\r]*/g,'').trim();
  if(!resultSet.has(result)||!/(?:^|\s)(1-0|0-1|1\/2-1\/2)$/.test(tail)||tail.match(/(1-0|0-1|1\/2-1\/2)$/)?.[1]!==result)throw Error('Импортируются только завершённые партии с согласованным результатом PGN.');
  const initialFen=moves[0].before,replay=legalFen(Chess,initialFen);
  for(const m of moves){
    // Permissive PGN readers can accept null moves or continue after a terminal position.
    if(!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(moveUci(m))||m.from===m.to||replay.isCheckmate()||replay.isStalemate()||replay.isInsufficientMaterial())throw Error('В PGN есть ход вне правил завершённой партии.');
    try{const actual=play(replay,moveUci(m));if(actual.after!==m.after)throw Error('FEN mismatch')}catch{throw Error('В PGN обнаружен нелегальный ход.')}
  }
  const end=game.isCheckmate()?(game.turn()==='w'?'0-1':'1-0'):game.isStalemate()||game.isInsufficientMaterial()?'1/2-1/2':null;
  if(end&&end!==result)throw Error('Результат PGN противоречит конечной позиции.');
  const rating=x=>x!==null&&x!==undefined&&/^\d+$/.test(String(x))?Number(x):null;
  const white=String(meta.white?.username||headers.White||'Белые'),black=String(meta.black?.username||headers.Black||'Чёрные');
  return {initialFen,moves:moves.map(m=>({uci:moveUci(m),san:m.san,color:m.color,before:m.before,after:m.after})),fens:[initialFen,...moves.map(m=>m.after)],white,black,whiteRating:rating(meta.white?.rating??headers.WhiteElo),blackRating:rating(meta.black?.rating??headers.BlackElo),result,date:String(headers.Date||''),url:meta.url||'',source:meta.url?'chess.com':'pgn'};
}
export function gameAt(record,ply){const g=new Chess(record.initialFen);for(const m of record.moves.slice(0,ply))play(g,m.uci);return g}
export function play(g,u){return g.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]})}
export function playerColor(record,user){const n=user.trim().toLowerCase();return record.white.toLowerCase()===n?'w':record.black.toLowerCase()===n?'b':null}
export function material(g){const values={p:1,n:3,b:3,r:5,q:9,k:0};let w=0,b=0;for(const p of g.board().flat().filter(Boolean)){if(p.color==='w')w+=values[p.type];else b+=values[p.type]}return {white:w,black:b,balance:w-b}}
export function scoreCp(info){if(!info||!Number.isFinite(info.value))return null;if(info.kind==='mate')return info.value>0?1000:info.value<0?-1000:0;if(info.kind==='terminal')return info.value;return info.kind==='cp'?Math.max(-1000,Math.min(1000,info.value)):null}
export function isLosingMate(info,color){return info?.kind==='mate'&&info.value*(color==='w'?1:-1)<0}
export function classify(before,after,color){
  const a=scoreCp(before),b=scoreCp(after),sign=color==='w'?1:-1;
  if(a===null||b===null)return null;
  const loss=Math.max(0,Math.round((a-b)*sign));
  const mateLost=isLosingMate(after,color)&&!isLosingMate(before,color);
  const mateMissed=before?.kind==='mate'&&before.value*sign>0&&!(after?.kind==='mate'&&after.value*sign>0);
  const level=mateLost||loss>=200?'blunder':loss>=100?'mistake':loss>=50?'inaccuracy':null;
  return {loss,level,mateLost,mateMissed};
}
export function terminalScore(g){
  if(g.isCheckmate())return {kind:'mate',value:g.turn()==='w'?-1:1,depth:0,pv:[],terminal:true};
  if(g.isStalemate()||g.isInsufficientMaterial())return {kind:'terminal',value:0,depth:0,pv:[],terminal:true};
  return null;
}
export async function analyzeGame(record,engine,{budget='quick',signal,onPosition=()=>{},existing=[]}={}){
  const results=Array.from({length:record.fens.length},(_,i)=>existing[i]||null);
  const g=new Chess(record.initialFen),history=[];
  for(let i=0;i<results.length;i++){
    if(signal?.aborted)throw new DOMException('Анализ отменён','AbortError');
    if(i){const u=record.moves[i-1].uci;play(g,u);history.push(u)}
    if(!results[i]){
      const t=terminalScore(g);
      if(t)results[i]={info:t,best:null};
      else {const r=await engine.analyze({fen:record.initialFen,moves:[...history],turn:g.turn(),budget});if(signal?.aborted)throw new DOMException('Анализ отменён','AbortError');results[i]=r.info?{info:r.info,best:r.best}:null}
    }
    onPosition(i,results[i],results);
    // Yield rendering and cancellation between individual searches.
    await new Promise(resolve=>setTimeout(resolve,0));
  }
  return results;
}
export function errorsOf(record,results,only=null){
  return record.moves.flatMap((m,i)=>{
    if(only&&m.color!==only)return [];
    const c=classify(results[i]?.info,results[i+1]?.info,m.color);
    return c?.level?[{...c,ply:i+1,move:m,best:results[i]?.best||null}]:[];
  });
}
export function drillVerdict(before,after,color,tolerance=70){
  if(scoreCp(before)===null||scoreCp(after)===null)return {ok:null,reason:'Недостаточно данных для оценки.'};
  const sign=color==='w'?1:-1;
  if(before.kind==='mate'&&before.value*sign>0&&!(after.kind==='mate'&&after.value*sign>0))return {ok:false,reason:'Форсированный мат больше не найден.'};
  if(isLosingMate(after,color)&&!isLosingMate(before,color))return {ok:false,reason:'Ход допускает форсированный мат соперника.'};
  const loss=Math.max(0,(scoreCp(before)-scoreCp(after))*sign);
  return {ok:loss<=tolerance,loss,reason:loss<=tolerance?'Ход сохраняет оценку в пределах учебного допуска.':'Ход ухудшает оценку примерно на '+(loss/100).toFixed(2)+' пешки.'};
}
