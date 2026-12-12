import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePgn,gameAt,playerColor,material,scoreCp,classify,terminalScore,analyzeGame,errorsOf,drillVerdict} from '../review/model.mjs';
import {gameId,normalizeUser,recentGames,findGame} from '../review/chesscom.mjs';
import {KEY,read,saveError,attempt} from '../review/collection.mjs';
const pgn='[Event "Test"]\n[White "bubusikk666"]\n[Black "Opponent"]\n[WhiteElo "400"]\n[BlackElo "420"]\n[Result "0-1"]\n\n1. f3 e5 2. g4 Qh4# 0-1';
const cp=value=>({kind:'cp',value,depth:8,pv:[]}),mate=value=>({kind:'mate',value,depth:8,pv:[]});
test('PGN replay, metadata and post-game archive rating override',()=>{
  const r=parsePgn(pgn,{white:{username:'bubusikk666',rating:390},black:{username:'Opponent',rating:430},url:'https://www.chess.com/game/live/123'});
  assert.equal(r.moves.length,4);assert.equal(r.fens.length,5);assert.equal(r.whiteRating,390);assert.equal(r.blackRating,430);assert.equal(playerColor(r,'BUBUSIKK666'),'w');assert.equal(playerColor(r,'opponent'),'b');
  assert.equal(playerColor(r,'other'),null);assert.equal(gameAt(r,4).isCheckmate(),true);assert.equal(gameAt(r,3).fen(),r.fens[3]);assert.equal(terminalScore(gameAt(r,4)).value,-1);assert.equal(material(gameAt(r,4)).balance,0);
});
test('incomplete or contradictory PGN and multiple games rejected',()=>{
  for(const s of ['', '1. e4 e5 *', '[Result "1-0"]\n\n1. f3 e5 2. g4 Qh4# 1-0', pgn+'\n\n'+pgn,'1. e4 e9 1-0','[Result "1-0"]\n\n1. e4 e5 0-1','[Result "1-0"]\n\n1. e4 -- 1-0'])assert.throws(()=>parsePgn(s));
});
test('non-standard start and promotion material',()=>{
  const r=parsePgn('[SetUp "1"]\n[FEN "7k/P7/8/8/8/8/8/7K w - - 0 1"]\n[Result "1-0"]\n\n1. a8=Q+ 1-0');
  assert.equal(r.moves[0].uci,'a7a8q');assert.equal(material(gameAt(r,0)).balance,1);assert.equal(material(gameAt(r,1)).balance,9);
});
test('score perspective, cutoff and mate transitions',()=>{
  assert.equal(scoreCp(cp(1500)),1000);assert.equal(scoreCp(mate(-3)),-1000);assert.equal(scoreCp(null),null);
  assert.equal(classify(cp(0),cp(-49),'w').level,null);
  assert.equal(classify(cp(0),cp(-50),'w').level,'inaccuracy');
  assert.equal(classify(cp(0),cp(100),'b').level,'mistake');
  assert.equal(classify(cp(0),cp(200),'b').level,'blunder');
  assert.equal(classify(cp(-1000),mate(-3),'w').level,'blunder');
  assert.equal(classify(mate(-5),mate(-3),'w').level,null);
  assert.equal(classify(null,cp(20),'w'),null);
});
test('sequential review preserves history, terminal score and cancellation',async()=>{
  const record=parsePgn(pgn),calls=[],engine={async analyze(args){calls.push(args);return {info:cp(20),best:'e2e4'}}};
  const results=await analyzeGame(record,engine);assert.equal(results.length,5);assert.equal(calls.length,4);assert.deepEqual(calls[3].moves,['f2f3','e7e5','g2g4']);assert.equal(results[4].info.value,-1);
  const a=new AbortController();await assert.rejects(analyzeGame(record,engine,{signal:a.signal,onPosition:i=>{if(i===0)a.abort()}}),{name:'AbortError'});
  calls.length=0;await analyzeGame(record,engine,{existing:results});assert.equal(calls.length,0);
});
test('error extraction, deduplication, drill alternatives and storage',()=>{
  const r=parsePgn(pgn),results=[{info:cp(0),best:'e2e4'},{info:cp(-20),best:'e7e5'},{info:cp(-50),best:'g1h3'},{info:mate(-1),best:'d8h4'},{info:terminalScore(gameAt(r,4)),best:null}];
  const errors=errorsOf(r,results,'w');assert.equal(errors.length,1);const e=errors[0];assert.equal(e.ply,3);
  let rows=saveError([],r,e,results[2],'quick',10);rows=saveError(rows,r,e,results[2],'quick',20);assert.equal(rows.length,1);assert.equal(rows[0].createdAt,10);assert.deepEqual(rows[0].history,['f2f3','e7e5']);
  rows=attempt(rows,rows[0].id,true);assert.equal(rows[0].solved,true);assert.equal(rows[0].attempts,1);
  assert.deepEqual(read({getItem:k=>{assert.equal(k,KEY);return JSON.stringify(rows)}}),rows);
  assert.equal(drillVerdict(cp(40),cp(-20),'w').ok,true);assert.equal(drillVerdict(cp(40),cp(-40),'w').ok,false);
  assert.equal(drillVerdict(cp(-20),mate(-1),'w').ok,false);assert.equal(drillVerdict(mate(2),cp(1000),'w').ok,false);
  assert.equal(drillVerdict(null,cp(0),'w').ok,null);
});
const prefix='https://api.chess.com/pub/player/bubusikk666/games/';
const fixture={rules:'chess',pgn,end_time:1760000000,white:{username:'bubusikk666',rating:390},black:{username:'Opponent',rating:430},url:'https://www.chess.com/game/live/123'};
test('safe URL parsing and archive lookup, no untrusted URLs',async()=>{
  assert.equal(normalizeUser(' BUBUSIKK666 '),'bubusikk666');assert.throws(()=>normalizeUser('../x'));
  assert.equal(gameId('https://www.chess.com/game/live/123?foo=bar'),'live:123');assert.equal(gameId('https://www.chess.com/live/game/123'),'live:123');
  assert.throws(()=>gameId('https://chess.com.evil.example/game/live/123'));assert.throws(()=>gameId('http://chess.com/game/live/123'));
  const calls=[],fetcher=async url=>{calls.push(url);return {ok:true,json:async()=>url.endsWith('archives')?{archives:[prefix+'2026/10','https://evil.example/2026/11',prefix+'2026/11']}:{games:url.endsWith('11')?[{...fixture,rules:'chess960'},fixture]:[]}}};
  assert.equal((await recentGames('bubusikk666',{fetcher,limit:1})).length,1);assert.equal((await findGame('bubusikk666',fixture.url,{fetcher})).url,fixture.url);assert.ok(calls.every(x=>x.startsWith(prefix)));
  await assert.rejects(recentGames('bubusikk666',{fetcher:async()=>({ok:false,status:429})}),/ограничил/);
  const a=new AbortController();a.abort();await assert.rejects(recentGames('bubusikk666',{signal:a.signal,fetcher:async(url,{signal})=>{assert.equal(signal.aborted,true);throw new DOMException('aborted','AbortError')}}),{name:'AbortError'});
});
