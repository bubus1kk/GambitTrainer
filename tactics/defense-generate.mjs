import {Chess} from '../vendor/chess/chess.mjs';
import {legalFen,moveUci} from '../engine/position.mjs';
import {solve,defenseThreats,checkMove,exchange,VALUES,make} from './rules.mjs?v=960';
import {DEFENSE_CATEGORIES} from './data.mjs?v=960';
const F='abcdefgh',S=[...F].flatMap(f=>Array.from({length:8},(_,i)=>f+(i+1)));
const pick=(a,r)=>a[Math.floor(r()*a.length)],other=c=>c==='w'?'b':'w';
const templates={
 retreat:[
  {pieces:{d4:'Q',d7:'r'},piece:'d4',attacker:'d7'},
  {pieces:{c3:'R',g7:'b',b2:'P'},piece:'c3',attacker:'g7'},
  {pieces:{e4:'B',f6:'n'},piece:'e4',attacker:'f6'}],
 guard:[
  {pieces:{d4:'N',d8:'r',c1:'B'},piece:'d4',attacker:'d8'},
  {pieces:{d4:'B',g7:'q',a3:'R'},piece:'d4',attacker:'g7'},
  {pieces:{e4:'N',e7:'r',c3:'B'},piece:'e4',attacker:'e7'}],
 counterCapture:[
  {pieces:{c3:'R',g7:'b',h5:'N'},piece:'c3',attacker:'g7'},
  {pieces:{d4:'Q',d7:'r',c6:'B'},piece:'d4',attacker:'d7'},
  {pieces:{e4:'R',f6:'n',g5:'P'},piece:'e4',attacker:'f6'}],
 escapeFork:[
  {pieces:{c4:'R',g4:'Q',e5:'n',f4:'P'},attacker:'e5'},
  {pieces:{c4:'B',g4:'R',e5:'n',d4:'P'},attacker:'e5'},
  {pieces:{c3:'R',c7:'Q',e5:'b',f4:'P'},attacker:'e5'}],
 keepGuard:[
  {pieces:{d4:'N',d8:'r',e3:'B'},piece:'d4',defender:'e3'},
  {pieces:{e4:'B',e7:'r',f3:'B'},piece:'e4',defender:'f3'},
  {pieces:{d4:'N',g7:'q',d1:'R'},piece:'d4',defender:'d1'}],
 avoidTrade:[
  {pieces:{e5:'p',f7:'n',e2:'Q',d4:'P'},target:'e5'},
  {pieces:{d5:'n',e6:'p',d2:'R',c4:'P'},target:'d5'},
  {pieces:{d5:'b',c6:'p',d2:'Q',e4:'P'},target:'d5'}]
};
templates.safeExchange=templates.avoidTrade;
templates.defenseScan=[...templates.retreat,...templates.guard,...templates.escapeFork];
templates.blindDefense=[...templates.retreat,...templates.guard,...templates.counterCapture,...templates.escapeFork];
const prompts={
 defenseScan:()=> 'Нажми на любую свою фигуру стоимостью от 3 пешек, которую соперник может выгодно взять следующим ходом.',
 retreat:g=>'Уведи свою фигуру с '+g.piece+' на безопасное поле. Проверь и остальные фигуры.',
 guard:g=>'Защити свою фигуру на '+g.piece+' без её отхода и без взятия нападающего на '+g.attacker+'.',
 counterCapture:g=>'Устрани угрозу: возьми нападающую фигуру на '+g.attacker+' без новой потери.',
 escapeFork:()=> 'Две или больше твоих фигур под выгодным взятием. Устрани обе угрозы одним ходом.',
 keepGuard:g=>'Сделай ход защитником с '+g.defender+', но не оставляй фигуру на '+g.piece+' без защиты.',
 avoidTrade:()=> 'Найди ход без материальной потери. На доске есть заманчивое, но невыгодное взятие. Брать необязательно.',
 safeExchange:g=>'На '+g.target+' возможны разные взятия. Выбери то, которое не проигрывает материал с учётом ответов.',
 blindDefense:()=> 'Твой ход. Самостоятельно проверь угрозы по всей доске и сыграй так, чтобы соперник не мог выгодно взять твою фигуру.'
};
const hints={
 defenseScan:'Просмотри шахи, взятия и нападения соперника. Начни с ферзя и ладей; проверь, кто их защищает.',
 retreat:'Сначала найди поля отхода, затем проверь ответные взятия по всей доске.',
 guard:'Можно добавить защитника или закрыть линию атаки. Сравни стоимость атакующего и защищаемого.',
 counterCapture:'После взятия нападающего проверь, может ли соперник отбить или взять другую фигуру.',
 escapeFork:'Одна из возможностей — убрать источник двойной угрозы. Уход одной цели не всегда спасает вторую.',
 keepGuard:'Мысленно убери защитника с доски: какая фигура останется под ударом? Сохрани защиту.',
 avoidTrade:'Считай не только первое взятие: пешка 1, конь/слон 3, ладья 5, ферзь 9.',
 safeExchange:'Начинай расчёт с самой дешёвой берущей фигуры и всех легальных ответных взятий.',
 blindDefense:'Перед ходом проверь: шахи соперника, все взятия, незащищённые фигуры, линии после твоего хода.'
};
function fenOf(pieces,turn){
 const ranks=[];for(let r=8;r>0;r--){let row='',n=0;for(const f of F){const p=pieces[f+r];if(p){if(n)row+=n;row+=p;n=0}else n++}if(n)row+=n;ranks.push(row)}
 return ranks.join('/')+' '+turn+' - - 0 1';
}
function candidate(template,level,random){
 const flip=random()<.5,black=random()<.5,dx=pick([-2,-1,0,1,2],random),dy=pick([-2,-1,0,1,2],random);
 const map=s=>{let x=F.indexOf(s[0])+dx,y=+s[1]+dy;if(x<0||x>7||y<1||y>8)return null;return F[flip?7-x:x]+(black?9-y:y)};
 const pieces={},goal={};
 for(const [s,p] of Object.entries(template.pieces)){const dest=map(s);if(!dest||p.toLowerCase()==='p'&&/[18]$/.test(dest))return null;pieces[dest]=black?(p===p.toUpperCase()?p.toLowerCase():p.toUpperCase()):p}
 for(const k of ['piece','attacker','defender','target'])if(template[k])goal[k]=map(template[k]);
 const turn=black?'b':'w';
 for(const [king,side] of [['K','w'],['k','b']]){
  const free=S.filter(s=>!pieces[s]&&(side==='w'?+s[1]<=2:+s[1]>=7));if(!free.length)return null;pieces[pick(free,random)]=king;
 }
 // Sparse beginner positions; more unrelated pieces at higher levels.
 const count=level===1?Math.floor(random()*2):level===2?2+Math.floor(random()*2):4+Math.floor(random()*2);
 for(let i=0;i<count;i++){
  const side=i%2?other(turn):turn,type=pick(['p','p','n','b','r'],random);
  const empty=S.filter(s=>!pieces[s]&&(type!=='p'||!/[18]$/.test(s)));if(!empty.length)return null;
  pieces[pick(empty,random)]=side==='w'?type.toUpperCase():type;
 }
 return {fen:fenOf(pieces,turn),goal};
}
export function generateDefense({category='blindDefense',level='1',recent=[],random=Math.random,attempts=150}={}){
 const difficulty=level==='all'?1:Number(level);
 if(!DEFENSE_CATEGORIES.some(c=>c[0]===category)||![1,2,3].includes(difficulty))throw Error('Неизвестный режим защиты.');
 const excluded=new Set(recent);
 for(let i=0;i<Math.max(150,attempts);i++){
  const template=pick(templates[category],random),x=candidate(template,difficulty,random);
  if(!x||excluded.has(x.fen))continue;
  try{
   const g=legalFen(Chess,x.fen);if(g.isCheck()||g.isGameOver())continue;
   const threats=defenseThreats(g),goal=x.goal;
   if(['retreat','guard','counterCapture'].includes(category)&&!threats.some(t=>t.square===goal.piece&&t.line[0]?.slice(0,2)===goal.attacker))continue;
   if(['blindDefense','defenseScan'].includes(category)&&!threats.length)continue;
   if(category==='escapeFork'&&threats.filter(t=>t.line[0]?.slice(0,2)===goal.attacker).length<2)continue;
   if(category==='keepGuard'&&(threats.some(t=>t.square===goal.piece)||!g.attackers(goal.piece,g.turn()).includes(goal.defender)))continue;
   const task={...x,id:'generated:'+category+':'+x.fen,generated:true,category,level:difficulty,prompt:prompts[category](goal),hint:hints[category],explanation:'Проверяются легальные взятия и цепочки ответных взятий. Это тактическая проверка, не полный анализ движком.'};
   const result=solve(task);
   if(!result.valid.length)continue;
   const wrong=Object.entries(result.answers).filter(([,r])=>!r.ok);
   if(!wrong.length)continue;
   if(category==='keepGuard'&&!wrong.some(([k,r])=>k.startsWith(goal.defender)&&r.line?.length>1))continue;
   if(['avoidTrade','safeExchange'].includes(category)){
    const captures=g.moves({verbose:true}).filter(m=>m.captured&&m.to===goal.target);
    if(!captures.some(m=>!result.answers[moveUci(m)]?.ok&&result.answers[moveUci(m)]?.line?.length>1))continue;
    if(category==='safeExchange'&&!captures.some(m=>result.answers[moveUci(m)]?.ok))continue;
   }
   if(difficulty===3&&wrong.length<2)continue;
   task.example=result.valid[0].key;
   return {task,result};
  }catch{}
 }
 throw Error('Не удалось подобрать проверенную защитную позицию. Нажми «Следующая задача» для новой попытки.');
}
