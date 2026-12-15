import {Chess} from '../vendor/chess/chess.mjs';
import {solve} from './rules.mjs?v=980';
import {realCategory} from './real-categories.mjs?v=980';
import {layoutKey} from './warm-generate.mjs?v=970';
const band=r=>r<=1050?1:r<=1500?2:3;
const count=fen=>(fen.split(' ')[0].match(/[prnbqk]/gi)||[]).length;
const density=n=>n<=10?'sparse':n<=21?'medium':'dense';
export function generateReal({bank,category,level=1,density:requested='auto',recent=[],history=[],random=Math.random}={}){
 const spec=realCategory(category);
 if(!spec)throw Error('Неизвестная категория реальных задач.');
 const tags=spec[2].split(' '),excluded=new Set();
 for(const fen of [...recent,...history.map(x=>x.fen)].filter(Boolean))try{excluded.add(layoutKey(fen))}catch{}
 const want=Number(level)||1,groups=new Map();
 for(const row of bank){
  const [id,fen,line,rating,theme]=row,has=theme.split(' ');
  if(!tags.every(t=>has.includes(t)))continue;
  const score=Math.abs(band(rating)-want)*3+(requested==='auto'||density(count(fen))===requested?0:1);
  if(!groups.has(score))groups.set(score,[]);groups.get(score).push(row);
 }
 for(const score of [...groups.keys()].sort((a,b)=>a-b)){
  const pool=groups.get(score);
  // Sample without replacement; keep the existing recent-layout guard across modes.
  while(pool.length){
   const [id,fen,raw,rating,theme,url]=pool.splice(Math.min(pool.length-1,Math.floor(random()*pool.length)),1)[0];
   try{
    if(excluded.has(layoutKey(fen)))continue;
    const line=raw.split(' '),g=new Chess(fen);
    if(!line.length||line.length%2!==1||g.isGameOver())continue;
    for(const u of line)g.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});
    const task={id:'lichess:'+id,category,level:band(rating),fen,goal:{moves:(line.length+1)/2},example:line[0],realLine:line,rating,realTags:theme.split(' '),puzzleId:id,source:'lichess-cc0',sourceUrl:'https://lichess.org/training/'+id,gameUrl:url,generated:true,signature:category+':lichess:'+id,prompt:spec[3],hint:'Проверь шахи, взятия, угрозы и ответ соперника.',explanation:'Задача из открытой базы Lichess (CC0). Ответы сверяются с опубликованной последовательностью решения; альтернативные варианты не анализируются движком.'};
    const result=solve(task);if(!result.valid.length||!result.answers[task.example]?.ok)continue;
    return {task,result};
   }catch{}
  }
 }
 throw Error('Нет новой задачи этой темы. Выбери другую тему или сложность.');
}
