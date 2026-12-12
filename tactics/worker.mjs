import {solve} from './rules.mjs';
self.onmessage=e=>{
  const {id,task,fen,remaining}=e.data;
  try{self.postMessage({id,result:solve(task,fen,remaining)})}
  catch(err){self.postMessage({id,error:err.message||String(err)})}
};
