global.window=global;
const assert=require('node:assert/strict');
require('../js/battle.js');
require('../js/school.js');
const log=[];
const b=new Training((id,a)=>log.push(id),1),step=1/90;
for(let i=0;i<6;i++){
 b.begin(i);b.done=false;
 for(let n=0;n<1100&&!b.done;n++){
   const p=b.p,a=b.foes[0],gap=(.60-a.t)*a.dur;
   const input={x:0,z:0,guard:false,heavy:i===1};
   if(i===0&&n%20===0)b.queueAction('light');
   if(i===1&&n===1)b.queueAction('heavy');
   if(i===2){
    if(a.action==='sweep'&&gap>0&&gap<.11)input.guard=true;
    if(p.counter>0)b.queueAction('heavy');
   }
   if(i===3&&a.action==='slam'&&gap>.04&&gap<.097){b.queueAction('dodge');input.x=1}
   if(i===4&&n===2)b.queueAction('heavy');
   if(i===4&&b.vulnerable())b.queueAction('finish');
   if(i===5&&n===0)b.queueAction('skill');
   b.update(step,input)
 }
 console.log(b.challenge[1],b.done);assert.equal(b.done,true);
}
console.log('all six drills OK')
