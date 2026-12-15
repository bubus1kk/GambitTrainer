import {Chess} from '../vendor/chess/chess.mjs';
import {legalFen,moveUci} from '../engine/position.mjs';
import {solve,checkMove,hasInitialThreat,defenseThreats,DEFENSE_MOVES} from './rules.mjs?v=960';
import {hardProfile} from './difficulty-profile.mjs?v=920';
const F='abcdefgh',S=[...F].flatMap(f=>Array.from({length:8},(_,i)=>f+(i+1)));
const pick=(a,r)=>a[Math.min(a.length-1,Math.floor(r()*a.length))];
const scan=t=>t.category==='threat'||t.category==='defenseScan';
const limits={p:8,n:2,b:2,r:2,q:1,k:1};
export function pieceCount(fen){return (fen.split(' ')[0].match(/[prnbqk]/gi)||[]).length}
export function densityOf(n){return n<=10?'sparse':n<=19?'medium':'dense'}
export function densityTarget(mode,recent,random){
 const previous=recent.length?densityOf(pieceCount(recent.at(-1))):null;
 if(mode==='sparse')return 5+Math.floor(random()*6);
 if(mode==='medium')return 12+Math.floor(random()*7);
 if(mode==='dense')return 24+Math.floor(random()*7);
 return densityTarget(pick(['sparse','medium','dense'].filter(x=>x!==previous),random),[],random);
}
function fenOf(pieces,turn,rights){
 const m=new Map(pieces.map(p=>[p.square,p.color==='w'?p.type.toUpperCase():p.type]));
 const ranks=[];for(let r=8;r>0;r--){let row='',n=0;for(const f of F){const p=m.get(f+r);if(p){if(n)row+=n;row+=p;n=0}else n++}if(n)row+=n;ranks.push(row)}
 return ranks.join('/')+' '+turn+' '+rights+' - 0 1';
}
function protectedSquares(t){
 return new Set([...Object.values(t.goal||{}).filter(x=>typeof x==='string'),...(t.example.match(/[a-h][1-8]/g)||[]),...((t.prompt+' '+t.hint+' '+t.explanation).match(/\b[a-h][1-8]\b/g)||[])]);
}
function allowed(pieces,color,type){
 return pieces.filter(p=>p.color===color).length<16&&pieces.filter(p=>p.color===color&&p.type===type).length<limits[type];
}
function addition(pieces,protectedSet,random){
 const types=['p','p','p','n','b','r','q'].filter(t=>allowed(pieces,'w',t)&&allowed(pieces,'b',t));
 if(!types.length)return null;
 const type=pick(types,random),next=pieces.map(p=>({...p}));
 for(const color of ['w','b']){
  const free=S.filter(s=>!next.some(p=>p.square===s)&&!protectedSet.has(s)&&(type!=='p'||!/[18]$/.test(s)));
  if(!free.length)return null;
  const home=free.filter(s=>type==='p'?(color==='w'?+s[1]>=2&&+s[1]<=4:+s[1]>=5&&+s[1]<=7):(color==='w'?+s[1]<=3:+s[1]>=6));
  const square=pick(home.length&&random()<.86?home:free,random);next.push({square,color,type});
 }
 return next;
}
function removal(pieces,protectedSet,random,min){
 if(pieces.length<=min)return null;
 const pool=pieces.filter(p=>p.type!=='k'&&!protectedSet.has(p.square));
 if(!pool.length)return null;
 const first=pick(pool,random),same=pool.filter(p=>p.color!==first.color&&p.type===first.type);
 const second=pieces.length>min+1&&same.length?pick(same,random):null;
 return pieces.filter(p=>p!==first&&p!==second);
}
function initial(t,g){
 const cat=t.category,goal=t.goal;
 if(!DEFENSE_MOVES.has(cat)&&cat!=='defenseScan')return hasInitialThreat(t);
 const threats=defenseThreats(g);
 if(['retreat','guard','counterCapture'].includes(cat))return threats.some(x=>x.square===goal.piece&&x.line[0]?.slice(0,2)===goal.attacker);
 if(cat==='escapeFork')return threats.filter(x=>x.line[0]?.slice(0,2)===goal.attacker).length>=2;
 if(cat==='keepGuard')return !threats.some(x=>x.square===goal.piece)&&g.attackers(goal.piece,g.turn()).includes(goal.defender);
 if(cat==='blindDefense'||cat==='defenseScan')return threats.length>0;
 return true;
}
function budget(){const memo=new Map();memo.maxNodes=5000;return memo}
function quick(t,g){
 if(g.isCheck()||g.isGameOver()||!initial(t,g))return false;
 if(scan(t))return defenseThreats(g).some(x=>x.square===t.example);
 const m=g.moves({verbose:true}).find(m=>moveUci(m)===t.example);
 return !!m&&checkMove(t,g,m,t.goal.moves||1,budget()).ok;
}
function finalCheck(t,g){
 if(!quick(t,g))return null;
 const result=solve(t,t.fen,t.goal.moves||1,budget());
 if(!result.valid.length||!result.answers[t.example]?.ok)return null;
 if(DEFENSE_MOVES.has(t.category)||t.category==='defenseScan'){
  const wrong=Object.entries(result.answers).filter(([,r])=>!r.ok);
  if(!wrong.length||t.level===3&&wrong.length<2)return null;
  if(t.category==='keepGuard'&&!wrong.some(([k,r])=>k.startsWith(t.goal.defender)&&r.line?.length>1))return null;
  if(['avoidTrade','safeExchange'].includes(t.category)){
   const captures=g.moves({verbose:true}).filter(m=>m.captured&&m.to===t.goal.target);
   if(!captures.some(m=>!result.answers[moveUci(m)]?.ok&&result.answers[moveUci(m)]?.line?.length>1))return null;
   if(t.category==='safeExchange'&&!captures.some(m=>result.answers[moveUci(m)]?.ok))return null;
  }
 }else if(t.level===3&&t.category!=='mate'&&!hardProfile(t,g,result).ok)return null;
 if(t.category==='mate'&&t.goal.moves>1){
  const shorter={...t,goal:{moves:t.goal.moves-1}};
  if(solve(shorter,t.fen,shorter.goal.moves,budget()).valid.length)return null;
 }
 return result;
}
const hints={fork:'Ищи шах конём и вторую цель.',pin:'Проверь линию через две цели.',unpin:'Сними связку, не потеряв фигуру.',discovery:'Открой линию неподвижной фигуре.',discoveryCheck:'Освободи линию шаха.',defense:'Сравни уход, взятие и прикрытие.',hanging:'Ищи ценную фигуру без ответа.',safeCapture:'Посчитай ответные взятия.',exchange:'Сравни цену фигур и порядок взятий.',threat:'Проверь выгодные взятия соперника.',mate:'Проверь шахи и поля отхода.',preventMate:'Найди матовую угрозу.',backRank:'Проверь поля отхода короля и линию шаха.',pawn:'Проверь взятие и блокировку пешки.',advantage:'Сохрани перевес после ответных взятий.'};
export function diversify(base,{density='auto',recent=[],random=Math.random}={}){
 const seed=base.task,g=new Chess(seed.fen),start=pieceCount(seed.fen),requested=densityTarget(density,recent,random);
 const target=seed.category==='mate'&&seed.goal.moves>1?Math.min(requested,seed.goal.moves===3?9:16):requested;
 const protectedSet=protectedSquares(seed),excluded=new Set(recent),rights=g.fen().split(' ')[2];
 if(rights!=='-')for(const s of ['a1','e1','h1','a8','e8','h8'])protectedSet.add(s);
 let pieces=g.board().flat().filter(Boolean),states=[],deadline=Date.now()+2400;
 const grow=target>start;
 if(Math.abs(target-start)<2)return base;
 for(let i=0;i<64&&Date.now()<deadline;i++){
  const n=pieces.length;if(grow?n>=target:n<=target)break;
  const min=Math.max(target,seed.level===3&&seed.category!=='mate'&&seed.seedId?start:3);
  const next=grow?addition(pieces,protectedSet,random):removal(pieces,protectedSet,random,min);
  if(!next||next.length===n)continue;
  const fen=fenOf(next,g.turn(),rights);if(excluded.has(fen))continue;
  const t={...seed,fen,id:'generated:'+seed.category+':'+fen};
  try{const pos=legalFen(Chess,fen);if(!quick(t,pos))continue;pieces=next;states.push(t)}catch{}
 }
 for(let i=states.length-1;i>=0&&Date.now()<deadline+900;i--){
  const t=states[i];
  try{const result=finalCheck(t,legalFen(Chess,t.fen));if(!result)continue;
   return {task:{...t,hint:hints[t.category]||t.hint,explanation:DEFENSE_MOVES.has(t.category)||t.category==='defenseScan'?'Проверены немедленные взятия и локальные размены.':'Позиция проверена по правилам этой задачи.'},result};
  }catch{}
 }
 return base;
}
