import {solve} from './rules.mjs?v=980';
import {generate} from './generate.mjs?v=960';
import {generateWarm} from './warm-generate.mjs?v=970';
import {realIds} from './real-categories.mjs?v=980';
let realBank=null;
self.onmessage=async e=>{
 const {id,task,fen,remaining}=e.data,options=e.data.warm||e.data.generate;
 try{
  if(options&&realIds.has(options.category)){
   if(!realBank)realBank=(await import('./real-bank.mjs?v=980')).BANK;
   const {generateReal}=await import('./real-generate.mjs?v=980');
   self.postMessage({id,...generateReal({...options,bank:realBank})});return;
  }
  self.postMessage(e.data.warm?{id,...generateWarm(e.data.warm)}:e.data.generate?{id,...generate(e.data.generate)}:{id,result:solve(task,fen,remaining)});
 }catch(err){self.postMessage({id,error:err.message||String(err)})}
};
