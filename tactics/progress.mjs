export const KEY='gambit-tactics-v81';
export function readProgress(storage){
  try{const parsed=JSON.parse(storage.getItem(KEY)||'{}');return parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed:{}}catch{return {}}
}
export function record(progress,id,kind,pure=false,now=Date.now()){
  const old=progress[id]||{};
  const row={attempts:Number(old.attempts)||0,wrong:Number(old.wrong)||0,solved:!!old.solved,pure:!!old.pure,review:!!old.review,lastAt:now};
  if(kind==='wrong'){row.attempts++;row.wrong++;row.review=true}
  else if(kind==='hint'){row.review=true}
  else if(kind==='solved'){row.attempts++;row.solved=true;row.pure=row.pure||pure;row.review=false}
  return {...progress,[id]:row};
}
export function needsReview(progress,id){return !progress[id]?.solved||!!progress[id]?.review}
