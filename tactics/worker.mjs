import {solve} from './rules.mjs?v=960';
import {generate} from './generate.mjs?v=960';
import {generateWarm} from './warm-generate.mjs?v=970';
self.onmessage=e=>{
  const {id,task,fen,remaining}=e.data;
  try{self.postMessage(e.data.warm?{id,...generateWarm(e.data.warm)}:e.data.generate?{id,...generate(e.data.generate)}:{id,result:solve(task,fen,remaining)})}
  catch(err){self.postMessage({id,error:err.message||String(err)})}
};
