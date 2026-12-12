export const KEY='gambit-play-v84';
export function empty(){return {manual:[],archive:[],archiveUser:'',archiveTimes:[],games:[],source:'manual'}}
export function read(storage){
  try{const x=JSON.parse(storage.getItem(KEY)||'null');if(!x||typeof x!=='object')return empty();const rows=a=>Array.isArray(a)?a.filter(r=>r&&['win','loss','draw'].includes(r.outcome)&&Number.isFinite(r.at)).slice(0,100):[];return {manual:rows(x.manual),archive:rows(x.archive),archiveUser:typeof x.archiveUser==='string'?x.archiveUser:'',archiveTimes:Array.isArray(x.archiveTimes)?x.archiveTimes.filter(Number.isFinite).slice(-600):[],games:Array.isArray(x.games)?x.games.filter(r=>r&&typeof r.pgn==='string'&&Number.isFinite(r.at)).slice(0,30):[],source:x.source==='archive'?'archive':'manual'}}catch{return empty()}
}
