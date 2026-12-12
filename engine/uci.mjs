// A single worker owns a single UCI search. Never route a late result to a new position.
export const BUDGETS=Object.freeze({
  quick:Object.freeze({depth:8,ms:300}),
  normal:Object.freeze({depth:12,ms:800}),
  deep:Object.freeze({depth:16,ms:1500})
});
export function parseInfo(line,turn){
  if(!line.startsWith('info '))return null;
  const depth=/\bdepth (\d+)\b/.exec(line);
  const score=/\bscore (cp|mate) (-?\d+)\b/.exec(line);
  const pv=/\bpv (.+)$/.exec(line);
  if(!depth||!score||!pv||/\b(?:upperbound|lowerbound)\b/.test(line))return null;
  return {depth:Number(depth[1]),kind:score[1],value:Number(score[2])*(turn==='b'?-1:1),pv:pv[1].trim().split(/\s+/).filter(x=>/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(x))};
}
const abortError=()=>new DOMException('Анализ отменён','AbortError');
export class UciEngine{
  constructor(workerFactory=()=>new Worker(new URL('../vendor/stockfish/stockfish-19-lite-single.js',import.meta.url))){
    this.factory=workerFactory;this.worker=null;this.job=null;this.ready=false;
  }
  dispose(){
    const job=this.job;this.job=null;this.ready=false;
    const worker=this.worker;this.worker=null;if(worker)worker.terminate();
    if(job){clearTimeout(job.timer);job.reject(abortError())}
  }
  cancel(){if(this.job)this.dispose()}
  analyze({fen,moves=[],turn,budget='normal',onInfo=()=>{},skill=20}){
    this.cancel();
    const settings=BUDGETS[budget]||BUDGETS.normal;
    const level=Number.isInteger(skill)?Math.max(0,Math.min(20,skill)):20;
    return new Promise((resolve,reject)=>{
      const job={resolve,reject,onInfo,turn,settings,fen,moves,info:null,phase:'boot',timer:null};
      this.job=job;
      const fail=message=>{
        if(this.job!==job)return;
        this.job=null;clearTimeout(job.timer);this.ready=false;
        if(this.worker)this.worker.terminate();this.worker=null;
        reject(new Error(message));
      };
      const deadline=(ms,msg)=>{clearTimeout(job.timer);job.timer=setTimeout(()=>fail(msg),ms)};
      const send=message=>{try{this.worker.postMessage(message)}catch(e){fail('Не удалось отправить команду движку: '+e.message)}};
      const search=()=>{
        if(this.job!==job)return;
        job.phase='search';deadline(settings.ms+5000,'Движок не завершил анализ вовремя.');
        send('setoption name Skill Level value '+level);
        send('position fen '+job.fen+(job.moves.length?' moves '+job.moves.join(' '):''));
        send('go depth '+settings.depth+' movetime '+settings.ms);
      };
      try{
        if(!this.worker)this.worker=this.factory();
        const worker=this.worker;
        worker.onerror=event=>{event.preventDefault?.();fail('Не удалось загрузить Stockfish. Проверь подключение и наличие WASM.')};
        worker.onmessageerror=()=>fail('Ошибка сообщения от Stockfish.');
        worker.onmessage=event=>{
          if(this.job!==job||this.worker!==worker||typeof event.data!=='string')return;
          for(const raw of event.data.split(/\r?\n/)){
            const line=raw.trim();
            if(job.phase==='boot'&&line==='uciok'){
              job.phase='ready';send('setoption name Hash value 16');send('setoption name MultiPV value 1');send('isready');
            }else if(job.phase==='ready'&&line==='readyok'){
              this.ready=true;search();
            }else if(job.phase==='search'){
              const info=parseInfo(line,job.turn);
              if(info){job.info=info;job.onInfo(info)}
              const best=/^bestmove\s+(\S+)/.exec(line);
              if(best){
                clearTimeout(job.timer);this.job=null;
                resolve({best:/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(best[1])?best[1]:null,info:job.info});
                return;
              }
            }
          }
        };
        if(this.ready)search();
        else{deadline(30000,'Stockfish не инициализировался за 30 секунд.');send('uci')}
      }catch(e){fail('Не удалось запустить Stockfish: '+e.message)}
    });
  }
}
