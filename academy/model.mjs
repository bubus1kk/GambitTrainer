import {Chess} from '../vendor/chess/chess.mjs';
export const squares=[...'abcdefgh'].flatMap(f=>Array.from({length:8},(_,i)=>f+(i+1)));
export const pick=(a,r=Math.random)=>a[Math.min(a.length-1,Math.floor(r()*a.length))];
export function shuffle(a,r=Math.random){const b=[...a];for(let i=b.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b}
export function geometry(piece,a,b){
 if(a===b)return false;const x=Math.abs(a.charCodeAt(0)-b.charCodeAt(0)),y=Math.abs(+a[1]-+b[1]);
 return piece==='n'?x*y===2:piece==='k'?Math.max(x,y)===1:piece==='b'?x===y:piece==='r'?x*y===0:piece==='q'?x===y||x*y===0:false;
}
export function reachable(piece,a,b){if(piece==='b')return ((a.charCodeAt(0)+Number(a[1]))%2)===((b.charCodeAt(0)+Number(b[1]))%2);return true}
export function basics(piece,r=Math.random){const at=pick(squares,r);return {piece,at,stars:shuffle(squares.filter(s=>s!==at&&reachable(piece,at,s)),r).slice(0,5),moves:0}}
export const groups=[
 ['defense','Защита и спасение','defensiveMove'],['draw','Спасение ничьей','defensiveMove equality'],
 ['mate','Матовые комбинации','mate'],['fork','Вилка','fork'],['pin','Связка','pin'],['skewer','Линейный удар','skewer'],
 ['discovery','Вскрытое нападение','discoveredAttack'],['double','Двойной шах','doubleCheck'],
 ['overload','Устранение защитника','capturingDefender'],['intermezzo','Промежуточный ход','intermezzo'],['xray','Рентген','xRayAttack'],
 ['zugzwang','Цугцванг','zugzwang'],['interference','Перекрытие','interference'],
 ['greek','Атака с жертвой на королевском фланге','sacrifice kingsideAttack'],['deflection','Отвлечение','deflection'],['attraction','Завлечение','attraction'],
 ['promotion','Недопревращение','underPromotion'],['desperado','Жертвы','sacrifice'],
 ['counter','Ответный шах',''],['undermining','Уничтожение защитника','capturingDefender'],['clearance','Освобождение линии','clearance'],
 ['pawn','Пешечные окончания','pawnEndgame'],['rook','Ладейные окончания','rookEndgame'],['bishop','Слоновые окончания','bishopEndgame'],['knight','Коневые окончания','knightEndgame'],['queen','Ферзевые окончания','queenEndgame']
];
export function poolFor(bank,theme='all',rating=1000,limit=400,r=Math.random){
 const tags=(groups.find(g=>g[0]===theme)?.[2]||'').split(' ').filter(Boolean);
 const pool=bank.filter(x=>{if(!tags.every(t=>x[4].split(' ').includes(t)))return false;if(theme==='counter'){try{const g=new Chess(x[1]);if(!g.isCheck())return false;uci(g,x[2].split(' ')[0]);return g.isCheck()}catch{return false}}return true});
 const ranked=pool.map(x=>({x,score:Math.abs(x[3]-rating)+r()*180})).sort((a,b)=>a.score-b.score);
 return shuffle(ranked.slice(0,Math.min(limit,ranked.length)).map(x=>x.x),r);
}
export function countLogic(regions,n,cap=2){
 let total=0,first=null;const usedCols=new Set(),usedRegs=new Set(),path=[];
 function dfs(row){if(total>=cap)return;if(row===n){total++;first??=[...path];return}
  for(let col=0;col<n;col++){const region=regions[row*n+col];if(usedCols.has(col)||usedRegs.has(region)||row&&Math.abs(col-path[row-1])<=1)continue;
   usedCols.add(col);usedRegs.add(region);path.push(col);dfs(row+1);path.pop();usedCols.delete(col);usedRegs.delete(region)}
 }
 dfs(0);return {total,solution:first};
}
export function logic(n=5,r=Math.random){
 // Connected regions are expanded from a valid placement, then uniqueness is checked.
 for(let trial=0;trial<1000;trial++){
  const solution=shuffle(Array.from({length:n},(_,i)=>i),r);
  if(solution.some((x,i)=>i&&Math.abs(x-solution[i-1])<=1))continue;
  const reg=Array(n*n).fill(-1);for(let y=0;y<n;y++)reg[y*n+solution[y]]=y;
  while(reg.includes(-1)){
   const edges=[];for(let i=0;i<reg.length;i++)if(reg[i]>=0){const y=Math.floor(i/n),x=i%n;for(const [a,b] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]])if(a>=0&&a<n&&b>=0&&b<n&&reg[b*n+a]<0)edges.push([b*n+a,reg[i]])}
   const [cell,color]=pick(edges,r);reg[cell]=color;
  }
  const check=countLogic(reg,n);if(check.total===1)return {n,regions:reg,solution:check.solution};
 }
 return null;
}
export const endings=[
 ['Ферзь против короля','7k/8/8/8/8/3K4/4Q3/8 w - - 0 1','win'],
 ['Ладья против короля','7k/8/8/8/3K4/8/4R3/8 w - - 0 1','win'],
 ['Две ладьи','7k/8/8/8/3K4/8/4RR2/8 w - - 0 1','win'],
 ['Два слона','7k/8/8/8/3K4/8/4BB2/8 w - - 0 1','win'],
 ['Слон и конь','7k/8/8/8/3K4/8/4BN2/8 w - - 0 1','win'],
 ['Ферзь против ладьи','7k/6r1/8/8/3K4/8/4Q3/8 w - - 0 1','win'],
 ['Король и проходная пешка','8/5k2/8/4KP2/8/8/8/8 w - - 0 1','win'],
 ['Оппозиция','8/4k3/8/4K3/4P3/8/8/8 w - - 0 1','auto'],
 ['Правило квадрата','8/7k/8/P7/8/8/8/7K w - - 0 1','auto'],
 ['Крайняя пешка','k7/P7/K7/8/8/8/8/8 b - - 0 1','auto'],
 ['Ферзь против пешки на седьмой','8/8/8/8/4K3/7Q/1p6/k7 w - - 0 1','auto'],
 ['Ладья против пешки','8/8/8/4k3/8/3p4/8/3R2K1 w - - 0 1','auto'],
 ['Ладейное окончание: мост','1K1k4/1P6/8/8/8/8/r7/5R2 w - - 0 1','auto'],
 ['Ладейное окончание: защита','8/4k3/r7/4PK2/8/8/8/7R b - - 0 1','auto'],
 ['Слон и крайняя пешка','k7/P7/2K5/8/8/8/8/2B5 w - - 0 1','auto'],
 ['Ладья против слона','7k/6b1/8/8/3K4/8/4R3/8 w - - 0 1','auto'],
 ['Ферзевое окончание','6k1/5p2/8/8/4K3/8/4Q3/7q w - - 0 1','auto'],
 ['Ладьи и пешки','6k1/5p2/8/3P4/4K3/8/R7/7r w - - 0 1','auto']
];
export function uci(g,u){return g.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]})}
export function scoreCategory(c){return c==='win'||c==='cursed-win'?1:c==='loss'||c==='blessed-loss'?-1:0}
export function validEnding(fen){const g=new Chess(fen),k=g.board().flat().find(p=>p?.type==='k'&&p.color!==g.turn());return !!k&&!g.isAttacked(k.square,g.turn())&&!g.isGameOver()}
