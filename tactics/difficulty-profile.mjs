import {moveUci} from '../engine/position.mjs';
// Motif-specific plausible wrong alternatives, rather than just counting arbitrary legal moves.
export function hardProfile(t,g,result){
 const goal=t.goal,c=g.turn(),pieces=g.board().flat().filter(Boolean);
 const wrong=g.moves({verbose:true}).filter(m=>!result.answers[moveUci(m)]?.ok);
 const ownPieces=pieces.filter(p=>p.color===c);
 const related=m=>{
  switch(t.category){
   case 'fork':return m.piece==='n'||m.san.includes('+');
   case 'pin':return ['b','r','q'].includes(m.piece);
   case 'unpin':return m.from===goal.piece||m.from===goal.anchor||!!m.captured||m.piece==='p';
   case 'discovery':case 'discoveryCheck':return m.from!==goal.slider&&(m.piece==='n'||m.san.includes('+')||!!m.captured);
   case 'defense':return m.from===goal.piece||!!m.captured||m.san.includes('+');
   case 'hanging':return !!m.captured||m.piece==='n'||m.piece==='b';
   case 'safeCapture':case 'exchange':return m.to===goal.target||!!m.captured||m.piece==='q'||m.piece==='n';
   case 'preventMate':case 'backRank':return m.piece==='k'||m.piece==='p'||!!m.captured||m.san.includes('+');
   case 'pawn':return m.to===goal.target||['r','q','k'].includes(m.piece);
   case 'advantage':return m.piece==='q'||!!m.captured;
   default:return false;
  }
 };
 const distractors=t.category==='threat'?ownPieces.filter(p=>p.type!=='k'&&result.answers[p.square]&&!result.answers[p.square].ok).length:wrong.filter(related).length;
 return {distractors,ok:distractors>=(t.category==='threat'?1:2)};
}
