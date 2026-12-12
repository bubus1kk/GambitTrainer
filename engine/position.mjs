// Rules and representation adapters; no DOM or engine dependency.
export function positionMap(game){
  const result={};
  for(const row of game.board())for(const p of row)if(p)result[p.square]=p.color+p.type.toUpperCase();
  return result;
}
export function moveUci(move){return move.from+move.to+(move.promotion||'')}
export function legalFen(Chess,fen){
  if(fen.trim().split(/\s+/).length!==6)throw Error('FEN должна содержать шесть полей.');
  const game=new Chess(fen.trim());
  const board=positionMap(game),other=game.turn()==='w'?'b':'w';
  const king=Object.keys(board).find(k=>board[k]===other+'K');
  if(!king||game.isAttacked(king,game.turn()))throw Error('Король стороны, которая не ходит, не может быть под шахом.');
  const rights=game.fen().split(' ')[2];
  for(const [right,k,r,side] of [['K','e1','h1','w'],['Q','e1','a1','w'],['k','e8','h8','b'],['q','e8','a8','b']]){
    if(rights.includes(right)&&(board[k]!==side+'K'||board[r]!==side+'R'))throw Error('Права рокировки не соответствуют расстановке.');
  }
  return game;
}
export function terminal(game){
  if(game.isCheckmate())return 'Мат. '+(game.turn()==='w'?'Чёрные':'Белые')+' выиграли.';
  if(game.isStalemate())return 'Пат. Ничья.';
  if(game.isInsufficientMaterial())return 'Ничья: недостаточно материала.';
  if(game.isThreefoldRepetition())return 'Ничья: троекратное повторение (в тренажёре автоматически).';
  if(game.isDrawByFiftyMoves())return 'Ничья: правило 50 ходов (в тренажёре автоматически).';
  return game.isDraw()?'Ничья.':null;
}
export function pvSan(Chess,fen,pv,max=10){
  const g=new Chess(fen),out=[];
  for(const u of pv.slice(0,max)){
    try{const m=g.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});if(!m)break;out.push(m.san)}catch{break}
  }
  return out.join(' ');
}
export function evaluation(info){
  if(!info)return {label:'—',white:50,value:0};
  if(info.kind==='mate')return {label:(info.value<0?'−':'+')+'M'+Math.abs(info.value),white:info.value>0?100:0,value:info.value>0?10:-10};
  const pawns=info.value/100;
  return {label:(pawns>0?'+':pawns<0?'−':'')+Math.abs(pawns).toFixed(2).replace('.',','),white:50+50*Math.tanh(pawns/4),value:Math.max(-10,Math.min(10,pawns))};
}
