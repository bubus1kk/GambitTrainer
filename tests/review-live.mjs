// Optional external smoke check; no game contents are written to the repo or logs.
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true});
try{
  const page=await browser.newPage();
  await page.goto('http://127.0.0.1:8766/');
  const report=await page.evaluate(async()=>{
    const {findGame}=await import('/review/chesscom.mjs');
    const {parsePgn,analyzeGame}=await import('/review/model.mjs');
    const {UciEngine}=await import('/engine/uci.mjs');
    const ids=['189381292204','189382048750','189382755446','189382968368','189383400522'];
    const cache=new Map(),found=[],missed=[];
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),90000);
    const fetcher=async(url,options)=>{
      if(cache.has(url))return cache.get(url).clone();
      const response=await fetch(url,options);if(response.ok)cache.set(url,response.clone());return response;
    };
    try{
      for(const id of ids){
        try{
          const g=await findGame('bubusikk666','https://www.chess.com/game/live/'+id,{signal:controller.signal,fetcher});
          const r=parsePgn(g.pgn,g);found.push({id,record:r});
        }catch(e){missed.push({id,error:e.message});if(/CORS|HTTP|времен|ограничил|отменён/.test(e.message))break}
      }
    }finally{clearTimeout(timeout)}
    if(!found.length)return {found:[],missed,review:null};
    const shortest=found.reduce((a,b)=>a.record.moves.length<=b.record.moves.length?a:b);
    const engine=new UciEngine();let review;
    try{const results=await analyzeGame(shortest.record,engine,{budget:'quick'});review={id:shortest.id,positions:results.length,scored:results.filter(Boolean).length}}
    finally{engine.dispose()}
    return {found:found.map(x=>({id:x.id,plies:x.record.moves.length})),missed,review};
  });
  console.log('LIVE_ARCHIVE_SMOKE',JSON.stringify(report));
}finally{await browser.close()}
