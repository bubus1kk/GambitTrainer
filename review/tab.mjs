import {Chess} from '../vendor/chess/chess.mjs';
import {UciEngine} from '../engine/uci.mjs';
import {positionMap,pvSan,evaluation} from '../engine/position.mjs';
import {parsePgn,gameAt,play,playerColor,material,scoreCp,classify,terminalScore,analyzeGame,errorsOf,drillVerdict} from './model.mjs';
import {recentGames,findGame} from './chesscom.mjs';
import {KEY,read,saveError,attempt} from './collection.mjs';
import {drawBoard,chart} from './board.mjs';

const root=document.getElementById('gambit2'),$=id=>document.getElementById(id);
const engine=new UciEngine();
const levels={blunder:'Зевок',mistake:'Ошибка',inaccuracy:'Неточность'};
let art,active=false,record=null,ply=0,black=false,results=[],lastBudget=null,analysis=null,importing=null,archive=[],variant=null,drill=null,promotion=null,storage=null,nav=0;
try{storage=localStorage}catch{}
let collection=read(storage);
const text=(id,value)=>{$(id).textContent=value};
function status(value){text('rvStatus',value)}
function importStatus(value){text('rvImportStatus',value)}
function user(){return $('rvUser').value}
let reviewPlayer=null;
function mine(){return record?playerColor(record,reviewPlayer||user()):null}
function label(info){return !info?'—':info.kind==='terminal'?'0,00 · ничья':info.terminal?(info.value>0?'Мат · белые':'Мат · чёрные'):evaluation(info).label+' · глубина '+info.depth}
function save(){try{storage.setItem(KEY,JSON.stringify(collection))}catch{storage=null}renderCollection()}
function stopAnalysis(message='Анализ остановлен.'){
  if(analysis){const a=analysis;analysis=null;a.abort();engine.dispose();status(message)}
  controls();
}
function stopImport(){if(importing){const a=importing;importing=null;a.abort();importStatus('Импорт остановлен.')}importControls()}
function importControls(){
  const busy=!!importing;
  for(const id of ['rvRecent','rvFind','rvLoadPgn'])$(id).disabled=busy;
  $('rvCancelImport').disabled=!busy;
  $('rvLoadGame').disabled=busy||!archive.length;$('rvGames').disabled=busy||!archive.length;
}
function closePromotion(){promotion=null;const d=$('rvPromotion');if(d.open&&typeof d.close==='function')d.close();else d.removeAttribute('open')}
function stopDrill(close=false){
  if(drill){drill.revision++;if(drill.busy){engine.dispose();drill.busy=false}if(close)drill=null}
  closePromotion();if(close)$('rvDrill').classList.add('hidden');
}
function controls(){
  const busy=!!analysis;
  $('rvAnalyze').disabled=!record||busy||!!drill?.busy;
  $('rvStop').disabled=!busy;
  $('rvBudget').disabled=busy;
  const n=record?.moves.length||0;
  $('rvFirst').disabled=$('rvPrev').disabled=!record||ply===0;
  $('rvNext').disabled=$('rvLast').disabled=!record||ply===n;
  $('rvSeek').disabled=!record;
  $('rvVariant').disabled=!record||!results[ply]?.best;
  $('rvVarBack').disabled=!variant||variant.index===0;
  $('rvVarNext').disabled=!variant||variant.index>=variant.line.length;
  $('rvVarReturn').disabled=!variant;
  $('rvMistakes').disabled=!record||!mine()||!errorsOf(record,results,mine()).some(e=>e.best);
  $('rvSaveOne').disabled=!record||!!variant||!(errorAt(ply)||errorAt(ply+1))?.best;
  $('rvDrillShow').disabled=!drill||drill.busy;
  $('rvDrillReset').disabled=!drill;
}
function errorAt(i){
  if(!record||i<1||i>record.moves.length)return null;
  const m=record.moves[i-1],r=classify(results[i-1]?.info,results[i]?.info,m.color);
  return r?.level?{...r,move:m,ply:i,best:results[i-1]?.best||null}:null;
}
function renderMoves(){
  const list=$('rvMoves');list.replaceChildren();
  const first=document.createElement('button');first.textContent='Начало';first.dataset.ply=0;first.onclick=()=>go(0);list.append(first);
  record.moves.forEach((m,i)=>{
    const b=document.createElement('button');b.type='button';b.dataset.ply=i+1;
    const full=m.before.split(' ')[5];b.textContent=(m.color==='w'?full+'. ':full+'… ')+m.san;b.onclick=()=>go(i+1);list.append(b);
  });
}
function renderErrors(){
  const list=$('rvErrorList');list.replaceChildren();if(!record)return;
  const only=$('rvOnlyMine').checked?mine():null;
  if($('rvOnlyMine').checked&&!only){list.textContent='Аккаунт не найден среди игроков. Отключи фильтр, чтобы увидеть все ходы.';return}
  const errors=errorsOf(record,results,only);
  if(!errors.length){list.textContent='Ошибки не найдены в оценённых позициях или анализ ещё не завершён.';return}
  for(const e of errors){
    const row=document.createElement('div');row.className='rv-item';const details=document.createElement('div');const b=document.createElement('strong');b.className='rv-bad';b.textContent=levels[e.level]+' · '+e.move.before.split(' ')[5]+(e.move.color==='w'?'. ':'… ')+e.move.san;details.append(b);
    const small=document.createElement('div');small.className='mut';small.textContent='Потеря ≈ '+(e.loss/100).toFixed(2)+(e.mateLost?' · допущен мат':'');details.append(small);
    const jump=document.createElement('button');jump.textContent='Разбор';jump.onclick=()=>go(e.ply-1);
    const saveBtn=document.createElement('button');saveBtn.textContent='Сохранить';saveBtn.disabled=!e.best;saveBtn.onclick=()=>{saveOne(e);status('Позиция добавлена в коллекцию.')};row.append(details,jump,saveBtn);list.append(row);
  }
}
function render({draw=true}={}){
  if(!record||!art)return;
  const g=variant?.game||new Chess(record.fens[ply]),current=results[ply],previous=ply?record.moves[ply-1]:null;
  text('rvPlayers',record.white+' — '+record.black);
  text('rvTurn',(g.turn()==='w'?'Ход белых':'Ход чёрных')+' · '+record.result);
  text('rvPly',variant?'Вариант · '+variant.index+'/'+variant.line.length:'Позиция '+ply+'/'+record.moves.length+(previous?' · '+previous.san:''));
  text('rvEval',variant&&variant.index>0?'Вариант · оценка не рассчитана':label(current?.info));
  const mat=material(g);text('rvMaterial','Материал: белые '+mat.white+' · чёрные '+mat.black+' · баланс '+(mat.balance>0?'+':'')+mat.balance);
  const e=errorAt(ply),next=errorAt(ply+1);
  text('rvVerdict',variant?'Просмотр линии из исходной позиции.':e?levels[e.level]+' предыдущего хода: −'+(e.loss/100).toFixed(2)+(e.mateLost?' · допущен форсированный мат':''):next?'Следующий ход партии: '+levels[next.level]:'');
  text('rvBest',current?.best?'Лучший ход: '+(pvSan(Chess,record.fens[ply],[current.best])||current.best):'Лучший ход пока не рассчитан.');
  text('rvPv',current?.info?.pv?.length?'Продолжение: '+pvSan(Chess,record.fens[ply],current.info.pv):'');
  $('rvWhite').style.height=((variant&&variant.index>0)||current?.info?.kind==='terminal'?50:evaluation(current?.info).white)+'%';
  $('rvSeek').value=ply;
  $('rvMoves').querySelectorAll('button').forEach(b=>b.classList.toggle('on',+b.dataset.ply===ply));
  const done=results.filter(Boolean).length;$('rvProgress').max=results.length;$('rvProgress').value=done;
  if(draw)drawBoard($('rvBoard'),g,art,{black,last:variant?(variant.line[variant.index-1]||null):previous?.uci,best:variant?variant.line[variant.index]:current?.best});
  chart($('rvChart'),results,ply,scoreCp,go);
  renderErrors();controls();
}
async function go(index){
  if(!record)return;
  const old=ply,from=variant?null:new Chess(record.fens[old]),id=++nav;variant=null;ply=Math.min(record.moves.length,Math.max(0,Number(index)||0));
  render();
  if(from&&ply===old+1){const move=record.moves[old].uci;await art.playMotion($('rvBoard'),positionMap(from),[move.slice(0,4)]);if(id===nav&&active)render()}
}
function load(pgn,meta={}){
  const next=parsePgn(pgn,meta);
  reviewPlayer=meta.reviewPlayer||null;
  stopAnalysis();stopDrill(true);nav++;record=next;ply=0;black=mine()==='b';variant=null;results=Array(record.fens.length).fill(null);lastBudget=null;
  $('rvWorkspace').classList.remove('hidden');$('rvSeek').max=record.moves.length;$('rvImport').open=false;
  renderMoves();render();
  const rating=r=>r===null?'—':String(r);
  importStatus(record.white+' ('+rating(record.whiteRating)+') — '+record.black+' ('+rating(record.blackRating)+') · '+record.result+' · '+record.moves.length+' полуходов. Рейтинги из архива — послематчевые.');
  // The import panel may be collapsed; show metadata with the players.
  text('rvMeta',record.white+' '+rating(record.whiteRating)+' — '+record.black+' '+rating(record.blackRating)+' · '+record.result+' · '+record.moves.length+' полуходов · '+(record.source==='chess.com'?'рейтинги после партии':'рейтинги из PGN'));
  status('Партия загружена. Запусти анализ.');
}
async function importArchive(find=false){
  stopImport();const a=new AbortController();importing=a;importControls();importStatus('Загружаю архив…');
  try{
    const options={signal:a.signal,onMonth:m=>{if(importing===a)importStatus('Проверяю архив '+m+'…')}};
    if(find){const game=await findGame(user(),$('rvLink').value,options);if(importing===a)load(game.pgn,game)}
    else{
      const data=await recentGames(user(),options);if(importing!==a)return;
      archive=data;$('rvGames').replaceChildren();
      for(const game of archive){const o=document.createElement('option');o.value=String(archive.indexOf(game));o.textContent=new Date(game.end_time*1000).toLocaleDateString('ru-RU')+' · '+game.white.username+' '+game.white.rating+' — '+game.black.username+' '+game.black.rating+' · '+(game.time_class||'chess');$('rvGames').append(o)}
      if(!archive.length){const o=document.createElement('option');o.textContent='Завершённых стандартных партий нет';$('rvGames').append(o)}
      importStatus('Получено партий: '+archive.length+'. Выбери нужную.');
    }
  }catch(e){if(importing===a)importStatus(e.message)}
  finally{if(importing===a){importing=null;importControls()}}
}
async function run(){
  if(!active||!record||analysis||drill?.busy||document.hidden)return;
  stopDrill(true);
  const a=new AbortController(),r=record,budget=$('rvBudget').value;analysis=a;
  if(lastBudget!==budget){results=Array(r.fens.length).fill(null);lastBudget=budget}
  status('Анализирую позиции…');controls();
  try{
    const output=await analyzeGame(r,engine,{budget,signal:a.signal,existing:results,onPosition:(i,v,all)=>{
      if(analysis!==a||record!==r)return;
      results=all.slice();status('Позиции: '+results.filter(Boolean).length+'/'+results.length);
      // Avoid interrupting an active animation by redrawing the board on unrelated positions.
      render({draw:i===ply&&!$('rvBoard')._motion});
    }});
    if(analysis!==a)return;
    results=output;const count=results.filter(Boolean).length;status(count===results.length?'Анализ завершён: '+count+'/'+results.length+'.':'Анализ частичный: '+count+'/'+results.length+'. Нажми анализ снова для пропущенных позиций.');
  }catch(e){if(analysis===a&&e.name!=='AbortError')status(e.message)}
  finally{if(analysis===a){analysis=null;engine.dispose();render()}}
}
function saveOne(e){collection=saveError(collection,record,e,results[e.ply-1],lastBudget||'quick');save()}
function renderCollection(){
  const list=$('rvCollection');list.replaceChildren();
  text('rvStorage',storage?'Сохранено позиций: '+collection.length+'/200. Данные только в этом браузере.':'Хранилище недоступно: коллекция только в текущем сеансе.');
  if(!collection.length){list.textContent='Коллекция пока пуста.';return}
  for(const item of collection){
    const row=document.createElement('div');row.className='rv-item';const details=document.createElement('div');const strong=document.createElement('strong');strong.textContent=(levels[item.level]||'Ошибка')+' · '+item.playedSan;details.append(strong);
    const small=document.createElement('div');small.className='mut';small.textContent=item.title+' · '+(item.solved?'решено':'на повторение')+' · попыток '+(item.attempts||0);details.append(small);
    const start=document.createElement('button');start.textContent='Повторить';start.onclick=()=>startDrill(item);
    const remove=document.createElement('button');remove.textContent='Удалить';remove.onclick=()=>{if(drill?.item.id===item.id)stopDrill(true);collection=collection.filter(x=>x.id!==item.id);save()};
    row.append(details,start,remove);list.append(row);
  }
}
function startDrill(item){
  stopAnalysis();stopDrill(true);
  try{
    const game=new Chess(item.fen);drill={item,game,selected:'',best:null,busy:false,done:false,revision:0};
    $('rvDrill').classList.remove('hidden');text('rvDrillTitle','Найди более сильный ход за '+(item.color==='w'?'белых':'чёрных'));
    text('rvDrillHint','В партии сыграно '+item.playedSan+'. Найди другой ход, сохраняющий оценку.');text('rvDrillStatus','Выбери фигуру и поле.');
    drawDrill();controls();$('rvDrill').scrollIntoView({block:'nearest'});
  }catch(e){text('rvStorage','Некорректная сохранённая позиция.')}
}
function drawDrill(){
  if(!drill||!art)return;
  drawBoard($('rvDrillBoard'),drill.game,art,{black:drill.item.color==='b',selected:drill.selected,best:drill.best,onTap:drillTap});
}
function drillTap(s){
  const d=drill;if(!d||d.busy||d.done||promotion)return;
  if(d.game.get(s)?.color===d.game.turn()){d.selected=d.selected===s?'':s;d.best=null;drawDrill();return}
  if(!d.selected)return;
  const options=d.game.moves({square:d.selected,verbose:true}).filter(m=>m.to===s);
  if(!options.length){text('rvDrillStatus','Нелегальный ход.');return}
  if(options.some(m=>m.promotion)){promotion={from:d.selected,to:s};const dialog=$('rvPromotion');if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');return}
  checkDrill(options[0].from+options[0].to);
}
async function checkDrill(u){
  const d=drill;if(!d||d.busy||d.done||analysis||document.hidden)return;
  const g=new Chess(d.item.fen);try{play(g,u)}catch{return}
  d.busy=true;const id=++d.revision;controls();text('rvDrillStatus','Проверяю альтернативный ход…');
  try{
    let info=terminalScore(g);
    if(!info){const r=await engine.analyze({fen:d.item.initialFen||d.item.fen,moves:[...(d.item.history||[]),u],turn:g.turn(),budget:d.item.budget||'quick'});info=r.info}
    if(drill!==d||id!==d.revision||!active)return;
    const verdict=drillVerdict(d.item.info,info,d.item.color);
    text('rvDrillStatus',verdict.reason);
    if(verdict.ok!==null){collection=attempt(collection,d.item.id,verdict.ok);save()}
    if(verdict.ok){d.done=true;d.game=g;d.selected='';d.best=null;drawDrill();await art.playMotion($('rvDrillBoard'),positionMap(new Chess(d.item.fen)),[u.slice(0,4)]);if(drill===d&&id===d.revision&&active)drawDrill()}
    else {d.selected='';drawDrill()}
  }catch(e){if(drill===d&&id===d.revision&&e.name!=='AbortError')text('rvDrillStatus',e.message)}
  finally{if(drill===d&&id===d.revision){d.busy=false;engine.dispose();controls()}}
}
function beginVariant(){
  if(!record||!results[ply]?.best)return;
  const current=results[ply],pv=current.info?.pv||[];
  variant={game:gameAt(record,ply),line:pv[0]===current.best?pv:[current.best],index:0};nav++;render();
}
async function variantStep(dir){
  if(!variant)return;const v=variant,id=++nav;
  if(dir<0){if(v.index){v.game.undo();v.index--;render()}return}
  if(v.index>=v.line.length)return;
  const before=positionMap(v.game),u=v.line[v.index];try{play(v.game,u)}catch{status('Вариант не удалось воспроизвести.');return}
  v.index++;render();await art.playMotion($('rvBoard'),before,[u.slice(0,4)]);if(id===nav&&active)render();
}
$('rvRecent').onclick=()=>importArchive();$('rvFind').onclick=()=>importArchive(true);$('rvCancelImport').onclick=stopImport;
$('rvLoadGame').onclick=()=>{try{const g=archive[+$('rvGames').value];if(g)load(g.pgn,g)}catch(e){importStatus(e.message)}};
$('rvLoadPgn').onclick=()=>{try{load($('rvPgn').value)}catch(e){importStatus(e.message)}};
$('rvFile').onchange=async()=>{const f=$('rvFile').files?.[0];if(!f)return;if(f.size>500000){importStatus('Файл слишком большой.');return}try{$('rvPgn').value=await f.text();importStatus('Файл прочитан. Нажми импортировать PGN.')}catch{importStatus('Не удалось прочитать файл.')}};
$('rvUser').onchange=()=>{if(record){black=mine()==='b';render()}};
$('rvFirst').onclick=()=>go(0);$('rvPrev').onclick=()=>go(ply-1);$('rvNext').onclick=()=>go(ply+1);$('rvLast').onclick=()=>go(record.moves.length);
$('rvSeek').oninput=e=>go(+e.target.value);$('rvFlip').onclick=()=>{black=!black;nav++;render()};
$('rvAnalyze').onclick=run;$('rvStop').onclick=()=>stopAnalysis();$('rvOnlyMine').onchange=renderErrors;
$('rvMistakes').onclick=()=>{const color=mine();if(!color)return;for(const e of errorsOf(record,results,color))collection=saveError(collection,record,e,results[e.ply-1],lastBudget||'quick');save();status('Коллекция обновлена.')};
$('rvSaveOne').onclick=()=>{const e=errorAt(ply)||errorAt(ply+1);if(e){saveOne(e);status('Позиция добавлена в коллекцию.')}};
$('rvVariant').onclick=beginVariant;$('rvVarBack').onclick=()=>variantStep(-1);$('rvVarNext').onclick=()=>variantStep(1);$('rvVarReturn').onclick=()=>{variant=null;nav++;render()};
$('rvDrillShow').onclick=()=>{if(drill&&!drill.busy&&!drill.done){drill.best=drill.item.best;drawDrill();text('rvDrillStatus','Рекомендованный ход: '+pvSan(Chess,drill.item.fen,[drill.item.best]))}};
$('rvDrillReset').onclick=()=>{if(drill)startDrill(drill.item)};$('rvDrillClose').onclick=()=>{stopDrill(true);controls()};
$('rvPromotion').querySelectorAll('button[value]').forEach(b=>b.onclick=()=>{const p=promotion;closePromotion();if(p)checkDrill(p.from+p.to+b.value)});
$('rvPromoCancel').onclick=closePromotion;$('rvPromotion').addEventListener('cancel',()=>{promotion=null});
root.addEventListener('gambit:review-pgn',e=>{if(typeof e.detail?.pgn!=='string')return;try{stopImport();$('rvPgn').value=e.detail.pgn;load(e.detail.pgn,{reviewPlayer:e.detail.user})}catch(err){importStatus(err.message);$('rvImport').open=true}});
root.addEventListener('gambit:tab',e=>{if(e.detail.tab==='review'){active=true;art=e.detail;renderCollection();render();if(drill)drawDrill();controls()}else if(active){active=false;nav++;stopImport();stopAnalysis();stopDrill(true);engine.dispose();art.clearMotion($('rvBoard'));art.clearMotion($('rvDrillBoard'))}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active){stopImport();stopAnalysis('Анализ приостановлен при сворачивании. Нажми анализ для продолжения.');stopDrill(true);engine.dispose()}});
window.addEventListener('pagehide',()=>{stopImport();stopAnalysis();stopDrill(true);engine.dispose()});
importControls();controls();
