import {piece,icon,snapshot,animateBoard,clearBoardMotion} from './visual.mjs?v=981';
import {read as readSettings} from '../ui/model.mjs';
import {Chess} from '../vendor/chess/chess.mjs';
import {UciEngine} from '../engine/uci.mjs';
import {recentGames,normalizeUser} from '../review/chesscom.mjs';
import {legalFen,moveUci} from '../engine/position.mjs';
import {squares,pick,shuffle,geometry,basics,groups,poolFor,logic,endings,uci,scoreCategory,validEnding} from './model.mjs?v=980';
const $=id=>document.getElementById(id),set=(id,t)=>{$(id).textContent=t;if(id==='metric')progress(t)},node=(tag,t)=>{const a=document.createElement(tag);if(t!==undefined)a.textContent=t;return a};
const glyph={p:'♟',n:'♞',b:'♝',r:'♜',q:'♛',k:'♚'},colors=['#e3a79a','#97c2b0','#d3c284','#b4aad8','#8eb9d5','#d8a8cd','#adc77a','#e1b580','#a4a8d1','#b6c8c0'];
const modes=[['basics','Ходы фигур'],['coordinates','Координаты'],['logic','Логика доски'],['practice','Тактика по темам'],['endgame','Эндшпили'],['wood','Дятел'],['sprint','Спринт'],['survival','Выживание'],['rival','Спарринг'],['analysis','Анализ / FEN']];
let mode='',epoch=0,controller=null,engine=new UciEngine(),game=null,selected='',marked='',black=false,busy=false,clock=null,deadline=0,session=null,bank=null,boardFn=null;
let pendingMove='',lastMove='',motion=true;
const prefs=(()=>{try{return readSettings(localStorage)}catch{return readSettings(null)}})();
motion=prefs.motion;document.documentElement.dataset.board=prefs.board;document.documentElement.dataset.theme=prefs.theme==='system'?(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):prefs.theme;
const motionButton=$('motionToggle');function motionUI(){motionButton.innerHTML=icon('settings')+'<span>Анимации</span>';motionButton.setAttribute('aria-pressed',String(motion));motionButton.title=motion?'Отключить анимации':'Включить анимации'}motionButton.onclick=()=>{motion=!motion;motionUI();if(!motion)clearBoardMotion($('board'));try{const p=JSON.parse(localStorage.getItem('gambit-ui-v90')||'{}');localStorage.setItem('gambit-ui-v90',JSON.stringify({...p,motion}))}catch{}};motionUI();
function progress(t){const track=$('progressTrack');let n=null;const m=String(t).match(/(\d+)\/(\d+)/);if(mode==='sprint'||mode==='coordinates'){const secs=String(t).match(/^(\d+) с/);if(secs)n=+secs[1]/(mode==='sprint'?180:30)}else if(mode==='wood'){const v=String(t).match(/· (\d+)\/(\d+)/);if(v)n=+v[1]/Math.max(1,+v[2])}else if(m)n=+m[1]/Math.max(1,+m[2]);track.hidden=n===null;$('progressFill').style.width=Math.max(0,Math.min(100,(n||0)*100))+'%'}
function noteMove(u){pendingMove=lastMove=u.slice(0,4)}
function playMove(g,u){const result=uci(g,u);noteMove(u);return result}
function art(p){const span=node('span');span.className='piece-art';span.dataset.piece=p.color+p.type.toUpperCase();span.innerHTML=piece(span.dataset.piece);return span}
let memory={};try{memory=JSON.parse(localStorage.getItem('gambit-academy-lab-v98')||'{}')}catch{}
function save(){try{localStorage.setItem('gambit-academy-lab-v98',JSON.stringify(memory))}catch{}}
function button(text,fn,parent='actions'){const b=node('button',text);b.type='button';b.onclick=fn;if(parent==='actions'){const key=/^Подсказка/.test(text)?'hint':/^Следующая/.test(text)?'next':/^Новая|^Начать заново|^Начальная/.test(text)?'reset':/^Начать|^Старт|^Продолжить/.test(text)?'play':/^Завершить|^Остановить/.test(text)?'stop':/^Пропустить/.test(text)?'skip':/^Назад/.test(text)?'back':/^Перевернуть/.test(text)?'flip':/^Очистить/.test(text)?'erase':/^Stockfish|^Проверить/.test(text)?'analysis':'settings';b.insertAdjacentHTML('afterbegin',icon(key));if(['play','next','reset'].includes(key))b.classList.add('primary');else if(['stop','back','erase'].includes(key))b.classList.add('ghost')}$(parent).append(b);return b}
function select(label,values,initial){const l=node('label',label),s=node('select');for(const [v,t] of values){const o=node('option',t);o.value=v;s.append(o)}if(initial!==undefined)s.value=initial;l.append(s);$('options').append(l);return s}
function input(label,placeholder,value=''){const l=node('label',label),s=node('input');s.placeholder=placeholder;s.value=value;l.append(s);$('options').append(l);return s}
function reset(){clearBoardMotion($('board'));pendingMove=lastMove='';set('boardSide','');$('board').onclick=null;epoch++;controller?.abort();controller=null;engine.dispose();clearInterval(clock);clock=null;game=null;selected='';marked='';busy=false;session=null;boardFn=null;for(const id of ['options','actions','board'])$(id).replaceChildren();set('metric','');set('feedback','');set('detail','')}
function actions(){ $('actions').replaceChildren() }
function drawChess({position=game,orientation=black,click=boardFn,labels=mode!=='coordinates',targets=[],highlight=marked,manualPieces=null}={}){
 const b=$('board'),move=pendingMove;pendingMove='';clearBoardMotion(b);const before=move?snapshot(b):null;b.replaceChildren();b.style.setProperty('--n',8);
 const legal=new Set(selected&&position&&!busy?position.moves({square:selected,verbose:true}).map(m=>m.to):[]);
 const check=position?.isCheck()?position.board().flat().find(p=>p?.type==='k'&&p.color===position.turn())?.square:null;
 set('boardSide',mode==='coordinates'?'':position?(orientation?'Чёрные':'Белые'):manualPieces?'Белые':'');
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){
  const f=orientation?7-x:x,r=orientation?y+1:8-y,s='abcdefgh'[f]+r,p=manualPieces?.[s]||position?.get(s);
  const a=node('button');a.type='button';a.className='sq'+((f+r)%2?' dark':'')+(selected===s?' sel':'')+(highlight===s?' target':'')+(targets.includes(s)?' mark':'')+(lastMove&&[lastMove.slice(0,2),lastMove.slice(2,4)].includes(s)?' last':'')+(legal.has(s)?' legal':'')+(s===check?' check':'');a.dataset.square=s;
  a.setAttribute('aria-label',s+(p?' '+p.color+p.type:'')+(targets.includes(s)?' цель':''));
  if(p)a.append(art(p));
  if(targets.includes(s)&&!p){const star=node('span');star.className='goal-star';star.innerHTML=icon('star');a.append(star)}
  if(labels&&x===0){const t=node('span',r);t.className='coord';a.append(t)}
  if(labels&&y===7){const t=node('span',s[0]);t.className='coord file';a.append(t)}
  a.onclick=()=>{if(!b._academyMotion)click?.(s)};b.append(a);
 }
 return before?animateBoard(b,before,move,motion):Promise.resolve();
}
function say(t){set('feedback',t);$('feedback').parentElement.dataset.kind=/Верно|Готово|Решено!|Цель выполнена/.test(t)?'good':/Нелегальный|Не совпадает|Так фигура|не может|ухудшает|Первая ошибка/.test(t)?'bad':''}
function navigate(id){reset();mode=id;for(const el of $('modes').children){const on=el.dataset.mode===id;el.classList.toggle('active',on);el.setAttribute('aria-pressed',String(on))}const nav=$('modes'),item=nav.querySelector('[data-mode='+id+']');if(nav.scrollWidth>nav.clientWidth&&item){const left=item.offsetLeft-nav.offsetLeft;nav.scrollLeft=Math.max(0,left-(nav.clientWidth-item.offsetWidth)/2)}$('modeIcon').innerHTML=icon(id);$('placeholderIcon').innerHTML=icon(id);set('title',modes.find(m=>m[0]===id)[1]);({basics:basicMode,coordinates:coordinateMode,logic:logicMode,practice:puzzleMode,endgame:endgameMode,wood:puzzleMode,sprint:puzzleMode,survival:puzzleMode,rival:rivalMode,analysis:analysisMode})[id]()}
for(const [id,title] of modes){const b=button(title,()=>navigate(id),'modes');b.dataset.mode=id;b.insertAdjacentHTML('afterbegin',icon(id))}
function basicMode(){
 set('subtitle','Собери пять целей, используя правила движения выбранной фигуры.');
 const type=select('Фигура',[['r','Ладья'],['b','Слон'],['q','Ферзь'],['k','Король'],['n','Конь']]);let s;
 const paint=()=>{set('metric',s.moves+' ходов · '+(5-s.stars.length)+'/5');drawChess({manualPieces:{[s.at]:{type:s.piece,color:'w'}},orientation:false,targets:s.stars,labels:true,highlight:'',click:dest=>{if(!s.stars.length)return;if(!geometry(s.piece,s.at,dest)){say('Так фигура не ходит.');return}noteMove(s.at+dest);s.at=dest;s.moves++;s.stars=s.stars.filter(x=>x!==dest);say(s.stars.length?'':'Готово!');if(!s.stars.length){memory.basics=(memory.basics||0)+1;save()}paint()}})};
 const fresh=()=>{pendingMove=lastMove='';s=basics(type.value);say('');paint()};type.onchange=fresh;button('Новая позиция',fresh);fresh();
}
function coordinateMode(){
 set('subtitle','30 секунд на распознавание клеток.');
 const type=select('Режим',[['find','Найти клетку'],['name','Назвать клетку']]),side=select('Сторона',[['w','Белые'],['b','Чёрные'],['random','Случайно']]),pieces=select('Доска',[['off','Пустая'],['on','С фигурами']]),labels=select('Координаты',[['off','Скрыты'],['on','Показать']]);let target='',score=0,errors=0,running=false,file='',rank='';
 const paint=()=>{drawChess({position:pieces.value==='on'?new Chess():null,orientation:black,labels:labels.value==='on',highlight:running&&type.value==='name'?target:'',click:s=>{if(running&&type.value==='find')answer(s)}});set('metric',running?Math.max(0,Math.ceil((deadline-Date.now())/1000))+' с · '+score+' верно':'Рекорд: '+(memory['coord:'+type.value]||0));say(running?(type.value==='find'?target:'Назови выделенную клетку'):'Нажми «Старт».')};
 const newTarget=()=>{target=pick(squares.filter(x=>x!==target));file='';rank='';paint()};
 function answer(s){if(!running||Date.now()>=deadline)return;if(s===target)score++;else errors++;newTarget()}
 function end(){running=false;clearInterval(clock);memory['coord:'+type.value]=Math.max(memory['coord:'+type.value]||0,score);save();paint();say('Итог: '+score+' верно, '+errors+' ошибок');start.disabled=false;for(const x of [type,side,pieces,labels])x.disabled=false}
 const start=button('Старт',()=>{clearInterval(clock);score=errors=0;running=true;black=side.value==='random'?Math.random()<.5:side.value==='b';deadline=Date.now()+30000;start.disabled=true;for(const x of [type,side,pieces,labels])x.disabled=true;newTarget();clock=setInterval(()=>Date.now()>=deadline?end():set('metric',Math.ceil((deadline-Date.now())/1000)+' с · '+score+' верно'),150)});
 const nameButtons=node('div');nameButtons.className='name-buttons';$('actions').append(nameButtons);
 for(const ch of 'abcdefgh12345678'){const b=node('button',ch);b.onclick=()=>{if(!running||type.value!=='name')return;if(/[a-h]/.test(ch))file=ch;else rank=ch;if(file&&rank)answer(file+rank);else say((file||'…')+(rank||'…'))};nameButtons.append(b)}
 const change=()=>{black=side.value==='b';nameButtons.hidden=type.value!=='name';paint()};for(const x of [type,side,pieces,labels])x.onchange=change;change();
}
function logicMode(){
 set('subtitle','Один конь в каждой строке, столбце и цветной области. Кони не касаются друг друга.');
 const size=select('Размер',[5,6,7,8,9,10].map(n=>[n,n+' × '+n]));let p,marks,errors=0,finished=false;
 function fresh(){p=logic(+size.value);if(!p){say('Не удалось создать однозначную задачу. Повтори или выбери меньший размер.');$('board').replaceChildren();return}marks=new Map();errors=0;finished=false;paint()}
 function paint(){if(!p)return;const b=$('board');b.replaceChildren();b.style.setProperty('--n',p.n);const solved=[...marks.values()].filter(x=>x==='n').length;set('metric',solved+'/'+p.n+' · ошибок '+errors);
  for(let i=0;i<p.regions.length;i++){const a=node('button',marks.get(i)==='x'?'×':'');a.className='sq logic-cell';if(marks.get(i)==='n')a.append(art({type:'n',color:'b'}));a.style.background=colors[p.regions[i]];a.setAttribute('aria-label','Строка '+(Math.floor(i/p.n)+1)+', столбец '+(i%p.n+1)+', область '+(p.regions[i]+1));a.onclick=()=>{if(finished)return;if(marks.has(i)){marks.delete(i);paint()}else if(placing)place(i);else{marks.set(i,'x');paint()}};a.oncontextmenu=e=>{e.preventDefault();place(i)};a.ondblclick=()=>place(i);a.dataset.logic=i;b.append(a)}
  if(solved===p.n&&!finished){finished=true;memory.logic=(memory.logic||0)+1;save();say('Решено!')}
 }
 function place(i){if(finished)return;if(p.solution[Math.floor(i/p.n)]!==i%p.n){errors++;say('Здесь коня быть не может.');paint();return}marks.set(i,'n');paint()}
 let placing=false;const toggle=button('Режим: пометки',()=>{placing=!placing;toggle.innerHTML=icon('settings')+(placing?'Режим: кони':'Режим: пометки')});
 button('Подсказка',()=>{if(!p||finished)return;const row=p.solution.findIndex((c,y)=>marks.get(y*p.n+c)!=='n');if(row>=0)place(row*p.n+p.solution[row])});
 button('Новая',fresh);size.onchange=fresh;fresh();
}
async function loadBank(){if(!bank)bank=(await import('../tactics/real-bank.mjs?v=980')).BANK;return bank}
function puzzleMode(){
 set('subtitle',mode==='wood'?'Один набор задач, семь проходов. Старайся улучшать время.':mode==='sprint'?'Три минуты. Ошибка: −10 секунд; пять решённых подряд: +5 секунд.':mode==='survival'?'Решай до первой ошибки. Один пропуск.':'Выбери тему и решай полную последовательность.');
 const theme=select('Тема',[['all','Все'],...groups.map(g=>[g[0],g[1]])],mode==='practice'?'defense':'all');
 const rating=select('Уровень',[['800','Начальный'],['1200','Средний'],['1700','Сложный']]);
 const amount=mode==='wood'?select('Размер набора',[500,700,1000].map(n=>[n,n+' задач'])):null;
 let row=null,line=[],offset=0,done=false,usedSkip=false,streak=0,solved=0,errors=0,round=1,index=0,pool=[],startAt=0,active=false;
 const token=epoch,kind=mode;
 const update=()=>{set('metric',kind==='sprint'?Math.max(0,Math.ceil((deadline-Date.now())/1000))+' с · '+solved:kind==='wood'?'Цикл '+round+'/7 · '+index+'/'+pool.length:'Решено '+solved+' · ошибок '+errors)};
 const draw=()=>drawChess({click:s=>tap(s),orientation:black});
 const stop=t=>{active=false;done=true;busy=false;clearBoardMotion($('board'));clearInterval(clock);say(t);if(kind==='sprint'||kind==='survival'){memory[kind]=Math.max(memory[kind]||0,solved);save();set('detail','Рекорд: '+memory[kind])}actions();button('Начать заново',()=>navigate(kind));draw()};
 function persistWood(){if(kind!=='wood')return;memory.wood={ids:pool.map(x=>x[0]),round,index,solved,errors,theme:theme.value,rating:rating.value,elapsed:Date.now()-startAt,times:memory.wood?.times||[]};save()}
 function next(){if(!active)return;if(kind==='sprint'&&Date.now()>=deadline){stop('Время вышло.');return}
  if(index>=pool.length){if(kind==='wood'){const elapsed=Date.now()-startAt;memory.wood.times.push(elapsed);save();if(round===7){persistWood();memory.wood.completed=true;save();stop('Семь циклов завершены.');return}round++;index=0;startAt=Date.now();say('Новый цикл.')}else if(kind==='practice'){stop('Подборка исчерпана. Выбери новую тему.');return}else{stop('Подборка завершена.');return}}
  row=pool[index];if(!row){stop('Нет задач этой темы.');return}pendingMove=lastMove='';game=new Chess(row[1]);line=row[2].split(' ');offset=0;black=game.turn()==='b';selected='';marked='';done=false;set('detail','Рейтинг '+row[3]+' · '+(line.length+1)/2+' ход(а)');say('Твой ход');draw();update();persistWood();
 }
 function tap(s){if(!active||done||busy)return;if(game.get(s)?.color===game.turn()){selected=s;marked='';draw();return}if(!selected)return;const moves=game.moves({square:selected,verbose:true}).filter(m=>m.to===s);if(!moves.length){say('Нелегальный ход.');return}let m=moves[0];if(moves.length>1){choosePromotion(moves,chosen=>attempt(moveUci(chosen)));return}attempt(moveUci(m))}
 async function attempt(u){if(!active||done||busy)return;if(kind==='sprint'&&Date.now()>=deadline){stop('Время вышло.');return}
  selected='';marked='';const isMate=row[4].split(' ').includes('mate')&&offset===line.length-1&&game.moves({verbose:true}).some(m=>moveUci(m)===u&&m.san.endsWith('#'));
  if(u!==line[offset]&&!isMate){errors++;streak=0;say('Не совпадает с решением.');if(kind==='survival'){stop('Первая ошибка. Решено: '+solved);return}if(kind==='sprint')deadline-=10000;update();draw();return}
  busy=true;playMove(game,u);offset++;await draw();if(token!==epoch||!active)return;busy=false;if(isMate||offset>=line.length||game.isCheckmate()){solved++;streak++;done=true;if(kind==='sprint'&&streak%5===0)deadline+=5000;index++;persistWood();say('Верно!');draw();update();if(kind==='practice'){actions();button('Следующая задача',()=>{next();standardActions()});const a=node('a','Оригинал Lichess');a.href='https://lichess.org/training/'+row[0];a.target='_blank';a.rel='noopener';$('actions').append(a)}else next();return}
  busy=true;playMove(game,line[offset++]);say('Ход соперника');await draw();if(token!==epoch||!active)return;busy=false;say('Продолжи');
 }
 function standardActions(){actions();if(kind==='survival'){button('Пропустить (1)',()=>{if(usedSkip||done||busy)return;usedSkip=true;index++;next();standardActions()}).disabled=usedSkip}else{
  if(kind!=='sprint')button('Подсказка',()=>{if(!done&&!busy){marked=line[offset].slice(0,2);say('Ход фигурой '+marked);draw()}});
  if(kind==='practice')button('Следующая задача',()=>{if(busy)return;if(!done)index++;next()});
 }button('Завершить',()=>{persistWood();stop('Тренировка завершена.')})}
 async function start(resume=false){const e=epoch;try{say('Загрузка базы…');const b=await loadBank();if(e!==epoch)return;
  if(resume&&memory.wood){const old=memory.wood;theme.value=old.theme;rating.value=old.rating;amount.value=String(old.ids.length);const map=new Map(b.map(x=>[x[0],x]));pool=old.ids.map(id=>map.get(id)).filter(Boolean);if(pool.length!==old.ids.length)throw Error('Набор изменился. Начни новый цикл.');round=old.round;index=old.index;solved=old.solved;errors=old.errors;startAt=Date.now()-old.elapsed}
  else {const n=kind==='wood'?+amount.value:kind==='practice'?b.length:1000;pool=poolFor(b,theme.value,+rating.value,n);if(kind==='wood'&&pool.length<n)throw Error('В этой теме меньше '+n+' задач. Выбери все темы или меньший набор.');if(!pool.length)throw Error('В базе нет задач выбранной темы.');if(kind==='sprint'||kind==='survival')pool.sort((a,b)=>a[3]-b[3]);index=0;round=1;solved=errors=streak=0;startAt=Date.now();if(kind==='wood')memory.wood={times:[]}}
  active=true;usedSkip=false;for(const s of [theme,rating,amount])if(s)s.disabled=true;standardActions();if(kind==='sprint'){deadline=Date.now()+180000;clock=setInterval(()=>Date.now()>=deadline?stop('Время вышло. Решено: '+solved):update(),200)}next();
 }catch(e){if(token===epoch)say(e.message)}}
 button('Начать',()=>start());if(kind==='wood'&&memory.wood?.ids?.length&&!memory.wood.completed){button('Продолжить',()=>start(true));set('detail','Сохранён цикл '+memory.wood.round+' · '+memory.wood.index+'/'+memory.wood.ids.length)}
}
function choosePromotion(moves,fn){busy=true;const box=node('div');box.className='promotion';for(const m of moves){const b=node('button');b.setAttribute('aria-label',glyph[m.promotion]);b.append(art({color:game.turn(),type:m.promotion}));b.onclick=()=>{box.remove();busy=false;fn(m)};box.append(b)}const cancel=node('button','Отмена');cancel.onclick=()=>{box.remove();busy=false};box.append(cancel);$('actions').append(box)}
function interactiveTap(s,fn){if(!game||busy)return;if(game.get(s)?.color===game.turn()){selected=s;drawChess({click:boardFn});return}if(!selected)return;const moves=game.moves({square:selected,verbose:true}).filter(m=>m.to===s);if(!moves.length){say('Нелегальный ход.');return}if(moves.length>1){choosePromotion(moves,fn);return}fn(moves[0])}
async function table(fen,signal){const response=await fetch('https://tablebase.lichess.ovh/standard?fen='+encodeURIComponent(fen),{signal,credentials:'omit'});if(!response.ok)throw Error('Таблица окончаний: HTTP '+response.status);return response.json()}
function endgameMode(){
 set('subtitle','Сохрани выигрыш или ничью против точной защиты Syzygy. Нужен интернет.');
 const list=endings.filter(x=>{try{return validEnding(x[1])}catch{return false}}),sel=select('Позиция',list.map((x,i)=>[i,x[0]]));let data=null,goal=0,steps=0,active=false,origin='',request=0;
 const paint=()=>drawChess({click:boardFn});
 function end(t){active=false;busy=false;say(t);paint()}
 async function query(){controller?.abort();controller=new AbortController();return table(game.fen(),controller.signal)}
 async function start(){const id=++request,e=epoch;busy=true;active=false;game=new Chess(list[+sel.value][1]);origin=game.fen();black=game.turn()==='b';selected='';marked='';steps=0;paint();say('Проверяю позицию…');try{data=await query();if(e!==epoch||id!==request)return;goal=scoreCategory(data.category);if(goal<0)throw Error('Эта позиция проиграна при точной игре. Выбери другую.');active=true;busy=false;set('metric',goal===1?'Цель: выиграть':'Цель: удержать ничью');say('Твой ход.')}catch(err){if(e===epoch&&id===request){busy=false;say(err.message)}}}
 async function move(m){if(!active||busy||!data)return;const e=epoch,id=++request;const u=moveUci(m),entry=data.moves?.find(x=>x.uci===u);selected='';if(!entry||-scoreCategory(entry.category)<goal){marked=data.moves?.[0]?.uci.slice(0,2)||'';say('Этот ход ухудшает результат. Попробуй ещё.');paint();return}
  busy=true;playMove(game,u);steps++;marked='';await paint();if(e!==epoch||id!==request)return;if(game.isCheckmate()){end('Мат. Цель выполнена.');return}if(game.isDraw()){end(goal===0?'Ничья удержана.':'Получилась ничья.');return}
  if(goal===0&&steps>=12){end('Ничья сохранена 12 ходов.');return}busy=true;say('Ход соперника…');try{const reply=await query();if(e!==epoch||id!==request)return;const best=reply.moves?.[0]?.uci;if(!best)throw Error('Нет ответа таблицы.');playMove(game,best);await paint();if(e!==epoch||id!==request)return;if(game.isGameOver()){end(game.isDraw()&&goal===0?'Ничья удержана.':'Партия завершена.');return}data=await query();if(e!==epoch||id!==request)return;busy=false;say('Твой ход · '+steps);paint()}catch(err){if(e===epoch&&id===request){busy=false;active=false;say(err.message+' Перезапусти позицию.')}}}
 boardFn=s=>interactiveTap(s,move);button('Начать / заново',start);button('Подсказка',()=>{if(active&&!busy&&data?.moves?.length){marked=data.moves[0].uci.slice(0,2);say('Ход фигурой '+marked);paint()}});sel.onchange=()=>{request++;controller?.abort();active=false;busy=false;game=new Chess(list[+sel.value][1]);black=game.turn()==='b';selected='';paint();say('Нажми «Начать».')};sel.onchange();
}
function rivalMode(){
 set('subtitle','Бот использует дебютные ходы из публичных партий Chess.com выбранного игрока. Затем играет Stockfish приблизительной силы.');
 const user=input('Игрок Chess.com','Имя игрока'),side=select('Твой цвет',[['w','Белые'],['b','Чёрные']]);let player='w',book=new Map(),skill=4,active=false;
 async function bot(){if(!active||game.isGameOver()||game.turn()===player)return;const e=epoch;busy=true;say('Ход соперника…');try{const key=game.fen().split(' ').slice(0,4).join(' '),choices=book.get(key)||[];let u=choices.length?pick(choices):null;if(u&&!game.moves({verbose:true}).some(m=>moveUci(m)===u))u=null;if(!u)u=(await engine.analyze({fen:game.fen(),turn:game.turn(),budget:'quick',skill})).best;if(e!==epoch||!active)return;if(u)playMove(game,u);await drawChess({click:boardFn});if(e!==epoch||!active)return;busy=false;say(game.isGameOver()?'Партия завершена.':'Твой ход')}catch(err){if(e===epoch){busy=false;active=false;say(err.message)}}}
 boardFn=s=>interactiveTap(s,async m=>{if(!active||game.turn()!==player)return;const e=epoch;busy=true;playMove(game,moveUci(m));selected='';await drawChess({click:boardFn});if(e!==epoch||!active)return;busy=false;if(game.isGameOver())say('Партия завершена.');else bot()});
 async function start(){if(busy)return;const e=epoch;controller?.abort();engine.dispose();controller=new AbortController();active=false;busy=true;try{const name=normalizeUser(user.value);say('Загрузка партий…');const rows=await recentGames(name,{limit:80,signal:controller.signal});if(e!==epoch)return;player=side.value;black=player==='b';book=new Map();const ratings=[];for(const row of rows){const opp=player==='w'?row.black:row.white;if(opp.username?.toLowerCase()!==name)continue;try{const replay=new Chess();replay.loadPgn(row.pgn);const hist=replay.history({verbose:true});const g=new Chess();for(const m of hist.slice(0,24)){if(g.turn()!==player){const key=g.fen().split(' ').slice(0,4).join(' ');if(!book.has(key))book.set(key,[]);book.get(key).push(moveUci(m))}g.move(m)}if(Number.isFinite(opp.rating))ratings.push(opp.rating)}catch{}}
 if(!book.size)throw Error('Нет подходящих партий этого цвета.');const avg=ratings.reduce((a,b)=>a+b,0)/Math.max(1,ratings.length);skill=Math.max(0,Math.min(20,Math.round((avg-600)/100)));game=new Chess();selected='';active=true;busy=false;set('metric','Позиций дебюта: '+book.size);say('Твой ход');drawChess({click:boardFn});if(player==='b')bot()}catch(err){if(e===epoch){busy=false;say(err.message)}}}
 button('Начать',start);button('Остановить',()=>{active=false;controller?.abort();engine.dispose();busy=false;say('Остановлено.')});
}
function analysisMode(){
 set('subtitle','Свободная доска: расставь фигуры, загрузи FEN или проверь варианты движком.');
 const fen=input('FEN','Позиция в FEN',new Chess().fen());
 const tool=select('Режим',[['play','Ходы'],['erase','Убрать фигуру'],...['w','b'].flatMap(c=>['p','n','b','r','q','k'].map(p=>[c+p,(c==='w'?'Белые ':'Чёрные ')+glyph[p]]))]);
 const side=select('Очередь хода',[['w','Белые'],['b','Чёрные']]);
 let editing=false;
 function paint(){drawChess({click:boardFn});fen.value=game.fen();side.value=game.turn()}
 function updatePosition(){pendingMove=lastMove='';selected='';marked='';editing=true;paint();say('Отредактируй позицию, затем нажми «Проверить FEN».')}
 function validate(){const f=game.fen().split(' ');f[1]=side.value;f[2]='-';f[3]='-';const checked=legalFen(Chess,f.join(' '));const pieces=checked.board().flat().filter(Boolean);for(const c of ['w','b']){if(pieces.filter(p=>p.color===c&&p.type==='k').length!==1)throw Error('Нужен один король каждого цвета.');if(pieces.some(p=>p.type==='p'&&/[18]$/.test(p.square)))throw Error('Пешка не может стоять на первой или восьмой горизонтали.')}game=checked;editing=false;tool.value='play';selected='';marked='';paint()}
 boardFn=s=>{if(busy)return;if(tool.value!=='play'){if(tool.value==='erase')game.remove(s);else{const [color,type]=tool.value;game.remove(s);if(!game.put({color,type},s)){say('Эту фигуру нельзя поставить сюда.');paint();return}}updatePosition();return}if(editing){say('Сначала проверь FEN.');return}interactiveTap(s,m=>{playMove(game,moveUci(m));selected='';marked='';paint()})};
 game=new Chess();black=false;paint();
 side.onchange=()=>{if(busy){side.value=game.turn();return}const f=game.fen().split(' ');f[1]=side.value;f[2]='-';f[3]='-';try{game=new Chess(f.join(' '),{skipValidation:true});updatePosition()}catch(e){say(e.message)}};
 button('Загрузить FEN',()=>{if(busy)return;try{game=legalFen(Chess,fen.value);pendingMove=lastMove='';editing=false;tool.value='play';selected='';marked='';paint();say('Позиция загружена.')}catch(e){say(e.message)}});
 button('Проверить FEN',()=>{if(busy)return;try{validate();say('Позиция готова.')}catch(e){say(e.message)}});
 button('Очистить доску',()=>{if(busy)return;game.clear();tool.value='wk';updatePosition()});
 button('Начальная',()=>{if(busy)return;game=new Chess();pendingMove=lastMove='';tool.value='play';editing=false;selected='';marked='';paint()});
 button('Назад',()=>{if(busy||editing)return;game.undo();pendingMove=lastMove='';selected='';paint()});
 button('Перевернуть',()=>{black=!black;paint()});
 button('Stockfish',async()=>{if(busy)return;if(editing){try{validate()}catch(e){say(e.message);return}}const e=epoch;busy=true;say('Анализ…');try{const r=await engine.analyze({fen:game.fen(),turn:game.turn(),budget:'normal'});if(e!==epoch)return;busy=false;marked=r.best?.slice(0,2)||'';say(r.best?'Лучший ход: '+r.best:'Нет ходов');set('detail',r.info?('Оценка: '+(r.info.kind==='mate'?'M'+r.info.value:(r.info.value/100).toFixed(2))+' · '+r.info.pv.join(' ')):'');paint()}catch(err){if(e===epoch){busy=false;say(err.message)}}});

}
window.addEventListener('resize',()=>clearBoardMotion($('board')));window.addEventListener('pagehide',()=>{clearBoardMotion($('board'));controller?.abort();engine.dispose();clearInterval(clock)});
navigate(new URLSearchParams(location.search).get('mode')&&modes.some(m=>m[0]===new URLSearchParams(location.search).get('mode'))?new URLSearchParams(location.search).get('mode'):'practice');
