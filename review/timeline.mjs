import {scoreCp} from './model.mjs';
import {reviewSymbols} from './presentation.mjs?v=930';
const ns='http://www.w3.org/2000/svg';
function node(tag,attrs={},text){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text!==undefined)n.textContent=text;return n}
export function reviewChart(el,record,results,ply,errors,seek){
 const w=600,h=126,l=29,r=14,t=10,b=19,n=Math.max(1,results.length-1);
 const x=i=>l+i/n*(w-l-r),y=v=>t+(1000-v)/2000*(h-t-b);
 const svg=node('svg',{viewBox:'0 0 '+w+' '+h,role:'img','aria-label':'Оценка белых, цветные отметки ошибок'});
 const points=new Map(errors.map(e=>[e.ply,e]));
 for(const v of [-1000,0,1000]){svg.append(node('line',{x1:l,x2:w-r,y1:y(v),y2:y(v),class:v===0?'rv-zero':'rv-gridline'}),node('text',{x:l-5,y:y(v)+4,'text-anchor':'end','font-size':15},v===0?'0':(v>0?'+':'')+v/100))}
 let path='',prev=false;
 results.forEach((v,i)=>{const cp=scoreCp(v?.info);if(cp===null){prev=false;return}path+=(prev?'L':'M')+x(i)+' '+y(cp)+' ';prev=true});
 svg.append(node('path',{d:path,fill:'none',class:'rv-eval-line','stroke-width':2.5}));
 results.forEach((v,i)=>{const cp=scoreCp(v?.info);if(cp===null)return;const err=points.get(i),mark=node('circle',{cx:x(i),cy:y(cp),r:err?5.8:1.9,class:err?'rv-graph-point rv-'+err.level:'rv-graph-point', 'data-ply':i});if(err){mark.setAttribute('data-error',err.level);mark.append(node('title',{},err.move.san+' '+reviewSymbols[err.level]));mark.onclick=e=>{e.stopPropagation();seek(i)}}svg.append(mark)});
 svg.append(node('line',{x1:x(ply),x2:x(ply),y1:t,y2:h-b,class:'rv-playhead','pointer-events':'none'}));
 // Symbols occupy a separate rail, avoiding line overlap.
 for(const e of errors){const symbol=node('text',{x:x(e.ply),y:h-3,'text-anchor':'middle','font-size':17,'font-weight':700,class:'rv-'+e.level,'data-marker-ply':e.ply},reviewSymbols[e.level]);symbol.onclick=ev=>{ev.stopPropagation();seek(e.ply)};svg.append(symbol)}
 svg.onclick=event=>{const p=svg.createSVGPoint();p.x=event.clientX;p.y=event.clientY;const px=p.matrixTransform(svg.getScreenCTM().inverse()).x;seek(Math.max(0,Math.min(n,Math.round((px-l)/(w-l-r)*n))))};
 el.replaceChildren(svg);
}
