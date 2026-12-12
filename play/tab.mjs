import {Chess} from '../vendor/chess/chess.mjs';
import {UciEngine} from '../engine/uci.mjs';
import {positionMap,moveUci,pvSan} from '../engine/position.mjs';
import {drawBoard,arrow} from '../review/board.mjs?v=910';
import {assess} from './coach.mjs?v=910';
import {recentGames,normalizeUser} from '../review/chesscom.mjs';
import {LEVELS,TIMES,other,win,play,startingPosition,createClock,startClock,remaining,pauseClock,completeClock,resultOf,flagResult,chooseMove,completedPgn,outcome,acceleration,lossStreak,archiveOutcomes,archiveTimes} from './model.mjs';
import {KEY,read} from './storage.mjs';
import {ACTIVE_KEY,snapshot,readActive} from './snapshot.mjs';

const root=document.getElementById('gambit2'),$=id=>document.getElementById(id),board=$('plBoard'),engine=new UciEngine();
const text=(id,v)=>{$(id).textContent=v},node=(tag,t,cls='')=>{const el=document.createElement(tag);el.textContent=t;if(cls)el.className=cls;return el};
const names={win:'Победа',loss:'Поражение',draw:'Ничья'};
let active=false,art,openings=[],match=null,epoch=0,busy=false,moving=false,selected='',hint=null,promotion=null,sync=null,storage=null;
try{storage=localStorage}catch{}
let data={...read(storage),source:'archive'};
let pendingCoach=null;
if(data.archiveUser)$('plUser').value=data.archiveUser;
match=readActive(storage);
const now=()=>performance.now();let lastSaved=0;
function saveActive(){
  if(!storage)return;
  try{const t=now(),s=snapshot(match,t);if(s)storage.setItem(ACTIVE_KEY,JSON.stringify(s));else storage.removeItem(ACTIVE_KEY);lastSaved=t}catch{storage=null;renderLog()}
}
function persist(){try{storage.setItem(KEY,JSON.stringify(data))}catch{storage=null}renderLog()}
function say(t){text('plFeedback',t)}
function setupMessage(t){text('plSetupStatus',t)}
function closePromo(){promotion=null;const d=$('plPromo');if(d.open&&d.close)d.close();else d.removeAttribute('open')}
function stopAsync(){pendingCoach=null;epoch++;engine.dispose();busy=false;moving=false;art?.clearMotion(board);closePromo()}
function live(){return !!match&&!match.end}
function humanTurn(){return live()&&match.game.turn()===match.player}
function format(ms){if(ms===null)return '∞';const s=Math.ceil(ms/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
function clocks(){
  if(!match)return;
  text('plMeClock',format(remaining(match.clock,match.player,now())));
  text('plOppClock',format(remaining(match.clock,other(match.player),now())));
  $('plMeClock').parentElement.classList.toggle('on',live()&&!match.paused&&humanTurn());
  $('plOppClock').parentElement.classList.toggle('on',live()&&!match.paused&&!humanTurn());
}
function controls(){
  const m=match,playing=live();
  $('plStart').disabled=playing;
  $('plPause').disabled=!playing;$('plPause').textContent=m?.paused?'Продолжить':'Пауза';
  $('plHint').disabled=!playing||m.paused||!humanTurn()||busy||moving||m.mode!=='teach'||!!promotion||!!pendingCoach;
  $('plHint').classList.toggle('hidden',m?.mode==='solo');
  $('plResign').disabled=!playing;$('plDraw').disabled=!playing;
  $('plPost').classList.toggle('hidden',!m?.pgn);
  $('plWarning').classList.toggle('hidden',!pendingCoach?.warning);
  $('plBoard').dataset.state=pendingCoach?.warning?'warning':!m?'empty':m.end?'ended':m.paused?'paused':moving?'moving':busy?'thinking':humanTurn()?'human':'opponent';
}
function render(){
  if(!match||!art)return;
  const m=match;
  drawBoard(board,m.game,art,{black:m.player==='b',selected,last:m.last,best:m.mode==='teach'?hint:null,onTap:tap});
  if(pendingCoach?.warning){const w=pendingCoach.warning;arrow(board,w.u,m.player==='b','coach-bad');if(w.best)arrow(board,w.best,m.player==='b','coach-good');if(w.risk)board.querySelector('[data-pos="'+w.risk.square+'"]')?.classList.add('coach-danger-square');text('plWarnTitle',w.symbol+' '+w.severity);text('plWarnReason',w.reason)}
  text('plMoves',m.game.history().join(' ')||'Ходов после стартовой позиции нет.');
  text('plMeLabel','Ты · '+(m.player==='w'?'белые':'чёрные'));
  text('plOppLabel','Stockfish · '+(m.player==='w'?'чёрные':'белые'));
  text('plState',m.end?'Партия завершена':m.paused?'Пауза':m.game.isCheck()?'Шах':humanTurn()?'Твой ход':'Ход компьютера');
  text('plResult',m.end?(m.end.result?m.end.result+' · '+m.end.reason:m.end.reason):m.title);
  const a=acceleration(m.times);
  text('plCoach',a.fast?'Последние ходы заметно быстрее: медиана '+(a.recent/1000).toFixed(1)+' с против '+(a.baseline/1000).toFixed(1)+' с. Проверь угрозы, прежде чем ходить.':m.mode==='teach'?'Перед ходом проверь шахи, взятия и угрозы. Подсказка по запросу.':'Самостоятельный режим: подсказки недоступны.');
  clocks();controls();
}
function finish(result,reason){
  if(!live())return;
  const m=match;m.clock=pauseClock(m.clock,now());m.end={result,reason};m.paused=false;hint=null;selected='';stopAsync();
  if(result&&m.game.history().length){
    try{m.pgn=completedPgn(m.game,m.player,result,reason);data={...data,games:[{at:Date.now(),outcome:outcome(result,m.player),result,reason,level:m.level,mode:m.mode,title:m.title,pgn:m.pgn,times:m.times.slice(-600)},...data.games].slice(0,30)};persist()}
    catch(e){say('Не удалось сохранить PGN: '+e.message)}
  }
  saveActive();render();say(result?'Партия завершена. '+reason:reason);
}
function checkFlag(){
  if(!live()||match.paused)return false;
  const c=match.clock;
  if(c.side&&remaining(c,c.side,now())===0){const r=flagResult(match.game,c.side);finish(r.result,r.reason);return true}
  return false;
}
function pause(message='Партия на паузе.'){
  if(!live()||match.paused)return;
  if(checkFlag())return;
  match.clock=pauseClock(match.clock,now());match.paused=true;stopAsync();hint=null;selected='';saveActive();render();say(message);
}
function advance(){
  if(!active||document.hidden||!live()||match.paused||moving||busy)return;
  const r=resultOf(match.game);if(r){finish(r.result,r.reason);return}
  match.clock=startClock(match.clock,match.game.turn(),now());
  if(checkFlag())return;
  saveActive();render();
  if(humanTurn())say('Твой ход.');else computer();
}
function resume(){
  if(!active||document.hidden||!live()||!match.paused)return;
  match.paused=false;render();advance();
}
function setupOpenings(detail){
  if(openings.length||!detail.openings?.length)return;
  openings=detail.openings;
  for(let i=0;i<openings.length;i++){const o=node('option',openings[i].name);o.value='g'+i;$('plOpening').append(o)}
}
function start(forceCalm=false){
  if(live()){setupMessage('Сначала заверши текущую партию.');return}
  if(!active||document.hidden)return;
  try{
    const key=$('plOpening').value,o=key.startsWith('g')?openings[Number(key.slice(1))]:null;
    const g=startingPosition(key==='fen'?{fen:$('plFen').value}:o?{opening:o}:{});
    const term=resultOf(g);if(term)throw Error('Эта позиция уже завершена: '+term.reason);
    const color=$('plColor').value,player=color==='random'?(Math.random()<.5?'w':'b'):color;
    const level=$('plLevel').value,control=$('plTime').value,mode=$('plMode').value;
    if(!LEVELS[level]||!TIMES[control]||!['w','b'].includes(player)||!['teach','solo'].includes(mode))throw Error('Некорректные настройки.');
    stopAsync();hint=null;selected='';
    match={game:g,initialFen:g.fen(),player,level,control,mode,clock:createClock(control),times:[],title:o?.name||(key==='fen'?'Своя позиция':'Обычная партия'),last:null,paused:false,end:null,pgn:null};
    $('plGame').classList.remove('hidden');$('plSetup').open=false;setupMessage('');render();advance();
  }catch(e){setupMessage(e.message);$('plSetup').open=true}
}
function tap(s){
  if(!active||!live()||match.paused||!humanTurn()||busy||moving||promotion||pendingCoach||checkFlag())return;
  const g=match.game;
  if(g.get(s)?.color===g.turn()){selected=selected===s?'':s;hint=null;render();return}
  if(!selected)return;
  const options=g.moves({square:selected,verbose:true}).filter(m=>m.to===s);
  if(!options.length){say('Нелегальный ход. Проверь шах и правила перемещения.');return}
  if(options.some(m=>m.promotion)){
    promotion={from:selected,to:s};const d=$('plPromo');if(d.showModal)d.showModal();else d.setAttribute('open','');controls();return;
  }
  propose(moveUci(options[0]));
}
async function propose(u){
  if(!active||!live()||match.paused||busy||moving||pendingCoach||checkFlag())return;
  const m=match;
  if(m.mode!=='teach'||!humanTurn()){makeMove(u);return}
  const beforeFen=m.game.fen(),next=new Chess(beforeFen);
  try{play(next,u)}catch{return}
  if(next.isGameOver()){makeMove(u);return}
  const id=epoch;
  // Neither engine search nor the warning dialog consumes player time in teaching mode.
  m.clock=pauseClock(m.clock,now());busy=true;controls();say('Проверяю ход…');
  let before=null,after=null,failed=false;
  try{
    before=await engine.analyze(engineArgs(m,20,'quick'));
    if(epoch!==id||m!==match||!active||m.paused)return;
    after=await engine.analyze({fen:m.initialFen,moves:[...m.game.history({verbose:true}).map(moveUci),u],turn:next.turn(),skill:20,budget:'quick'});
  }catch(e){if(epoch!==id||m!==match)return;failed=true}
  if(epoch!==id||m!==match||!active||m.paused)return;
  busy=false;
  let warning=null;try{warning=assess({fen:beforeFen,u,before,after,color:m.player})}catch{}
  if(warning){hint=null;selected='';pendingCoach={u,warning};render();say('Проверь последствия выбранного хода.');return}
  if(failed)say('Оценка недоступна; ход будет выполнен без проверки движком.');
  makeMove(u);
}
function rejectCoach(){
 if(!pendingCoach||!live())return;pendingCoach=null;selected='';hint=null;
 match.clock=startClock(match.clock,match.game.turn(),now());render();say('Выбери другой ход.');
}
function acceptCoach(){
 if(!pendingCoach||!live())return;const u=pendingCoach.u;pendingCoach=null;render();makeMove(u);
}
async function makeMove(u){
  if(!active||!live()||match.paused||moving||checkFlag())return;
  const m=match,g=m.game,before=positionMap(g),id=epoch,side=g.turn();
  const clock=completeClock(m.clock,now());
  if(clock.flag){const r=flagResult(g,side);finish(r.result,r.reason);return}
  let made;try{made=play(g,u)}catch(e){say('Ход не удалось выполнить: '+e.message);return}
  m.clock=clock.clock;if(side===m.player)m.times.push(clock.spent);
  m.last=u;hint=null;selected='';
  const terminal=resultOf(g);if(terminal){finish(terminal.result,terminal.reason);await art.playMotion(board,before,[u.slice(0,4)]);return}
  saveActive();moving=true;render();say('Ход: '+made.san);
  try{await art.playMotion(board,before,[u.slice(0,4)])}finally{if(epoch===id){moving=false;render();advance()}}
}
function engineArgs(m,skill,budget){return {fen:m.initialFen,moves:m.game.history({verbose:true}).map(moveUci),turn:m.game.turn(),skill,budget}}
async function computer(){
  if(!live()||match.paused||humanTurn()||busy||moving)return;
  const m=match,id=epoch,level=LEVELS[m.level];busy=true;controls();say('Stockfish думает…');
  try{
    const r=await engine.analyze(engineArgs(m,level.skill,level.budget));
    if(epoch!==id||m!==match||!active||m.paused)return;
    busy=false;if(checkFlag())return;
    const u=chooseMove(m.game,r.best,m.level);await makeMove(u);
  }catch(e){if(epoch===id&&m===match&&e.name!=='AbortError'){pause('Движок недоступен: '+e.message+' Нажми «Продолжить», чтобы повторить.');}}
}
async function requestHint(){
  if(!live()||match.mode!=='teach'||match.paused||!humanTurn()||busy||moving||promotion||pendingCoach)return;
  const m=match,id=epoch;busy=true;controls();say('Ищу рекомендацию…');
  try{
    const r=await engine.analyze(engineArgs(m,20,'normal'));
    if(epoch!==id||m!==match||!active||m.paused)return;
    if(checkFlag())return;
    hint=chooseMove(m.game,r.best,'strong');render();say('Рекомендуемый ход: '+pvSan(Chess,m.game.fen(),[hint]));
  }catch(e){if(epoch===id&&e.name!=='AbortError')say('Подсказка недоступна: '+e.message)}
  finally{if(epoch===id){busy=false;controls()}}
}
function openReview(pgn){
  if(!pgn)return;
  root.querySelector('[data-tab="review"]').click();
  root.dispatchEvent(new CustomEvent('gambit:review-pgn',{detail:{pgn,user:'GambitPlayer'}}));
}
function selectedRows(){return data.archiveUser===$('plUser').value.trim().toLowerCase()?data.archive:[]}
function renderLog(){
  $('plSync').disabled=!!sync;$('plSyncStop').disabled=!sync;
  const rows=selectedRows(),losses=lossStreak(rows);
  text('plTiltAdvice',losses>=2?'Поражений подряд: '+losses+'. Рекомендую перерыв 5–10 минут и короткую разминку, прежде чем продолжать Rapid.':rows.length?'Поражений подряд: '+losses+'. Перед следующей партией оцени концентрацию.':'Нет результатов. Загрузи завершённые партии Chess.com.');
  const times=data.archiveUser===$('plUser').value.trim().toLowerCase()?data.archiveTimes:[];
  const a=acceleration(Array.isArray(times)?times:[]);
  text('plSpeed',a.count<6?'Темп: недостаточно данных (нужно минимум 6 измеренных ходов).':(a.fast?'Резкое ускорение: ':'Темп: ')+(a.recent/1000).toFixed(1)+' с (последние 3) против '+(a.baseline/1000).toFixed(1)+' с (предыдущие). '+'Часы последней доступной Rapid 10+0.');
  const log=$('plLog');log.replaceChildren();
  if(!rows.length)log.append(node('p','Записей пока нет.','mut'));
  for(const r of rows.slice(0,10)){const row=node('div','','pl-log');row.append(node('span',names[r.outcome]+(r.opponent?' · '+r.opponent:'')),node('span',new Date(r.at).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'}),'mut'));log.append(row)}
  const hist=$('plHistory');hist.replaceChildren();
  if(!data.games.length)hist.append(node('p','Завершённых локальных партий пока нет.','mut'));
  for(const r of data.games.slice(0,10)){
    const row=node('div','','pl-log'),d=node('div',''),b=node('button','Разбор');b.type='button';b.onclick=()=>openReview(r.pgn);
    d.append(node('strong',(names[r.outcome]||'Партия')+' · '+r.result),node('p',r.title+' · '+r.reason,'mut'));row.append(d,b);hist.append(row);
  }
  text('plStorage',storage?'Результаты, PGN и незавершённая партия сохраняются локально. После перезагрузки игра восстанавливается на паузе.':'Хранилище недоступно: данные сохраняются только до закрытия страницы.');
}
function cancelSync(){if(sync){const a=sync;sync=null;a.abort();text('plSyncStatus','Загрузка отменена.')}renderLog()}
async function syncArchive(){
  cancelSync();let user;try{user=normalizeUser($('plUser').value)}catch(e){text('plSyncStatus',e.message);return}
  const a=new AbortController();sync=a;renderLog();text('plSyncStatus','Загружаю завершённые партии…');
  try{
    const games=await recentGames(user,{signal:a.signal,limit:100,onMonth:m=>{if(sync===a)text('plSyncStatus','Архив '+m+'…')}});
    if(sync!==a)return;
    const rows=archiveOutcomes(games,user),latest=games.find(g=>g.rated===true&&g.time_class==='rapid'&&g.time_control==='600'&&rows.some(r=>r.id===g.url));
    data={...data,archive:rows,archiveUser:user,archiveTimes:latest?archiveTimes(latest,user):[]};persist();
    text('plSyncStatus','Получено завершённых рейтинговых Rapid: '+rows.length+'.');
  }catch(e){if(sync===a)text('plSyncStatus',e.message+' Попробуй загрузить архив позже.')}
  finally{if(sync===a){sync=null;renderLog()}}
}
$('plOpening').onchange=()=>{
  const key=$('plOpening').value;$('plFen').classList.toggle('hidden',key!=='fen');
  if(key.startsWith('g')&&openings[+key.slice(1)])$('plColor').value=openings[+key.slice(1)].side;
};
$('plStart').onclick=()=>start();
$('plRetry').onclick=rejectCoach;$('plAccept').onclick=acceptCoach;
$('plPause').onclick=()=>match?.paused?resume():pause();
$('plHint').onclick=requestHint;
$('plResign').onclick=()=>{if(live())finish(win(other(match.player)),'Сдача')};
$('plDraw').onclick=()=>{if(live())finish(null,'Тренировка завершена без результата.')};
$('plReview').onclick=()=>openReview(match?.pgn);
$('plCopy').onclick=async()=>{if(!match?.pgn)return;try{await navigator.clipboard.writeText(match.pgn);say('PGN скопирован.')}catch{say('Не удалось скопировать. Открой разбор: PGN находится в разделе импорта.')}};
$('plPromo').querySelectorAll('button[value]').forEach(b=>b.onclick=()=>{const p=promotion;closePromo();if(p)propose(p.from+p.to+b.value)});
$('plPromoCancel').onclick=()=>{closePromo();controls()};$('plPromo').addEventListener('cancel',()=>{promotion=null;controls()});
$('plUser').onchange=()=>{cancelSync();renderLog()};
$('plSync').onclick=syncArchive;$('plSyncStop').onclick=cancelSync;
$('plWarm').onclick=()=>root.querySelector('[data-tab="training"]').click();
$('plCalm').onclick=()=>{if(live()){pause('Партия на паузе. Заверши её, чтобы начать новую спокойную тренировку.');$('plSetup').open=true;setupMessage('Сначала заверши текущую партию.');return}$('plLevel').value='starter';$('plTime').value='none';$('plMode').value='teach';$('plOpening').value='start';$('plFen').classList.add('hidden');$('plSetup').open=true;setupMessage('Выбран спокойный режим. Нажми «Начать новую партию».');$('plSetup').scrollIntoView({block:'nearest'})};
root.addEventListener('gambit:tab',e=>{
  if(e.detail.tab==='play'){active=true;art=e.detail;setupOpenings(art);if(match){$('plGame').classList.remove('hidden');$('plSetup').open=false}renderLog();render();controls();if(match?.paused)say('Партия на паузе. Нажми «Продолжить».')}
  else if(active){pause('Партия приостановлена при уходе из раздела.');active=false;cancelSync();stopAsync()}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active){pause('Партия приостановлена при сворачивании.');cancelSync()}});
window.addEventListener('pagehide',()=>{pause();cancelSync();stopAsync()});
setInterval(()=>{if(active&&live()&&!match.paused){if(checkFlag())return;clocks();if(now()-lastSaved>=5000)saveActive()}},200);
renderLog();controls();
