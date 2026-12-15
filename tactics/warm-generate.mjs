// Mine fresh tactical motifs from legal simulated games, then use the verified
// procedural generator for categories that need a more controlled position.
import {Chess} from '../vendor/chess/chess.mjs';
import {moveUci,legalFen} from '../engine/position.mjs';
import {generate} from './generate.mjs?v=960';
import {solve,checkMove,defenseThreats,VALUES} from './rules.mjs?v=960';
const F='abcdefgh',pick=(a,r)=>a[Math.min(a.length-1,Math.floor(r()*a.length))];
const val=p=>VALUES[p]||0;
const scan=c=>['threat','defenseScan'].includes(c);
const gameCategories=new Set(['threat','defenseScan','blindDefense','defense','retreat','guard','counterCapture','escapeFork','avoidTrade','safeExchange','safeCapture','exchange','hanging','fork','mate']);
const count=g=>g.board().flat().filter(Boolean).length;
const other=c=>c==='w'?'b':'w';
const boardKey=fen=>fen.split(' ').slice(0,2).join(' ');
export function layoutKey(fen){
 const g=new Chess(fen),turn=g.turn(),pieces=g.board().flat().filter(Boolean);
 const encode=mirror=>pieces.map(p=>{const x=F.indexOf(p.square[0]),y=+p.square[1];return (p.color===turn?'s':'o')+p.type+F[mirror?7-x:x]+(turn==='w'?y:9-y)}).sort().join('');
 return [encode(false),encode(true)].sort()[0];
}
function moveShape(g,key){
 const a=key.slice(0,2),b=key.slice(2,4),p=g.get(a),t=g.get(b);
 if(!p||key.length<4)return g.get(a)?.type||'?';
 return p.type+(t?.type||'-')+Math.abs(F.indexOf(a[0])-F.indexOf(b[0]))+Math.abs(+a[1]-+b[1]);
}
export function warmSignature(task,result){
 const g=new Chess(task.fen),goal=task.goal||{},roles=['piece','attacker','defender','target','slider','anchor','king'].map(k=>goal[k]?g.get(goal[k])?.type||'-':'').join('');
 const keys=result.valid.map(v=>moveShape(g,scan(task.category)?v.line[0]||v.key:v.key));
 return task.category+':'+roles+':'+[...new Set(keys)].sort().slice(0,4).join(',');
}
function baseTask(category,level,fen,goal={}){
 return {id:'generated:'+category+':'+fen,category,level,fen,goal,generated:true,source:'legal-playout',prompt:'Найди решение.',hint:'Проверь шахи, взятия, угрозы и ответ соперника.',explanation:'Позиция получена из последовательности легальных ходов. Проверены условия задания и все легальные первые ходы.'};
}
function acceptable(task,result){
 if(!result.valid.length)return false;
 const answers=Object.entries(result.answers),wrong=answers.filter(([,r])=>!r.ok);
 if(!wrong.length)return false;
 if(scan(task.category))return wrong.length>=2;
 if(result.valid.length/answers.length>.9)return false;
 if(['avoidTrade','safeExchange'].includes(task.category)){
  const g=new Chess(task.fen);
  if(!g.moves({verbose:true}).some(m=>m.captured&&m.to===task.goal.target&&!result.answers[moveUci(m)]?.ok&&result.answers[moveUci(m)]?.line?.length>1))return false;
 }
 return true;
}
function tryGoal(g,category,level,goal,example){
 const t=baseTask(category,level,g.fen(),goal);
 if(example&&!scan(category)&&!checkMove(t,g,example).ok)return null;
 const result=solve(t);
 if(!acceptable(t,result))return null;
 t.example=result.valid[0].key;
 return {task:t,result};
}
export function minePosition(g,category,level,random=Math.random){
 if(g.isCheck()||g.isGameOver())return null;
 const moves=g.moves({verbose:true}),captures=moves.filter(m=>m.captured),pieces=g.board().flat().filter(Boolean);
 if(scan(category))return defenseThreats(g).length?tryGoal(g,category,level,{}):null;
 if(['blindDefense','defense','retreat','guard','counterCapture','escapeFork'].includes(category)){
  const threats=defenseThreats(g);
  if(!threats.length)return null;
  if(category==='blindDefense')return tryGoal(g,category,level,{});
  if(category==='escapeFork'){
   const a=threats.map(x=>x.line[0]?.slice(0,2)).find(a=>threats.filter(x=>x.line[0]?.startsWith(a)).length>=2);
   return a?tryGoal(g,category,level,{attacker:a}):null;
  }
  for(const t of threats.slice().sort((a,b)=>b.gain-a.gain)){
   const result=tryGoal(g,category,level,{piece:t.square,attacker:t.line[0].slice(0,2)});if(result)return result;
  }
  return null;
 }
 if(category==='hanging'){
  const t=baseTask(category,level,g.fen());
  const m=captures.find(m=>val(m.captured)>=3&&checkMove(t,g,m).ok);
  return m?tryGoal(g,category,level,{},m):null;
 }
 if(category==='mate'){
  if(level!==1)return null;
  const m=moves.find(m=>m.san.endsWith('#'));return m?tryGoal(g,category,1,{moves:1},m):null;
 }
 if(category==='fork'){
  const king=pieces.find(p=>p.color!==g.turn()&&p.type==='k').square;
  for(const m of moves.filter(m=>m.piece==='n'&&/[+#]$/.test(m.san)))for(const t of pieces.filter(p=>p.color!==g.turn()&&['q','r','b','n'].includes(p.type))){
   if(t.square===m.to)continue;
   const candidate=tryGoal(g,category,level,{king,target:t.square},m);if(candidate)return candidate;
  }
  return null;
 }
 for(const target of [...new Set(captures.map(m=>m.to))]){
  const choices=captures.filter(m=>m.to===target);
  if(['safeExchange','avoidTrade'].includes(category)){
   if(category==='safeExchange'&&choices.length<2)continue;
   const result=tryGoal(g,category,level,{target});if(result)return result;
  }else{
   const gain=category==='exchange'?Math.max(1,level):1;
   if(choices.length<2&&category==='exchange')continue;
   const t=baseTask(category,level,g.fen(),{target,gain});
   const valid=choices.filter(m=>checkMove(t,g,m).ok);
   if(!valid.length||!choices.some(m=>!checkMove(t,g,m).ok))continue;
   const result=tryGoal(g,category,level,{target,gain},valid[0]);if(result)return result;
  }
 }
 return null;
}
function chooseMove(g,random){
 const moves=g.moves({verbose:true});
 if(!moves.length)return null;
 // Favor natural development, centralization, castling and material-taking,
 // but retain stochastic play and occasional tactical mistakes to mine.
 const early=g.moveNumber()<=10;
 const weighted=moves.map(m=>{
  let w=1;
  if(m.captured)w+=Math.max(.5,2+val(m.captured)-val(m.piece)*.45);
  if(m.promotion)w+=5;
  if(m.san==='O-O'||m.san==='O-O-O')w+=4;
  if(early&&['n','b'].includes(m.piece)&&/[18]$/.test(m.from))w+=3;
  if(early&&m.piece==='p'&&/[cdef]/.test(m.to[0]))w+=2;
  if(early&&m.piece==='q')w*=.35;
  if(m.piece==='k'&&!m.captured&&!m.san.startsWith('O-O'))w*=.55;
  return {m,w};
 });
 let r=random()*weighted.reduce((a,x)=>a+x.w,0);
 for(const x of weighted){r-=x.w;if(r<=0)return x.m}
 return weighted.at(-1).m;
}
function matchesDensity(n,d){return d==='dense'?n>=22:d==='medium'?n>=11&&n<=23:n<=12}
export function generateWarm({category,level=1,density='auto',recent=[],history=[],random=Math.random,gameBudget=1200}={}){
 const excluded=new Set(),signatures=new Set(history.filter(x=>x.signature?.startsWith(category+':')).slice(-4).map(x=>x.signature));
 for(const fen of [...recent,...history.map(x=>x.fen)].filter(Boolean))try{excluded.add(layoutKey(fen))}catch{}
 let alternate=null;
 const accept=out=>{
  if(!out?.task||!acceptable(out.task,out.result))return null;
  const key=layoutKey(out.task.fen);if(excluded.has(key))return null;
  const signature=warmSignature(out.task,out.result);
  const enriched={task:{...out.task,signature,source:out.task.source||'procedural'},result:out.result};
  if(signatures.has(signature)){alternate??=enriched;return null}
  return enriched;
 };
 const deadline=Date.now()+gameBudget;
 if(gameCategories.has(category)&&density!=='sparse'&&(category!=='mate'||level===1)){
  for(let i=0;i<4&&Date.now()<deadline;i++){
   const g=new Chess(),start=density==='dense'?8:24,max=density==='dense'?44:110;
   for(let p=0;p<max&&Date.now()<deadline;p++){
    const m=chooseMove(g,random);if(!m)break;g.move(m);
    if(p<start||p%3!==i%3||!matchesDensity(count(g),density))continue;
    try{const out=accept(minePosition(g,category,Number(level),random));if(out)return out}catch{}
   }
  }
 }
 // Reuse the full generator, not the fourteen fixed warm-up cards. Bounded
 // retries with strict board de-duplication, even when motifs recur.
 for(let i=0;i<4;i++){
  try{const out=generate({category,level:String(level),density,recent:[...recent,...history.map(x=>x.fen)].filter(Boolean),random,attempts:150});const found=accept(out);if(found)return found}catch{}
  if(alternate&&i>=1)return alternate;
 }
 if(alternate)return alternate;
 throw Error('Не найдена новая проверенная позиция. Выбери следующую задачу.');
}
