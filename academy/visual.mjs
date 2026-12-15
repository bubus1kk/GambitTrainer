const shapes={P:'<circle cx="24" cy="13" r="7"/><path d="M19 20h10c0 7 3 12 7 15l2 6H10l2-6c4-3 7-8 7-15Z"/>',R:'<path d="M10 6h7v7h5V6h5v7h5V6h7v13l-6 5 1 10 5 6H9l5-6 1-10-5-5Z"/><path d="M15 24h18M14 34h20" fill="none"/>',N:'<path d="M11 40h29l-2-7c-2-9-2-19-11-24l-7-5v8l-8 7-6 10 8 5 9-10-2 9-10 7Z"/><circle cx="22" cy="17" r="1.8" fill="currentColor" stroke="none"/><path d="m10 25 4 2" fill="none"/>',B:'<path d="M24 5c-8 7-13 12-12 19 1 5 5 7 9 8l-5 4-5 4h26l-5-4-5-4c5-1 9-3 9-9 0-6-5-12-12-18Z"/><path d="m25 12-6 10M16 35h16" fill="none"/>',Q:'<path d="m9 15 7 15-1 5-5 5h28l-5-5-1-5 7-15-10 9-5-14-5 14Z"/><circle cx="8" cy="12" r="3"/><circle cx="24" cy="7" r="3"/><circle cx="40" cy="12" r="3"/><path d="M16 30h16M15 35h18" fill="none"/>',K:'<path d="M24 15c-7-7-17-2-16 6 0 6 8 11 8 13l-5 6h26l-5-6c0-2 8-7 8-13 1-8-9-13-16-6Z"/><path d="M24 4v11M19 9h10M16 34h16" fill="none" stroke-width="3"/>'};
export function piece(p){let w=p[0]==='w';return `<svg viewBox="0 0 48 48" aria-hidden="true" style="color:${w?'#212722':'#f5ebce'}" fill="${w?'#fff8e5':'#25302e'}" stroke="${w?'#222a23':'#e9e1c7'}" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">${shapes[p[1]]}</svg>`}

// The same SVG pieces as the main Gambit board. Original project artwork.
const paths={
 basics:'<path d="M5 19 19 5M5 5l14 14M5 5h4M5 5v4M19 5h-4M19 5v4M5 19h4M5 19v-4M19 19h-4M19 19v-4"/>',
 coordinates:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
 logic:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 3v18m6-18v18M3 9h18M3 15h18"/>',
 practice:'<path d="M12 3H5a2 2 0 0 0-2 2v5h2a2 2 0 1 1 0 4H3v5a2 2 0 0 0 2 2h5v-2a2 2 0 1 1 4 0v2h5a2 2 0 0 0 2-2v-5h-2a2 2 0 1 1 0-4h2V5a2 2 0 0 0-2-2h-5v2a2 2 0 1 1-4 0V3"/>',
 endgame:'<path d="M4 22V3m0 1c5-4 10 4 16 0v12c-6 4-11-4-16 0"/>',
 wood:'<path d="m15 12-9 9a2 2 0 0 1-3-3l9-9m-3-3 4-4 9 9-4 4z"/>',
 sprint:'<circle cx="12" cy="14" r="8"/><path d="M12 10v4l3 2M9 2h6m-3 0v4m7 1 2-2"/>',
 survival:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/><path d="M4 12h4l2-4 3 8 2-4h5"/>',
 rival:'<rect x="3" y="7" width="18" height="13" rx="3"/><path d="M12 3v4M1 12v4m22-4v4M8 12h.01M16 12h.01M9 16h6"/>',
 analysis:'<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5M7 10.5h7m-3.5-3.5v7"/>',
 play:'<path d="m8 5 12 7-12 7Z"/>',next:'<path d="M5 12h14m-7-7 7 7-7 7"/>',reset:'<path d="M3 12a9 9 0 1 1 3 6.7M3 4v8h8"/>',
 hint:'<path d="M9 18h6m-5 4h4m-5-7a6 6 0 1 1 6 0c-1 1-1 2-1 3h-4c0-1 0-2-1-3Z"/>',
 stop:'<rect x="6" y="6" width="12" height="12" rx="2"/>',skip:'<path d="m5 5 10 7-10 7zM19 5v14"/>',
 back:'<path d="m15 18-6-6 6-6"/>',settings:'<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2" fill="var(--panel)"/><circle cx="15" cy="12" r="2" fill="var(--panel)"/><circle cx="10" cy="18" r="2" fill="var(--panel)"/>',
 star:'<path d="m12 2 2.8 6.9 7.2.6-5.5 4.8 1.7 7.1L12 17.5 5.8 21.4l1.7-7.1L2 9.5l7.2-.6Z"/>',
 check:'<path d="m5 12 4 4L19 6"/>',flip:'<path d="M4 7h16l-4-4m4 14H4l4 4"/>',erase:'<path d="m3 14 10-10 8 8-8 8H9zM8 9l8 8M13 20h8"/>'
};
export function icon(name){return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||paths.next)+'</svg>'}
export function clearBoardMotion(board){const state=board._academyMotion;if(!state)return;board._academyMotion=null;for(const a of state.animations)a.cancel();for(const el of state.hidden)el.style.visibility='';state.layer.remove();delete board.dataset.moving}
export function snapshot(board){const result={};for(const el of board.querySelectorAll('[data-square]')){const p=el.querySelector('.piece-art');if(p)result[el.dataset.square]={node:p.cloneNode(true),code:p.dataset.piece,rect:p.getBoundingClientRect()}}return result}
export async function animateBoard(board,before,move,enabled=true){
 if(!move||!enabled||matchMedia('(prefers-reduced-motion: reduce)').matches||typeof Element.prototype.animate!=='function')return;
 const from=move.slice(0,2),to=move.slice(2,4),p=before[from];if(!p)return;
 const target=s=>board.querySelector('[data-square="'+s+'"] .piece-art');
 if(!target(to))return;
 const pairs=[[from,to]];
 if(p.code[1]==='K'&&Math.abs(from.charCodeAt(0)-to.charCodeAt(0))===2)pairs.push([(to[0]==='g'?'h':'a')+from[1],(to[0]==='g'?'f':'d')+from[1]]);
 const layer=document.createElement('div');layer.className='academy-motion-layer';layer.setAttribute('aria-hidden','true');board.append(layer);
 const bounds=layer.getBoundingClientRect(),state={layer,animations:[],hidden:[]};board._academyMotion=state;board.dataset.moving='true';
 const addGhost=s=>{const old=before[s],el=old.node;Object.assign(el.style,{position:'absolute',left:old.rect.left-bounds.left+'px',top:old.rect.top-bounds.top+'px',width:old.rect.width+'px',height:old.rect.height+'px',margin:'0'});layer.append(el);return el};
 try{
  // Fade captured piece, including the off-target pawn in an en passant capture.
  const captured=before[to]?to:p.code[1]==='P'&&from[0]!==to[0]&&before[to[0]+from[1]]&&!target(to[0]+from[1])?to[0]+from[1]:null;
  if(captured){const el=addGhost(captured);state.animations.push(el.animate([{opacity:1},{opacity:0,transform:'scale(.72)'}],{duration:160,fill:'forwards'}))}
  for(const [a,b] of pairs){const old=before[a],end=target(b);if(!old||!end)continue;const r=end.getBoundingClientRect(),el=addGhost(a);end.style.visibility='hidden';state.hidden.push(end);el.style.zIndex='2';state.animations.push(el.animate([{transform:'translate(0,0)'},{transform:'translate('+(r.left-old.rect.left)+'px,'+(r.top-old.rect.top)+'px)'}],{duration:190,easing:'cubic-bezier(.22,.72,.28,1)',fill:'forwards'}))}
  await Promise.all(state.animations.map(a=>a.finished));
 }catch{}finally{if(board._academyMotion===state)clearBoardMotion(board)}
}
