export const KEY='gambit-ui-v90';
export const DEFAULTS=Object.freeze({theme:'dark',board:'sage',motion:true,focus:true,resume:false,budget:'normal',last:'home',lesson:'train'});
export const TITLES=Object.freeze({home:'Главная',learnHub:'Обучение',analysisHub:'Анализ',train:'Дебюты',catalog:'Каталог гамбитов',theory:'Теория',mates:'Маты',forks:'Вилки',tips:'Основы',quiz:'Тест',analysis:'Свободная доска',tactics:'Тактика',review:'Разбор партий',training:'Тренировки',play:'Игра'});
export const LEARNING=['train','catalog','theory','mates','forks','tips','quiz','tactics','training'];
export const FOCUS=['train','mates','forks','tactics'];
export function validRoute(route){return typeof route==='string'&&Object.hasOwn(TITLES,route)}
export function group(route){return LEARNING.includes(route)||route==='learnHub'?'learnHub':route==='analysis'||route==='review'||route==='analysisHub'?'analysisHub':route==='play'?'play':'home'}
export function normalize(raw){
 const s=raw&&typeof raw==='object'?raw:{},choice=(v,list,d)=>list.includes(v)?v:d;
 return {theme:choice(s.theme,['dark','light','system'],'dark'),board:choice(s.board,['sage','slate','wood'],'sage'),motion:typeof s.motion==='boolean'?s.motion:true,focus:typeof s.focus==='boolean'?s.focus:true,resume:!!s.resume,budget:choice(s.budget,['quick','normal','deep'],'normal'),last:validRoute(s.last)?s.last:'home',lesson:LEARNING.includes(s.lesson)?s.lesson:'train'};
}
export function read(storage){try{return normalize(JSON.parse(storage.getItem(KEY)||'null'))}catch{return normalize(null)}}
