const host='https://api.chess.com';
export function normalizeUser(value){const s=String(value||'').trim().toLowerCase();if(!/^[a-z0-9_-]{1,50}$/.test(s))throw Error('Некорректное имя аккаунта Chess.com.');return s}
export function gameId(value){
  let u;try{u=new URL(value)}catch{throw Error('Вставь полную ссылку Chess.com.')}
  if(u.protocol!=='https:'||!['www.chess.com','chess.com'].includes(u.hostname)||u.username||u.password||u.port)throw Error('Разрешены только ссылки https://www.chess.com.');
  const m=/^\/(?:game\/(live|daily)\/|live\/game\/)(\d+)\/?$/.exec(u.pathname);
  if(!m)throw Error('Нужна ссылка на конкретную партию Chess.com.');
  return (m[1]||'live')+':'+m[2];
}
async function json(url,signal,fetcher){
  const controller=new AbortController(),abort=()=>controller.abort();
  if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
  const timer=setTimeout(abort,15000);
  try{
    const r=await fetcher(url,{signal:controller.signal,credentials:'omit'});
    if(!r.ok)throw Error(r.status===429?'Chess.com ограничил запросы. Повтори позже.':'Chess.com API: HTTP '+r.status+'.');
    return await r.json();
  }catch(e){if(signal?.aborted)throw new DOMException('Импорт отменён','AbortError');if(e.name==='AbortError')throw Error('Chess.com не ответил вовремя.');if(e instanceof TypeError)throw Error('Нет доступа к Chess.com API (сеть или CORS). Используй PGN.');throw e}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',abort)}
}
async function archives(user,signal,fetcher){
  const n=normalizeUser(user),prefix=host+'/pub/player/'+n+'/games/';
  const r=await json(prefix+'archives',signal,fetcher);
  // Construct all request URLs locally; do not follow arbitrary URLs returned by the API.
  const months=(Array.isArray(r.archives)?r.archives:[]).flatMap(x=>{
    if(typeof x!=='string'||!x.startsWith(prefix))return [];
    const m=/^\d{4}\/(?:0[1-9]|1[0-2])$/.test(x.slice(prefix.length));return m?[x.slice(prefix.length)]:[];
  });
  return {prefix,months:[...new Set(months)].sort().reverse()};
}
export function standard(g){return g&&g.rules==='chess'&&typeof g.pgn==='string'&&g.pgn.length>0&&Number.isFinite(g.end_time)&&g.end_time>0&&g.white&&g.black}
export async function recentGames(user,{signal,fetcher=fetch,limit=30,onMonth=()=>{}}={}){
  const {prefix,months}=await archives(user,signal,fetcher);let out=[];
  for(const month of months.slice(0,6)){
    onMonth(month);
    const r=await json(prefix+month,signal,fetcher);out.push(...(Array.isArray(r.games)?r.games:[]).filter(standard));
    if(out.length>=limit)break;
  }
  return out.sort((a,b)=>b.end_time-a.end_time).slice(0,limit);
}
export async function findGame(user,url,{signal,fetcher=fetch,onMonth=()=>{}}={}){
  const id=gameId(url),{prefix,months}=await archives(user,signal,fetcher);
  for(const month of months.slice(0,24)){
    onMonth(month);const r=await json(prefix+month,signal,fetcher);
    const found=(Array.isArray(r.games)?r.games:[]).filter(standard).find(g=>{try{return gameId(g.url)===id}catch{return false}});
    if(found)return found;
  }
  throw Error('Партия не найдена в последних 24 архивных месяцах этого аккаунта. Проверь имя, завершение партии или импортируй PGN.');
}
