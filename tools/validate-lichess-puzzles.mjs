import {readFileSync,writeFileSync} from 'node:fs';
import {Chess} from '../vendor/chess/chess.mjs';
const rows=JSON.parse(readFileSync('tactics/real-bank.raw.json','utf8')),bank=[];
const play=(g,u)=>g.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});
for(const [id,fen,moves,rating,tags,url] of rows){
 try{
  const g=new Chess(fen),line=moves.split(' ');play(g,line.shift());
  const start=g.fen();if(g.isGameOver())continue;
  for(const u of line)play(g,u);
  if(tags.includes('mate')&&!g.isCheckmate())continue;
  bank.push([id,start,line.join(' '),rating,tags.join(' '),url]);
 }catch{}
}
if(bank.length<1000)throw Error('Insufficient validated puzzles: '+bank.length);
writeFileSync('tactics/real-bank.mjs','// Lichess open puzzle database, CC0. https://database.lichess.org/#puzzles\nexport const BANK='+JSON.stringify(bank)+';\n');
console.log('Verified full legal solution lines:',bank.length);
