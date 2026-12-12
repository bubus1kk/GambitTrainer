import {UciEngine} from './uci.mjs';
import {positionMap,moveUci,legalFen,terminal,pvSan,evaluation} from './position.mjs';

const root=document.getElementById('gambit2'),$=id=>document.getElementById(id);
const files='abcdefgh',names={P:'пешка',N:'конь',B:'слон',R:'ладья',Q:'ферзь',K:'король'};
const engine=new UciEngine();
let Chess,game,initialFen,art,active=false,loading=null,selected='',flipped=false,last=[],best=null,revision=0,busy=false,moving=false,promotion=null;
const el=$('anBoard');
function feedback(t,error=false){$('anFeedback').textContent=t;$('anFeedback').className='feedback'+(error?' bad':'')}
function setBusy(value){busy=value;$('anRun').disabled=value||!game||!!terminal(game);$('anStop').disabled=!value}
function cancelSearch(close=false){
  revision++;if(close)engine.dispose();else engine.cancel();setBusy(false);
}
function clearEval(){
  best=null;$('anScore').textContent='—';$('anBest').textContent='Запусти анализ позиции.';$('anPV').textContent='';
  $('anWhite').style.height='50%';$('anMeter').setAttribute('aria-valuenow','0');$('anMeter').setAttribute('aria-valuetext','Нет оценки');drawArrow();
}
function cellCoords(s){const x=files.indexOf(s[0]),y=8-Number(s[1]);return flipped?[7-x,7-y]:[x,y]}
function drawArrow(){
  el.querySelector('.an-arrow')?.remove();el.querySelectorAll('.an-recommend').forEach(x=>x.classList.remove('an-recommend'));
  if(!best||moving||!active)return;
  const a=best.slice(0,2),b=best.slice(2,4);const [x,y]=cellCoords(a),[tx,ty]=cellCoords(b);
  el.querySelector('[data-pos="'+a+'"]')?.classList.add('an-recommend');el.querySelector('[data-pos="'+b+'"]')?.classList.add('an-recommend');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 8 8');svg.setAttribute('aria-hidden','true');svg.classList.add('an-arrow');
  const dx=tx-x,dy=ty-y,len=Math.hypot(dx,dy);if(!len)return;
  const ex=tx+.5,ey=ty+.5,ux=dx/len,uy=dy/len;
  const line=document.createElementNS(svg.namespaceURI,'line');
  for(const [k,v] of Object.entries({x1:x+.5,y1:y+.5,x2:ex-ux*.34,y2:ey-uy*.34,stroke:'#e6ab35','stroke-width':.13,'stroke-linecap':'round'}))line.setAttribute(k,v);
  const head=document.createElementNS(svg.namespaceURI,'polygon');
  head.setAttribute('points',[[ex,ey],[ex-ux*.43-uy*.18,ey-uy*.43+ux*.18],[ex-ux*.43+uy*.18,ey-uy*.43-ux*.18]].map(p=>p.join(',')).join(' '));
  head.setAttribute('fill','#e6ab35');svg.append(line,head);el.append(svg);
}
function draw(){
  if(!game)return;
  art.clearMotion(el);el.replaceChildren();const map=positionMap(game);
  const legal=selected&&!terminal(game)?new Set(game.moves({square:selected,verbose:true}).map(m=>m.to)):new Set();
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){
    const f=flipped?7-x:x,r=flipped?y+1:8-y,s=files[f]+r,p=map[s],button=document.createElement('button');
    button.type='button';button.className='sq '+((f+r)%2?'dark':'light');button.dataset.pos=s;
    button.setAttribute('aria-label',s+(p?' '+(p[0]==='w'?'белые ':'чёрные ')+names[p[1]]:''));
    if(last.includes(s))button.classList.add('last');if(selected===s)button.classList.add('sel');if(legal.has(s))button.classList.add('an-legal');
    if(p){button.innerHTML=art.piece(p);if(p[1]==='K'&&p[0]===game.turn()&&game.isCheck())button.classList.add('an-check-king')}
    if(x===0){const c=document.createElement('span');c.className='coord';c.textContent=r;button.append(c)}
    if(y===7){const c=document.createElement('span');c.className='coord file';c.textContent=files[f];button.append(c)}
    button.onclick=()=>tap(s);el.append(button);
  }
  drawArrow();
}
function updateState(){
  const ending=terminal(game);
  $('anTurn').textContent=ending||('Ход: '+(game.turn()==='w'?'белые':'чёрные'));
  $('anState').textContent=ending||(game.isCheck()?'Шах':'Текущая позиция');
  $('anHistory').textContent=game.history().join(' ')||'Ходов пока нет.';
  $('anUndo').disabled=!game.history().length;setBusy(busy);
}
function afterChange(auto=true){cancelSearch();clearEval();draw();updateState();if(auto&&$('anAuto').checked&&active&&!document.hidden&&!terminal(game))run()}
function load(g){game=g;initialFen=g.fen();last=[];selected='';afterChange(false);feedback('Позиция готова.');if($('anAuto').checked)run()}
function tap(s){
  if(!game||moving||promotion||terminal(game))return;
  const p=game.get(s);
  if(p?.color===game.turn()){selected=selected===s?'':s;draw();return}
  if(!selected)return;
  const options=game.moves({square:selected,verbose:true}).filter(m=>m.to===s);
  if(!options.length){feedback('Такой ход невозможен. Проверь шах и правила перемещения.',true);return}
  if(options.some(m=>m.promotion)){
    promotion={from:selected,to:s};const d=$('anPromotion');
    if(typeof d.showModal==='function')d.showModal();else d.setAttribute('open','');
    return;
  }
  makeMove(options[0]);
}
async function makeMove(m){
  if(moving||!game)return;
  const before=positionMap(game);let made;
  try{made=game.move({from:m.from,to:m.to,promotion:m.promotion})}catch(e){feedback('Недопустимый ход.',true);return}
  if(!made)return;
  selected='';last=[made.from,made.to];moving=true;cancelSearch();clearEval();draw();updateState();
  feedback('Ход: '+made.san);
  try{await art.playMotion(el,before,[made.from+made.to])}finally{moving=false;drawArrow()}
  if(active&&!document.hidden&&$('anAuto').checked&&!terminal(game))run();
}
function display(info,fen){
  const ev=evaluation(info);$('anScore').textContent=ev.label+(info?' · глубина '+info.depth:'');
  $('anWhite').style.height=ev.white+'%';$('anMeter').setAttribute('aria-valuenow',String(ev.value));$('anMeter').setAttribute('aria-valuetext',ev.label);
  if(info){best=info.pv[0]||null;$('anBest').textContent=best?'Лучший ход: '+pvSan(Chess,fen,[best]):'Лучший ход не найден';$('anPV').textContent='Продолжение: '+(pvSan(Chess,fen,info.pv)||'—');drawArrow()}
}
async function run(){
  if(!game||!active||document.hidden||moving||terminal(game))return;
  cancelSearch();clearEval();const id=revision,fen=game.fen();
  setBusy(true);feedback('Stockfish: загрузка или анализ…');
  try{
    const result=await engine.analyze({fen:initialFen,moves:game.history({verbose:true}).map(moveUci),turn:game.turn(),budget:$('anBudget').value,onInfo:info=>{if(id===revision&&active)display(info,fen)}});
    if(id!==revision||!active)return;
    display(result.info,fen);best=result.best;$('anBest').textContent=best?'Лучший ход: '+(pvSan(Chess,fen,[best])||best):'Нет легального продолжения';drawArrow();
    feedback(result.info?'Анализ завершён.':'Движок не вернул точную оценку. Повтори анализ с большей глубиной.');
  }catch(e){if(id===revision&&e.name!=='AbortError')feedback(e.message,true)}
  finally{if(id===revision)setBusy(false)}
}
async function activate(detail){
  active=true;art=detail;
  if(game){draw();updateState();return}
  if(!loading){
    feedback('Загружаю шахматные правила…');setBusy(false);
    loading=import('../vendor/chess/chess.mjs').then(mod=>{Chess=mod.Chess;game=new Chess();initialFen=game.fen()}).catch(e=>{feedback('Не удалось загрузить chess.js. Обнови страницу после восстановления подключения.',true);throw e}).finally(()=>{loading=null});
  }
  try{await loading;if(active&&game){draw();updateState();feedback('Выбирай любую фигуру стороны, которая ходит.')}}catch{}
}
root.addEventListener('gambit:tab',e=>{
  if(e.detail.tab==='analysis')activate(e.detail);
  else if(active){active=false;cancelSearch(true);clearEval();art?.clearMotion(el);closePromotion()}
});
function closePromotion(){promotion=null;const d=$('anPromotion');if(d.open&&typeof d.close==='function')d.close();else d.removeAttribute('open')}
$('anPromotion').querySelectorAll('button[value]').forEach(button=>button.onclick=()=>{
  const move=promotion&&{...promotion,promotion:button.value};closePromotion();if(move)makeMove(move)
});
$('anPromotionCancel').onclick=closePromotion;$('anPromotion').addEventListener('cancel',()=>{promotion=null});
$('anRun').onclick=run;$('anStop').onclick=()=>{cancelSearch(true);clearEval();feedback('Анализ остановлен.')};
$('anBudget').onchange=()=>{if(busy||$('anAuto').checked)run()};
$('anAuto').onchange=()=>{if($('anAuto').checked)run();else{cancelSearch();clearEval()}};
$('anUndo').onclick=()=>{if(!game||moving)return;game.undo();selected='';last=[];afterChange()};
$('anFlip').onclick=()=>{if(!game||moving)return;flipped=!flipped;draw()};
$('anReset').onclick=()=>{if(Chess&&!moving)load(new Chess())};
$('anLoadFen').onclick=()=>{if(!Chess||moving)return;try{const g=legalFen(Chess,$('anFen').value);flipped=g.turn()==='b';load(g)}catch(e){feedback('Некорректная FEN: '+e.message,true)}};
$('anCopyFen').onclick=async()=>{if(!game)return;$('anFen').value=game.fen();try{await navigator.clipboard.writeText(game.fen());feedback('FEN скопирована.')}catch{ $('anFen').select();feedback('FEN доступна в поле для ручного копирования.')}};
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelSearch(true);clearEval();if(active)feedback('Анализ остановлен при сворачивании страницы.')}});
window.addEventListener('pagehide',()=>engine.dispose());
setBusy(false);
