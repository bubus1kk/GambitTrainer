export const KEY='gambit-review-v82';
export const LIMIT=200;
export function read(storage){try{const p=JSON.parse(storage.getItem(KEY)||'[]');return Array.isArray(p)?p.filter(x=>x&&typeof x.id==='string'&&typeof x.fen==='string'&&x.info&&typeof x.best==='string').slice(0,LIMIT):[]}catch{return []}}
export function saveError(list,record,error,result,budget,now=Date.now()){
  if(!result?.best||!result.info)return list;
  const id=record.initialFen+'|'+record.moves.slice(0,error.ply).map(m=>m.uci).join(' ');
  const previous=list.find(x=>x.id===id);
  const row={id,fen:record.fens[error.ply-1],initialFen:record.initialFen,history:record.moves.slice(0,error.ply-1).map(m=>m.uci),color:error.move.color,best:result.best,info:result.info,budget,played:error.move.uci,playedSan:error.move.san,level:error.level,loss:error.loss,title:record.white+' — '+record.black,source:record.url,date:record.date,createdAt:previous?.createdAt||now,attempts:previous?.attempts||0,solved:previous?.solved||false};
  return [row,...list.filter(x=>x.id!==id)].slice(0,LIMIT);
}
export function attempt(list,id,ok){return list.map(x=>x.id===id?{...x,attempts:(x.attempts||0)+1,solved:!!ok||x.solved}:x)}
