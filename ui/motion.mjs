// UI-only motion. Route visibility and chess logic never depend on an animation finishing.
const EASE='cubic-bezier(.2,.7,.25,1)';
export function createMotion(root){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const folds=new Map();let entrance=null,enabled=true;
 const allowed=()=>enabled&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&typeof Element.prototype.animate==='function';
 function finishFold(el,state){
  if(folds.get(el)!==state)return;
  folds.delete(el);state.animation.onfinish=null;state.animation.cancel();
  el.style.overflow=state.overflow;delete el.dataset.motionClosing;
  el.open=state.open;
 }
 function settle(){
  entrance?.cancel();entrance=null;
  for(const [el,state] of [...folds])finishFold(el,state);
 }
 function setEnabled(on){enabled=!!on;if(!allowed())settle()}
 reduced.addEventListener?.('change',()=>{if(!allowed())settle()});
 function enter(el){
  entrance?.cancel();entrance=null;
  if(!el||!allowed()||!el.getClientRects().length)return;
  // Never fade out or defer display; mobile Safari previously showed blank screens.
  // Board coordinates stay stable: animate hubs only, plus headings on board screens.
  const node=el.classList.contains('ui-hub')?el:el.querySelector('h2,.kicker');
  if(!node||!node.getClientRects().length)return;
  try{
   const a=node.animate([{transform:'translateY(5px)'},{transform:'translateY(0)'}],{duration:180,easing:EASE});
   entrance=a;a.onfinish=()=>{if(entrance===a)entrance=null};
  }catch{}
 }
 function toggle(el){
  const old=folds.get(el);
  const target=old?!old.open:!el.open;
  if(!allowed()||!el.getClientRects().length){if(old)finishFold(el,old);el.open=target;return}
  const from=el.getBoundingClientRect().height,overflow=old?.overflow??el.style.overflow;
  if(old){folds.delete(el);old.animation.onfinish=null;old.animation.cancel()}
  // Measure native open/closed geometry without adding wrappers or changing module selectors.
  el.open=target;
  const to=el.getBoundingClientRect().height;
  if(Math.abs(to-from)<1){el.style.overflow=overflow;delete el.dataset.motionClosing;return}
  el.open=true;el.style.overflow='hidden';
  if(target)delete el.dataset.motionClosing;else el.dataset.motionClosing='true';
  try{
   const animation=el.animate([{height:from+'px'},{height:to+'px'}],{duration:target?220:180,easing:EASE});
   const state={animation,overflow,open:target};folds.set(el,state);
   animation.onfinish=()=>finishFold(el,state);
  }catch{el.style.overflow=overflow;delete el.dataset.motionClosing;el.open=target}
 }
 root.addEventListener('click',e=>{
  const summary=e.target.closest?.('summary');if(!summary||!root.contains(summary)||summary.parentElement?.tagName!=='DETAILS'||e.defaultPrevented)return;
  if(e.target.closest('button,a,input,select,textarea'))return;
  if(!allowed())return;
  e.preventDefault();toggle(summary.parentElement);
 });
 // Native programmatic closure by game/review modules takes precedence over UI motion.
 root.addEventListener('toggle',e=>{
  const el=e.target,state=folds.get(el);
  if(state&&!el.open){state.open=false;finishFold(el,state)}
 },true);
 // Resize/background changes must not retain measured heights.
 window.addEventListener('resize',settle);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)settle()});
 return {enter,settle,setEnabled};
}
