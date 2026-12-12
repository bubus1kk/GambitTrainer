import {positionMap} from '../engine/position.mjs';
const files='abcdefgh',names={P:'пешка',N:'конь',B:'слон',R:'ладья',Q:'ферзь',K:'король'};
const ns='http://www.w3.org/2000/svg';
function svgNode(tag,attrs){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n}
export function arrow(el,u,black,kind=''){
  if(!u||u.length<4)return;
  const coords=s=>{const x=files.indexOf(s[0]),y=8-Number(s[1]);return black?[7-x,7-y]:[x,y]};
  const a=u.slice(0,2),b=u.slice(2,4),[x,y]=coords(a),[tx,ty]=coords(b),dx=tx-x,dy=ty-y,len=Math.hypot(dx,dy);if(!len)return;
  for(const s of [a,b])el.querySelector('[data-pos="'+s+'"]')?.classList.add('an-recommend');
  const ex=tx+.5,ey=ty+.5,ux=dx/len,uy=dy/len;
  const svg=svgNode('svg',{viewBox:'0 0 8 8','aria-hidden':'true',class:'an-arrow'+(kind?' '+kind:'')});
  svg.append(svgNode('line',{x1:x+.5,y1:y+.5,x2:ex-ux*.34,y2:ey-uy*.34,stroke:'#e6ab35','stroke-width':.13,'stroke-linecap':'round'}),svgNode('polygon',{points:[[ex,ey],[ex-ux*.43-uy*.18,ey-uy*.43+ux*.18],[ex-ux*.43+uy*.18,ey-uy*.43-ux*.18]].map(p=>p.join(',')).join(' '),fill:'#e6ab35'}));el.append(svg);
}
export function drawBoard(el,game,art,{black=false,last=null,best=null,selected='',onTap=null}={}){
  art.clearMotion(el);el.replaceChildren();const map=positionMap(game),legal=selected?new Set(game.moves({square:selected,verbose:true}).map(m=>m.to)):new Set();
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){
    const f=black?7-x:x,r=black?y+1:8-y,s=files[f]+r,p=map[s],button=document.createElement(onTap?'button':'div');
    if(onTap)button.type='button';
    button.className='sq '+((f+r)%2?'dark':'light');button.dataset.pos=s;
    button.setAttribute('aria-label',s+(p?' '+(p[0]==='w'?'белые ':'чёрные ')+names[p[1]]:''));
    if(last&&[last.slice(0,2),last.slice(2,4)].includes(s))button.classList.add('last');
    if(selected===s)button.classList.add('sel');if(legal.has(s))button.classList.add('an-legal');
    if(p){button.innerHTML=art.piece(p);if(p[1]==='K'&&p[0]===game.turn()&&game.isCheck())button.classList.add('an-check-king')}
    if(x===0){const c=document.createElement('span');c.className='coord';c.textContent=r;button.append(c)}
    if(y===7){const c=document.createElement('span');c.className='coord file';c.textContent=files[f];button.append(c)}
    if(onTap)button.onclick=()=>onTap(s);el.append(button);
  }
  arrow(el,best,black);
}
export function chart(el,results,ply,score,seek){
  el.replaceChildren();const width=600,height=154,left=30,right=12,top=10,bottom=20;
  const svg=svgNode('svg',{viewBox:'0 0 '+width+' '+height,role:'img','aria-label':'Оценка белых по полуходам'});
  const x=i=>left+i/Math.max(1,results.length-1)*(width-left-right),y=v=>top+(1000-v)/2000*(height-top-bottom);
  for(const v of [-1000,-500,0,500,1000]){
    svg.append(svgNode('line',{x1:left,x2:width-right,y1:y(v),y2:y(v),stroke:v===0?'#99aa98':'#425044','stroke-width':v===0?1.5:1}));
    const label=svgNode('text',{x:left-4,y:y(v)+3,'text-anchor':'end',fill:'#b9c5b9','font-size':10});label.textContent=(v>0?'+':'')+v/100;svg.append(label);
  }
  let path='',prev=false;
  results.forEach((r,i)=>{const v=score(r?.info);if(v===null){prev=false;return}path+=(prev?'L':'M')+x(i)+' '+y(v)+' ';prev=true;svg.append(svgNode('circle',{cx:x(i),cy:y(v),r:2,fill:'#d9f59b'}))});
  svg.append(svgNode('path',{d:path,fill:'none',stroke:'#d9f59b','stroke-width':2,'stroke-linejoin':'round'}));
  svg.append(svgNode('line',{x1:x(ply),x2:x(ply),y1:top,y2:height-bottom,stroke:'#e6ab35','stroke-width':2}));
  const label=svgNode('text',{x:width-right,y:height-3,'text-anchor':'end',fill:'#b9c5b9','font-size':11});label.textContent='Полуход '+ply+'/'+Math.max(0,results.length-1);svg.append(label);
  svg.onclick=e=>{const rect=svg.getBoundingClientRect();const px=(e.clientX-rect.left)/rect.width*width;seek(Math.max(0,Math.min(results.length-1,Math.round((px-left)/(width-left-right)*(results.length-1)))))};
  el.append(svg);
}
