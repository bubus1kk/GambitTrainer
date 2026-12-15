import {CATEGORIES,TASKS,DEFENSE_CATEGORIES} from './data.mjs?v=960';
import {REAL_CATEGORIES,realIds,realDefense} from './real-categories.mjs?v=980';
const defenseCategories=[...DEFENSE_CATEGORIES,...realDefense],allCategories=[...CATEGORIES,...DEFENSE_CATEGORIES,...REAL_CATEGORIES],defenseIds=new Set(defenseCategories.map(c=>c[0]));
const defenseOnly=c=>c==='defenseMix'||defenseIds.has(c);
const generatedOnly=c=>defenseOnly(c)||c==='realMix'||realIds.has(c);
const isScan=c=>c==='threat'||c==='defenseScan';
const compactPrompt=t=>{
 if(t.realLine)return t.prompt;
 const g=t.goal,c=t.category;
 const p={
  fork:()=> 'Вилка на короля '+g.king+' и '+g.target+'.',
  pin:()=> 'Свяжи '+g.target+' относительно '+g.anchor+'.',
  unpin:()=> 'Сними связку фигуры '+g.piece+' без потерь.',
  discovery:()=> 'Открой атаку на '+g.target+' фигурой '+g.slider+'.',
  discoveryCheck:()=> 'Дай вскрытый шах фигурой '+g.slider+'.',
  defense:()=> 'Спаси фигуру '+g.piece+'.',
  hanging:()=> 'Возьми ценную фигуру (от 3) без ответа.',
  safeCapture:()=> 'Возьми '+g.target+' с выигрышем от '+g.gain+'.',
  exchange:()=> 'Размен на '+g.target+': выиграй от '+g.gain+'.',
  threat:()=> 'Найди свою фигуру под выгодным взятием (от 3).',
  mate:()=> 'Мат в '+g.moves+(g.moves===1?' ход.':' хода.'),
  preventMate:()=> 'Предотврати мат в один ход.',
  backRank:()=> 'Предотврати мат по последней горизонтали.',
  pawn:()=> 'Не допусти превращения '+g.target+'.',
  advantage:()=> 'Разменяй ферзей, сохрани перевес.',
  defenseScan:()=> 'Найди свою фигуру под выгодным взятием (от 3).',
  retreat:()=> 'Уведи '+g.piece+' без потерь.',
  guard:()=> 'Прикрой '+g.piece+' без отхода и взятия '+g.attacker+'.',
  counterCapture:()=> 'Возьми нападающего на '+g.attacker+' без потерь.',
  escapeFork:()=> 'Устрани обе угрозы одним ходом.',
  keepGuard:()=> 'Ход фигурой '+g.defender+': не подставь '+g.piece+'.',
  avoidTrade:()=> 'Избеги плохого размена. Брать необязательно.',
  safeExchange:()=> 'Найди безопасное взятие на '+g.target+'.',
  blindDefense:()=> 'Найди угрозу и сделай безопасный ход.'
 };
 return p[c]?.()||t.prompt;
};
import {positionMap,moveUci} from '../engine/position.mjs';
import {KEY,readProgress,record,needsReview} from './progress.mjs';
import {GENERATED_KEY,readGenerated,generatedEvent,totals} from './generated-progress.mjs?v=960';
import {difficulty,modeFor,setMode,recordOutcome,requestedLevel,chooseCategory as choosePracticeCategory} from './difficulty.mjs?v=920';

const root=document.getElementById('gambit2'),$=id=>document.getElementById(id),board=$('taBoard');
const files='abcdefgh',levels={1:'Лёгкая',2:'Средняя',3:'Сложная'},names={P:'пешка',N:'конь',B:'слон',R:'ладья',Q:'ферзь',K:'король'};
const categoryName=id=>allCategories.find(c=>c[0]===id)?.[1]||id;
let Chess,art,task,game,player='w',active=false,loading=null,selected='',last=[],remaining=1,solution=null,initialSolutions=null,assisted=false,mistake=false,done=false,moving=false,serial=0,worker=null,workerTimer=null,pendingPromotion=null,mark=null,variants=null,preview=null,storage=null,restartOnResume=false,trainingLock=false,requested=null;
try{storage=localStorage}catch{}
let progress=readProgress(storage),generated=readGenerated(storage),continuous=true,autoTimer=null,generating=false,categoryRequest=null;
let attempt=null,warmRequested=null,warmRun=null;
$('taLevel').value=modeFor(generated,'all');
try{const d=storage?.getItem('gambit-density-v96');if(['auto','sparse','medium','dense'].includes(d))$('taDensity').value=d}catch{}
function closeAttempt(outcome){if(!attempt||attempt.settled)return;attempt.settled=true;generated=recordOutcome(generated,attempt.category,attempt.level,outcome,attempt.adaptive);saveGenerated()}
function abandonAttempt(){if(attempt&&!attempt.settled)closeAttempt(attempt.mistake?'error':attempt.assisted?'assisted':'skip');attempt=null}
function difficultyUI(){const a=$('taLevel');a.querySelector('[value=adaptive]').disabled=!continuous;a.querySelector('[value=all]').hidden=continuous;if(continuous&&a.value==='all')a.value=modeFor(generated,$('taCategory').value);if(!continuous&&a.value==='adaptive')a.value='all';$('taDifficultyStatus').textContent=continuous&&a.value==='adaptive'?(task?.generated?'Адаптивно: '+levels[difficulty(generated,task.category).level]+' · '+difficulty(generated,task.category).clean+'/5 чистых · '+difficulty(generated,task.category).errors+'/2 с ошибками':'Уровень подбирается для каждой категории.') : continuous?'Выбран уровень: '+levels[Number(a.value)]:'';}
function saveGenerated(){try{storage.setItem(GENERATED_KEY,JSON.stringify(generated))}catch{storage=null}}
function stopAuto(){clearTimeout(autoTimer);autoTimer=null;$('taHold').classList.add('hidden')}
function modeUI(){difficultyUI();$('taContinuous').checked=continuous;$('uiTacticPicker').classList.toggle('hidden',continuous||trainingLock);$('taReview').disabled=continuous||trainingLock;$('taHold').classList.add('hidden')}
function message(text,type=''){
  $('taState').textContent=text;$('taState').className='feedback'+(type?' '+type:'');
  $('taState').classList.toggle('ta-quiet',!type&&['Твой ход.','Найди свою фигуру под угрозой.',''].includes(text));
}
function showExplanation(text){$('taExplain').textContent=text;$('taExplanation').classList.toggle('hidden',!text)}
function store(kind,pure=false){
  if(!task)return;
  if(task.generated){if(!attempt||attempt.settled)return;if(kind==='wrong')attempt.mistake=true;if(kind==='hint')attempt.assisted=true;const clean=pure&&!attempt.mistake&&!attempt.assisted;generated=generatedEvent(generated,task.category,kind,clean);if(kind==='solved')closeAttempt(attempt.mistake?'error':attempt.assisted?'assisted':'clean');saveGenerated();summary();difficultyUI();if(warmRun)root.dispatchEvent(new CustomEvent('gambit:tactic-event',{detail:{id:task.id,warmId:warmRun,kind,pure:clean,at:Date.now()}}));return}
  progress=record(progress,task.id,kind,pure);
  try{storage.setItem(KEY,JSON.stringify(progress))}catch{storage=null}
  summary();
  root.dispatchEvent(new CustomEvent('gambit:tactic-event',{detail:{id:task.id,kind,pure,at:Date.now(),row:{...progress[task.id]}}}));
}
function summary(){
  const solved=TASKS.filter(t=>progress[t.id]?.solved).length,pure=TASKS.filter(t=>progress[t.id]?.pure).length;
  const extra=totals(generated);$('taTotal').textContent=solved+extra.solved;$('taPure').textContent=pure+extra.pure;
  $('taStorage').textContent=storage?'Прогресс тактики хранится отдельно в этом браузере.':'Локальное хранилище недоступно: прогресс только на время сеанса.';
  if(task?.generated){const p=generated.counts[task.category]||{},r=generated.byLevel?.[task.category]?.[task.level]||{};$('taProgress').textContent='В категории решено: '+(p.solved||0)+' · на этом уровне чистых: '+(r.clean||0)+(defenseOnly($('taCategory').value)?' · всего защита: '+[...defenseIds].reduce((n,c)=>n+(generated.counts[c]?.solved||0),0):'')}else if(task){const p=progress[task.id]||{};$('taProgress').textContent='Попытки: '+(p.attempts||0)+' · ошибки: '+(p.wrong||0)+(p.solved?' · решено':'')+(p.review?' · на повторение':'')}else $('taProgress').textContent='';
}
function filtered(){
  return TASKS.filter(t=>($('taCategory').value==='all'||t.category===$('taCategory').value)&&($('taLevel').value==='all'||String(t.level)===$('taLevel').value)&&(!$('taReview').checked||needsReview(progress,t.id)));
}
function rebuild(prefer){
  stopAuto();
  const list=filtered(),sel=$('taSelect');sel.replaceChildren();
  for(const t of list){const o=document.createElement('option');o.value=t.id;o.textContent=(progress[t.id]?.solved?'✓ ':'')+categoryName(t.category)+' · '+levels[t.level]+' · '+t.id.split('-').at(-1);sel.append(o)}
  if(!list.length){start(null);return}
  start(list.find(t=>t.id===prefer)||list[0]);
}
function stopWorker(){if(worker)worker.terminate();worker=null;clearTimeout(workerTimer);workerTimer=null}
function closePromotion(){pendingPromotion=null;const d=$('taPromotion');if(d.open&&typeof d.close==='function')d.close();else d.removeAttribute('open')}
function stopSession(){stopAuto();generating=false;serial++;stopWorker();art?.clearMotion(board);moving=false;closePromotion()}
function controls(){
  const ready=!!task&&!!solution&&!moving&&!done&&!preview;
  $('taHint').disabled=!ready;$('taShow').disabled=!ready;$('taReset').disabled=!task;
  $('taNext').disabled=trainingLock||generating||(!continuous&&!filtered().length);$('taSelect').disabled=trainingLock||!filtered().length;$('taContinuous').disabled=trainingLock||generatedOnly($('taCategory').value);$('taDensity').disabled=trainingLock||!continuous;
  for(const id of ['taCategory','taLevel'])$(id).disabled=trainingLock;$('taReview').disabled=trainingLock||continuous;
  $('taBoard').dataset.state=generating?'generating':!task?'empty':preview?'preview':moving?'moving':done?'solved':solution?'ready':'loading';
}
function resetVariants(){
  variants=null;preview=null;$('taAlternatives').classList.add('hidden');$('taVariant').replaceChildren();$('taLine').textContent='';
  $('taBack').disabled=true;$('taForward').disabled=true;$('taReturn').disabled=true;
}
function start(t,prepared=null){
  if(!t?.generated)abandonAttempt();
  stopSession();showExplanation('');$('taMoreExplain').textContent='';$('taSource').classList.add('hidden');$('taSource').removeAttribute('href');restartOnResume=false;task=t;game=t?new Chess(t.fen):null;player=game?.turn()||'w';selected='';last=[];remaining=t?.goal.moves||1;solution=null;initialSolutions=null;assisted=!!(t?.generated&&attempt?.assisted);mistake=!!(t?.generated&&attempt?.mistake);done=false;mark=null;resetVariants();
  if(!t){$('taName').textContent='Нет задач';$('taPrompt').textContent='По этому фильтру задач не осталось.';$('taContext').textContent='';showExplanation('Измени фильтры.');$('taTurn').textContent='';$('taCounter').textContent='';$('taHistory').textContent='';board.replaceChildren();message('');summary();controls();return}
  $('taSelect').value=t.id;$('taName').textContent=categoryName(t.category)+' · '+levels[t.level]+(t.realLine?' · '+t.rating:'');$('taPrompt').textContent=t.generated?compactPrompt(t):t.prompt;
  $('taContext').textContent=isScan(t.category)?'Нажми на фигуру, не делая ход.':'';
  showExplanation('');message('Проверяю легальные варианты…');draw();summary();if(prepared){solution=prepared;initialSolutions={fen:t.fen,valid:prepared.valid,threat:isScan(t.category)};message(isScan(t.category)?'Найди свою фигуру под угрозой.':'Твой ход.');controls()}else compute();
}
function nextGenerated(){
  if(!active||!Chess||trainingLock)return;
  abandonAttempt();stopSession();continuous=true;modeUI();generating=true;task=null;game=null;solution=null;done=false;resetVariants();
  board.replaceChildren();$('taPrompt').textContent='Подбираю новую позицию…';$('taName').textContent='Непрерывная практика';$('taCounter').textContent='';showExplanation('');message('Генерация…');controls();
  $('taContext').textContent='';$('taTurn').textContent='';$('taHistory').textContent='';$('taMoreExplain').textContent='';$('taSource').classList.add('hidden');
  const category=($('taCategory').value==='defenseMix'?choosePracticeCategory(defenseCategories,'all'):$('taCategory').value==='realMix'?choosePracticeCategory(REAL_CATEGORIES,'all'):choosePracticeCategory(allCategories,$('taCategory').value)),mode=$('taLevel').value,level=requestedLevel(generated,category,mode);
  $('taDifficultyStatus').textContent=categoryName(category)+' · '+levels[level];
  const id=serial,failed=msg=>{if(id!==serial)return;stopWorker();generating=false;message(msg,'bad');showExplanation('Нажми «Следующая задача» для повторной попытки.');controls()};
  try{
    const w=new Worker(new URL('./worker.mjs?v=980',import.meta.url),{type:'module'});worker=w;
    w.onerror=e=>{e.preventDefault?.();failed('Не удалось запустить генератор.')};
    w.onmessage=e=>{
      if(id!==serial||worker!==w||e.data.id!==id)return;
      if(e.data.error||!e.data.task||!e.data.result?.valid?.length){failed(e.data.error||'Нет проверенной позиции.');return}
      generated={...generated,recent:[...generated.recent,e.data.task.fen].slice(-96)};saveGenerated();
      attempt={category:e.data.task.category,level:e.data.task.level,adaptive:mode==='adaptive',mistake:false,assisted:false,settled:false};
      start(e.data.task,e.data.result);difficultyUI();
    };
    workerTimer=setTimeout(()=>failed('Подбор занял слишком много времени. Измени уровень или повтори.'),30000);
    w.postMessage({id,generate:{category,level:String(level),attempts:level===3&&category!=='mate'?100:50,recent:generated.recent,density:$('taDensity').value}});
  }catch(e){failed(e.message)}
}
function chooseCategory(){if(!categoryRequest||!Chess||!active)return false;const c=categoryRequest;categoryRequest=null;continuous=true;$('taCategory').value=c;$('taLevel').value=modeFor(generated,c);$('taReview').checked=false;modeUI();nextGenerated();return true}
function compute(){
  stopWorker();solution=null;controls();
  if(!active||document.hidden)return;
  const id=serial,fen=game.fen();
  const failed=msg=>{if(id!==serial)return;stopWorker();message(msg,'bad');showExplanation('Нажми «Заново» для повторной проверки.');controls()};
  try{
    const w=new Worker(new URL('./worker.mjs?v=980',import.meta.url),{type:'module'});worker=w;
    w.onerror=e=>{e.preventDefault?.();failed('Не удалось запустить проверку задачи.')};
    w.onmessageerror=()=>failed('Ошибка сообщения от проверяющего модуля.');
    w.onmessage=e=>{
      if(id!==serial||worker!==w||e.data.id!==id)return;
      stopWorker();
      if(e.data.error){failed('Ошибка проверки: '+e.data.error);return}
      if(!e.data.result?.valid?.length){failed('Не найдено корректных решений для этой позиции.');return}
      solution=e.data.result;
      if(!initialSolutions)initialSolutions={fen:task.fen,valid:solution.valid,threat:isScan(task.category)};
      if(!done)message(isScan(task.category)?'Найди свою фигуру под угрозой.':'Твой ход.','');
      controls();
    };
    workerTimer=setTimeout(()=>failed('Проверка заняла слишком много времени.'),30000);
    w.postMessage({id,task,fen,remaining});
  }catch(e){failed('Ошибка запуска проверки: '+e.message)}
}
function drawArrow(m){
  if(!m||m.length<4)return;
  const from=m.slice(0,2),to=m.slice(2,4);
  const coords=s=>{const x=files.indexOf(s[0]),y=8-Number(s[1]);return player==='b'?[7-x,7-y]:[x,y]};
  const [x,y]=coords(from),[u,v]=coords(to),dx=u-x,dy=v-y,len=Math.hypot(dx,dy);if(!len)return;
  const ex=u+.5,ey=v+.5,ux=dx/len,uy=dy/len;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 8 8');svg.setAttribute('aria-hidden','true');svg.classList.add('ta-arrow');
  const line=document.createElementNS(svg.namespaceURI,'line');
  for(const [k,val] of Object.entries({x1:x+.5,y1:y+.5,x2:ex-ux*.34,y2:ey-uy*.34,stroke:'#e6ab35','stroke-width':.13,'stroke-linecap':'round'}))line.setAttribute(k,val);
  const head=document.createElementNS(svg.namespaceURI,'polygon');head.setAttribute('points',[[ex,ey],[ex-ux*.43-uy*.18,ey-uy*.43+ux*.18],[ex-ux*.43+uy*.18,ey-uy*.43-ux*.18]].map(p=>p.join(',')).join(' '));head.setAttribute('fill','#e6ab35');svg.append(line,head);board.append(svg);
}
function draw(){
  if(!game)return;
  art.clearMotion(board);board.replaceChildren();
  const shown=preview?.game||game, map=positionMap(shown),legal=selected&&!preview?new Set(game.moves({square:selected,verbose:true}).map(m=>m.to)):new Set(),black=player==='b';
  const displayMark=preview?preview.line[preview.index]:mark;
  const highlight=displayMark?[displayMark.slice(0,2),displayMark.length>=4?displayMark.slice(2,4):'']:[];
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){
    const f=black?7-x:x,r=black?y+1:8-y,s=files[f]+r,p=map[s],button=document.createElement('button');
    button.type='button';button.className='sq '+((f+r)%2?'dark':'light');button.dataset.pos=s;
    button.setAttribute('aria-label',s+(p?' '+(p[0]==='w'?'белые ':'чёрные ')+names[p[1]]:''));
    if(!preview&&last.includes(s))button.classList.add('last');
    if(!preview&&selected===s)button.classList.add('sel');
    if(legal.has(s))button.classList.add('an-legal');
    if(highlight.includes(s))button.classList.add('ta-mark');
    if(p){button.innerHTML=art.piece(p);if(p[1]==='K'&&p[0]===shown.turn()&&shown.isCheck())button.classList.add('an-check-king')}
    if(x===0){const c=document.createElement('span');c.className='coord';c.textContent=r;button.append(c)}
    if(y===7){const c=document.createElement('span');c.className='coord file';c.textContent=files[f];button.append(c)}
    button.onclick=()=>tap(s);board.append(button);
  }
  if(displayMark&&!moving)drawArrow(displayMark);
  $('taTurn').textContent=(preview?'Вариант · ':'')+(player==='w'?'Белые':'Чёрные');
  const list=filtered();$('taCounter').textContent=(task.category==='mate'||task.realLine)&&!done?'Ходов: '+remaining:task.generated?task.fen.split(' ')[0].replace(/[^prnbqk]/gi,'').length+' фигур':'Повторение';
  $('taHistory').textContent=shown.history().length?(preview?'Вариант: ':'Ходы: ')+shown.history().join(' '):'';
  controls();
}
function tap(s){
  if(!active||!solution||done||moving||preview||pendingPromotion)return;
  if(isScan(task.category)){if(game.get(s)?.color===player)submit(s);else message('Выбери свою фигуру.','bad');return}
  if(game.get(s)?.color===game.turn()){selected=selected===s?'':s;mark=null;draw();return}
  if(!selected)return;
  const moves=game.moves({square:selected,verbose:true}).filter(m=>m.to===s);
  if(!moves.length){message('Нелегальный ход. Проверь правила и шах.','bad');mistake=true;store('wrong');return}
  if(moves.some(m=>m.promotion)){
    pendingPromotion={from:selected,to:s};const d=$('taPromotion');if(typeof d.showModal==='function')d.showModal();else d.setAttribute('open','');return;
  }
  submit(moveUci(moves[0]));
}
function preferred(){return solution?.valid.find(r=>r.key===task.example)||solution?.valid[0]}
function showVariants(source,items=source.valid){
  if(!items?.length)return;
  variants={...source,items};preview=null;$('taVariantLabel').textContent=items.some(v=>v.label==='Разбор ошибки')?'Разбор ошибочного хода':'Допустимые решения';
  const sel=$('taVariant');sel.replaceChildren();
  items.forEach((v,i)=>{const o=document.createElement('option');o.value=i;o.textContent=(v.label?v.label+' · ':'')+v.key;sel.append(o)});
  $('taAlternatives').classList.remove('hidden');$('taPreview').disabled=false;$('taBack').disabled=true;$('taForward').disabled=true;$('taReturn').disabled=true;selectVariant();
}
function replayFen(source){
  if(!source.threat)return source.fen;
  const f=source.fen.split(' ');f[1]=f[1]==='w'?'b':'w';f[3]='-';return f.join(' ');
}
function playLine(fen,line){
  const g=new Chess(fen),san=[];
  for(const u of line){try{san.push(g.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]}).san)}catch{break}}
  return san.join(' ');
}
function selectVariant(){
  if(!variants)return;
  const v=variants.items[+$('taVariant').value];if(!v)return;
  const fen=replayFen(variants);
  $('taLine').textContent=(variants.threat?'Если бы соперник ходил сейчас: ':'Вариант: ')+(playLine(fen,v.line)||v.key);
  if(preview)beginPreview();else if(game.fen()===variants.fen){mark=variants.threat?(v.line[0]||v.key):v.key;draw()}
}
function beginPreview(){
  stopAuto();
  if(!variants||moving)return;
  const v=variants.items[+$('taVariant').value];if(!v)return;
  preview={game:new Chess(replayFen(variants)),line:v.line,index:0};selected='';$('taReturn').disabled=false;previewControls();draw();
}
function previewControls(){$('taBack').disabled=!preview||preview.index===0;$('taForward').disabled=!preview||preview.index>=preview.line.length;$('taReturn').disabled=!preview}
async function previewStep(dir){
  if(!preview||moving)return;const p=preview,id=serial,before=positionMap(p.game);
  if(dir<0){if(!p.index)return;p.game.undo();p.index--;draw();previewControls();return}
  if(p.index>=p.line.length)return;
  const u=p.line[p.index];try{p.game.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]})}catch{message('Не удалось воспроизвести вариант.','bad');return}
  p.index++;moving=true;draw();
  try{await art.playMotion(board,before,[u.slice(0,4)])}finally{if(id===serial){moving=false;draw();previewControls()}}
}
function finish(result){
  done=true;store('solved',!assisted&&!mistake);message(assisted||mistake?'Решено. Повтори без подсказок и ошибок.':'Решено без ошибок и подсказок!','good');
  showExplanation(result.reason);$('taMoreExplain').textContent=task.explanation;
  if(task.realLine&&/^[a-zA-Z0-9]+$/.test(task.puzzleId)){const a=$('taSource');a.href='https://lichess.org/training/'+task.puzzleId;a.classList.remove('hidden')}
  showVariants(initialSolutions);
  if(isScan(task.category))mark=result.line[0]||result.key;
  draw();controls();
  if(task.generated&&continuous&&!trainingLock&&!defenseIds.has(task.category)&&!realIds.has(task.category)){$('taHold').classList.remove('hidden');autoTimer=setTimeout(()=>{if(active&&done&&!preview&&continuous)nextGenerated()},2400)}
}
async function animateMove(u,id){
  const before=positionMap(game);game.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});last=[u.slice(0,2),u.slice(2,4)];selected='';draw();
  await art.playMotion(board,before,[u.slice(0,4)]);
  return serial===id&&active;
}
async function submit(key){
  const result=solution?.answers[key];if(!result||!task||moving||done||preview)return;
  selected='';mark=null;
  if(!result.ok){
    mistake=true;store('wrong');message(result.reason,'bad');showExplanation('');
    if(result.line?.length)showVariants({fen:game.fen(),threat:isScan(task.category),valid:[]},[{key,line:result.line,label:'Разбор ошибки'}]);
    draw();return;
  }
  if(isScan(task.category)){finish({...result,key});return}
  const id=serial;moving=true;controls();
  try{
    if(!await animateMove(key,id))return;
    if((task.realLine?remaining>1:task.category==='mate')&&!game.isCheckmate()){
      if(!result.line[1])throw Error('Не найден защитный ответ.');
      if(!await animateMove(result.line[1],id))return;
      remaining--;if(remaining<1)throw Error('Лимит ходов исчерпан.');
      message(task.realLine?'Продолжи комбинацию.':'Соперник ответил. Продолжи матовую комбинацию.','good');
      showExplanation('');
      resetVariants();solution=null;compute();
    }else finish(result);
  }catch(e){if(serial===id){message('Ошибка воспроизведения: '+e.message,'bad');solution=null}}
  finally{if(serial===id){moving=false;draw();controls()}}
}
function openWarmRequested(){
 if(!warmRequested||!Chess||!active)return false;
 const req=warmRequested;warmRequested=null;categoryRequest=null;requested=null;
 // Reload the exact generated position on resume. A pause is not a skip.
 if(warmRun!==req.id)abandonAttempt();else attempt=null;
 stopSession();warmRun=req.id;trainingLock=true;continuous=true;modeUI();
 $('taCategory').value=req.category;$('taLevel').value=String(req.level);
 const initAttempt=t=>{attempt={category:t.category,level:t.level,adaptive:true,mistake:!!req.mistake,assisted:!!req.assisted,settled:false}};
 if(req.task){initAttempt(req.task);start(req.task);return true}
 generating=true;task=null;game=null;solution=null;done=false;resetVariants();
 board.replaceChildren();$('taPrompt').textContent='Подбираю новую позицию…';$('taName').textContent='Разминка';$('taCounter').textContent='';$('taTurn').textContent='';$('taContext').textContent='';$('taHistory').textContent='';showExplanation('');message('Генерация…');controls();
 const id=serial,failed=msg=>{if(id!==serial)return;stopWorker();generating=false;message(msg,'bad');controls();root.dispatchEvent(new CustomEvent('gambit:warm-failed',{detail:{id:req.id}}))};
 try{
  const w=new Worker(new URL('./worker.mjs?v=980',import.meta.url),{type:'module'});worker=w;
  w.onerror=e=>{e.preventDefault?.();failed('Не удалось запустить генератор.')};
  w.onmessage=e=>{
   if(id!==serial||worker!==w||e.data.id!==id)return;
   if(e.data.error||!e.data.task||!e.data.result?.valid?.length){failed(e.data.error||'Нет проверенной позиции.');return}
   const t=e.data.task;generated={...generated,recent:[...generated.recent,t.fen].slice(-96)};saveGenerated();initAttempt(t);
   root.dispatchEvent(new CustomEvent('gambit:warm-ready',{detail:{id:req.id,task:t}}));start(t,e.data.result);
  };
  workerTimer=setTimeout(()=>failed('Подбор занял слишком много времени. Пропусти задачу.'),30000);
  w.postMessage({id,warm:{category:req.category,level:req.level,density:req.density,recent:generated.recent,history:req.history||[]}});
 }catch(e){failed(e.message)}
 return true;
}
function openRequested(){
  if(!requested||!Chess||!active)return false;
  abandonAttempt();
  categoryRequest=null;
  const id=requested;requested=null;continuous=false;modeUI();
  $('taCategory').value='all';$('taLevel').value='all';$('taReview').checked=false;rebuild(id);return true;
}
async function activate(detail){
  active=true;art=detail;
  if(Chess){if(openWarmRequested()||openRequested()||chooseCategory()||generating)return;if(task){if(restartOnResume){start(task);return}draw();if(!solution&&!done)compute()}else if(continuous)nextGenerated();else rebuild('defense-1');return}
  if(!loading){message('Загружаю шахматные правила…');loading=import('../vendor/chess/chess.mjs').then(m=>{Chess=m.Chess}).finally(()=>{loading=null})}
  try{await loading;if(active&&!openWarmRequested()&&!openRequested()&&!chooseCategory()&&!task&&!generating){if(continuous)nextGenerated();else rebuild('defense-1')}}catch{if(active)message('Не удалось загрузить шахматные правила.','bad')}
}
for(const [id,title] of [['defenseMix','Защита и внимание · все упражнения'],['realMix','Задачи из реальных партий · все темы'],...allCategories]){const o=document.createElement('option');o.value=id;o.textContent=title;$('taCategory').append(o)}
$('taCategory').onchange=()=>{if(generatedOnly($('taCategory').value)){continuous=true;modeUI()}if(continuous)$('taLevel').value=modeFor(generated,$('taCategory').value);if(Chess){if(continuous)nextGenerated();else rebuild(task?.id)}};
$('taDensity').onchange=()=>{try{storage?.setItem('gambit-density-v96',$('taDensity').value)}catch{}if(Chess&&continuous)nextGenerated()};
$('taLevel').onchange=()=>{if(continuous){generated=setMode(generated,$('taCategory').value,$('taLevel').value);saveGenerated()}if(Chess){if(continuous)nextGenerated();else rebuild(task?.id)}};
$('taReview').onchange=()=>{if(Chess&&!continuous)rebuild(task?.id)};
$('taContinuous').onchange=()=>{continuous=$('taContinuous').checked;if(continuous)$('taLevel').value=modeFor(generated,$('taCategory').value);else $('taLevel').value='all';modeUI();if(Chess){if(continuous)nextGenerated();else rebuild()}};
$('taHold').onclick=stopAuto;
$('taSelect').onchange=()=>start(TASKS.find(t=>t.id===$('taSelect').value));
$('taReset').onclick=()=>start(task);
$('taNext').onclick=()=>{if(continuous){nextGenerated();return}const list=filtered();if(!list.length){rebuild();return}const i=list.findIndex(t=>t.id===task?.id);rebuild(list[(i+1)%list.length].id)};
$('taHint').onclick=()=>{if(!solution||done)return;assisted=true;store('hint');const hint=task.category==='mate'&&remaining<task.goal.moves?'После ответа соперника проверь все шахи и поля отхода короля.':task.hint;message(hint);showExplanation('')};
$('taShow').onclick=()=>{if(!solution||done)return;assisted=true;store('hint');const v=preferred();mark=isScan(task.category)?v.line[0]||v.key:v.key;message('Подсказка: '+v.key);showExplanation(task.explanation);showVariants({fen:game.fen(),valid:[v,...solution.valid.filter(x=>x.key!==v.key)],threat:isScan(task.category)});draw()};
$('taVariant').onchange=()=>{stopAuto();selectVariant()};$('taPreview').onclick=beginPreview;$('taBack').onclick=()=>previewStep(-1);$('taForward').onclick=()=>previewStep(1);$('taReturn').onclick=()=>{if(moving)return;preview=null;previewControls();draw()};
$('taPromotion').querySelectorAll('button[value]').forEach(b=>b.onclick=()=>{const p=pendingPromotion;closePromotion();if(p)submit(p.from+p.to+b.value)});
$('taPromoCancel').onclick=closePromotion;$('taPromotion').addEventListener('cancel',()=>{pendingPromotion=null});
root.addEventListener('gambit:practice-category',e=>{categoryRequest=e.detail.category;chooseCategory()});
root.addEventListener('gambit:training-request',e=>{if(e.detail.warm){warmRequested=e.detail.warm;trainingLock=true;openWarmRequested();controls();return}if(!TASKS.some(t=>t.id===e.detail.id))return;requested=e.detail.id;trainingLock=!!e.detail.lock;openRequested();controls()});
root.addEventListener('gambit:training-lock',e=>{trainingLock=!!e.detail.lock;if(!trainingLock){requested=null;if(warmRun||warmRequested){stopSession();warmRun=null;warmRequested=null;attempt=null;task=null;game=null;solution=null;done=false;resetVariants();board.replaceChildren();continuous=true}}modeUI();controls()});
root.addEventListener('gambit:tab',e=>{if(e.detail.tab==='tactics')activate(e.detail);else if(active){const interrupted=!!task&&!done&&((moving&&!preview)||game?.turn()!==player);active=false;stopSession();preview=null;previewControls();if(interrupted){restartOnResume=true;solution=null}}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active){stopAuto();stopWorker();if(!solution&&!done){message('Проверка приостановлена.');controls()}}else if(active&&!task&&continuous)nextGenerated();else if(active&&task&&!solution&&!done)compute()});
window.addEventListener('pagehide',stopWorker);
summary();controls();

modeUI();
