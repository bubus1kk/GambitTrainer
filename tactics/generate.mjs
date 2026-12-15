import {Chess} from '../vendor/chess/chess.mjs';
import {legalFen,moveUci} from '../engine/position.mjs';
import {TASKS,DEFENSE_CATEGORIES} from './data.mjs?v=960';
import {generateDefense} from './defense-generate.mjs?v=960';
import {solve,hasInitialThreat,checkMove} from './rules.mjs?v=960';
import {hardProfile} from './difficulty-profile.mjs?v=920';
import {diversify} from './position-variety.mjs?v=960';
const FILES='abcdefgh',SQUARES=[...FILES].flatMap(f=>Array.from({length:8},(_,i)=>f+(i+1)));
const pick=(a,r)=>a[Math.min(a.length-1,Math.floor(r()*a.length))];
function transform(seed,flipFile,flipColor,random){
 const g=new Chess(seed.fen),all=g.board().flat().filter(Boolean),rights=g.fen().split(' ')[2];
 const mentioned=new Set([...Object.values(seed.goal).filter(v=>typeof v==='string'),...(seed.example.match(/[a-h][1-8]/g)||[]),...((seed.prompt+' '+seed.hint+' '+seed.explanation).match(/\b[a-h][1-8]\b/g)||[])]);
 const moveKing=p=>p.type!=='k'||mentioned.has(p.square)||seed.category==='advantage';
 const canShift=rights==='-'&&!['mate','backRank','preventMate','pawn'].includes(seed.category);
 let dx=0,dy=0;
 if(canShift){
  const core=all.filter(moveKing),points=[...core.map(p=>p.square),...mentioned].filter(s=>/^[a-h][1-8]$/.test(s));
  const offsets=[];for(let x=-3;x<=3;x++)for(let y=-3;y<=3;y++)if(points.every(s=>FILES.indexOf(s[0])+x>=0&&FILES.indexOf(s[0])+x<8&&+s[1]+y>=1&&+s[1]+y<=8)&&core.every(p=>p.type!=='p'||(+p.square[1]+y>1&&+p.square[1]+y<8)))offsets.push([x,y]);
  if(offsets.length)[dx,dy]=pick(offsets,random);
 }
 const reflect=s=>FILES[flipFile?7-FILES.indexOf(s[0]):FILES.indexOf(s[0])]+(flipColor?9-Number(s[1]):Number(s[1]));
 const map=s=>reflect(FILES[FILES.indexOf(s[0])+dx]+(Number(s[1])+dy));
 const pieces=all.map(p=>({...p,square:canShift&&!moveKing(p)?reflect(p.square):map(p.square),color:flipColor?(p.color==='w'?'b':'w'):p.color}));
 for(const p of pieces.filter(p=>p.type==='k'))if(pieces.some(x=>x!==p&&x.square===p.square)){if(!canShift)return null;const free=SQUARES.filter(s=>!pieces.some(x=>x.square===s));p.square=pick(free,random)}
 if(new Set(pieces.map(p=>p.square)).size!==pieces.length)return null;
 const goal=Object.fromEntries(Object.entries(seed.goal).map(([k,v])=>[k,typeof v==='string'&&/^[a-h][1-8]$/.test(v)?map(v):v]));
 const transText=t=>{let s=t.replace(/[a-h][1-8]/g,map);if(flipColor)s=s.replace(/белых|чёрных|белые|чёрные|Белая|Чёрная|Белый|Чёрный|восьмой|первой/g,w=>({белых:'чёрных',чёрных:'белых',белые:'чёрные',чёрные:'белые',Белая:'Чёрная',Чёрная:'Белая',Белый:'Чёрный',Чёрный:'Белый',восьмой:'первой',первой:'восьмой'})[w]);return s};
 const example=seed.example.replace(/[a-h][1-8]/g,map);
 const turn=flipColor?(g.turn()==='w'?'b':'w'):g.turn();
 const castling=flipColor?g.fen().split(' ')[2].split('').map(x=>x===x.toUpperCase()?x.toLowerCase():x.toUpperCase()).sort((a,b)=>'KQkq'.indexOf(a)-'KQkq'.indexOf(b)).join(''):g.fen().split(' ')[2];
 return {pieces,turn,castling,task:{...seed,goal,example,prompt:transText(seed.prompt),hint:transText(seed.hint),explanation:transText(seed.explanation)}};
}
function fenOf(pieces,turn,rights){
 const m=new Map(pieces.map(p=>[p.square,p.color==='w'?p.type.toUpperCase():p.type]));
 const ranks=[];for(let r=8;r>0;r--){let row='',n=0;for(const f of FILES){const p=m.get(f+r);if(!p)n++;else{if(n)row+=n;n=0;row+=p}}if(n)row+=n;ranks.push(row)}
 return ranks.join('/')+' '+turn+' '+rights+' - 0 1';
}
function candidate(seed,random,mutate,hard=false){
 const rights=new Chess(seed.fen).fen().split(' ')[2];
 const x=transform(seed,rights==='-'&&random()<.5,random()<.5,random);if(!x)return null;
 const used=new Set(x.pieces.map(p=>p.square)),protectedSquares=new Set([...Object.values(x.task.goal).filter(v=>typeof v==='string'),...(x.task.example.match(/[a-h][1-8]/g)||[]),...((x.task.prompt+' '+x.task.hint+' '+x.task.explanation).match(/\b[a-h][1-8]\b/g)||[])]);
 // Randomly move a non-essential king or add a new minor piece in sparse positions.
 // Full-board opening patterns keep castling/pawn geometry and mutate a non-essential knight.
 if(hard){
  if(rights==='-'){
   // Two new pieces create actual distractors; stay within normal material limits.
   for(let j=0;j<2;j++){
    const color=j===0?x.turn:(x.turn==='w'?'b':'w'),type=pick(['n','b','r','p'],random);
    const empty=SQUARES.filter(s=>!used.has(s)&&!protectedSquares.has(s)&&(type!=='p'||!/[18]$/.test(s)));
    if(!empty.length)return null;const square=pick(empty,random);used.add(square);x.pieces.push({type,color,square});
   }
  }else{
   // Full-board mate-defense positions: preserve castling and move two nonessential knights.
   const pool=x.pieces.filter(p=>p.type==='n'&&!protectedSquares.has(p.square));
   for(let j=0;j<2;j++){if(!pool.length)return null;const p=pool.splice(Math.floor(random()*pool.length),1)[0];const empty=SQUARES.filter(s=>!used.has(s)&&!protectedSquares.has(s));if(!empty.length)return null;const square=pick(empty,random);used.delete(p.square);used.add(square);p.square=square;}
  }
 }else if(mutate){
  const pool=x.pieces.filter(p=>!protectedSquares.has(p.square)&&(rights==='-'?p.type==='k':p.type==='n'));
  const empty=SQUARES.filter(s=>!used.has(s)&&!protectedSquares.has(s));
  if(pool.length&&empty.length&&(rights!=='-'||random()<.65)){
   const p=pick(pool,random);p.square=pick(empty,random);
  }else if(rights==='-'&&empty.length&&x.pieces.length<10){
   const color=random()<.5?'w':'b',type=pick(['n','b','r','p'],random);
   const squares=empty.filter(s=>type!=='p'||!/[18]$/.test(s));if(squares.length)x.pieces.push({type,color,square:pick(squares,random)});
  }else return null;
 }
 return {...x.task,fen:fenOf(x.pieces,x.turn,x.castling),seedId:seed.id,generated:true};
}
export function generateBase({category='all',level='all',recent=[],random=Math.random,attempts=50}={}){
 if(DEFENSE_CATEGORIES.some(c=>c[0]===category))return generateDefense({category,level,recent,random,attempts});
 const hard=+level===3;
 const seeds=TASKS.filter(t=>(category==='all'||category===t.category)&&(level==='all'||+level===t.level||(hard&&t.category!=='mate'&&t.level===2)));
 if(!seeds.length)throw Error('Для этой категории нет выбранного уровня. Измени сложность.');
 const excluded=new Set(recent),fixed=new Set(TASKS.map(t=>t.fen));
 for(let i=0;i<attempts;i++){
  const seed=pick(seeds,random);
  // Prefer new geometry, then allow a reflected/color-reversed validated training position.
  const complex=hard&&seed.category!=='mate';
  const t=candidate(seed,random,i<attempts-8,complex);
  if(!t||excluded.has(t.fen)||fixed.has(t.fen))continue;
  try{
   const g=legalFen(Chess,t.fen);
   if(g.isGameOver()||g.isCheck()||!hasInitialThreat(t))continue;
   if(t.category!=='threat'){
    const m=g.moves({verbose:true}).find(m=>moveUci(m)===t.example);
    if(!m||!checkMove(t,g,m).ok)continue;
   }
   const result=solve(t);
   if(!result.valid.length||!result.answers[t.example]?.ok)continue;
   if(complex&&!hardProfile(t,g,result).ok)continue;
   if(t.category==='mate'&&t.goal.moves>1){
    // Reject positions with a shorter forced mate, not merely label them as harder.
    const shorter={...t,goal:{moves:t.goal.moves-1}},memo=new Map();if(g.moves({verbose:true}).some(m=>checkMove(shorter,g,m,shorter.goal.moves,memo).ok))continue;
   }
   return {task:{...t,level:complex?3:t.level,id:'generated:'+t.category+':'+t.fen},result};
  }catch{}
 }
 throw Error('Не удалось подобрать новую проверенную позицию. Повтори или измени сложность.');
}

export function generate(options={}){return diversify(generateBase(options),options)}
