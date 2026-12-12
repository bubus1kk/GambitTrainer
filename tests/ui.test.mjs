import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULTS,normalize,read,validRoute,group,TITLES,FOCUS,KEY} from '../ui/model.mjs';
test('UI settings defaults and malformed settings recovery',()=>{
 assert.deepEqual(normalize(null),DEFAULTS);assert.deepEqual(read({getItem:()=>'{'}),DEFAULTS);
 const p=normalize({theme:'neon',board:'bad',motion:false,focus:false,resume:true,last:'bad',lesson:'review',budget:'deep'});
 assert.deepEqual(p,{theme:'dark',board:'sage',motion:false,focus:false,resume:true,last:'home',lesson:'train',budget:'deep'});
 assert.deepEqual(read({getItem:k=>{assert.equal(k,KEY);return JSON.stringify(p)}}),p);
});
test('all 15 routes map to four navigation groups',()=>{
 assert.equal(Object.keys(TITLES).length,15);assert.equal(validRoute('toString'),false);
 assert.equal(group('review'),'analysisHub');assert.equal(group('tactics'),'learnHub');assert.equal(group('play'),'play');assert.equal(group('home'),'home');
 assert.deepEqual(FOCUS,['train','mates','forks','tactics']);
});
