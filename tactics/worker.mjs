import {solve} from './rules.mjs?v=950';
import {generate} from './generate.mjs?v=950';
self.onmessage=e=>{
  const {id,task,fen,remaining}=e.data;
  try{self.postMessage(e.data.generate?{id,...generate(e.data.generate)}:{id,result:solve(task,fen,remaining)})}
  catch(err){self.postMessage({id,error:err.message||String(err)})}
};
