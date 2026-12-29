global.window=global;
const assert=require('node:assert/strict');
require('../js/battle.js');
require('../js/school.js');
const step=1/90,idle={x:0,z:0,guard:false,heavy:false};
const b=new Training(()=>{},1);
function anchored(){
 const a=b.foes[0];
 assert.equal(a.x,0);assert.equal(a.z,-1.1);
 assert.equal(a.kx,0);assert.equal(a.kz,0);
 assert.ok(Battle.dist(b.p,a)>=1.12-1e-8,'player and dummy overlap');
}
function run(frames,input=idle){
 for(let j=0;j<frames;j++){b.update(step,input);anchored()}
}
function until(test,maxFrames=600){
 for(let n=0;n<maxFrames;n++){
  if(test())return;
  run(1);
 }
 assert.fail('missing cue or action: '+b.tip);
}
// Exercise all six drills at each difficulty. Respond solely to the cues
// shown to the player, including an undirected roll (default backstep).
for(let mode=0;mode<3;mode++)for(let i=0;i<6;i++){
 b.mode=mode;b.begin(i);
 assert.equal(b.done,false);
 for(let n=0;n<1100&&!b.done;n++){
   const p=b.p;
   const input={x:0,z:0,guard:false,heavy:i===1};
   if(i===0&&n%20===0)b.queueAction('light');
   if(i===1&&n===1)b.queueAction('heavy');
   if(i===2){
    if(b.cue==='guard')input.guard=true;
    if(p.counter>0)b.queueAction('heavy');
   }
   if(i===3&&b.cue==='dodge')b.queueAction('dodge',{x:mode-1,z:0});
   if(i===4&&n===2)b.queueAction('heavy');
   if(i===4&&b.vulnerable())b.queueAction('finish');
   if(i===5&&n===0)b.queueAction('skill');
   run(1,input)
 }
 assert.equal(b.done,true,b.challenge[1]+' mode '+mode);
 assert.match(b.tip,/已掌握/);
}
// Walk against the dummy, roll forwards, then repeatedly strike.
b.begin(0);run(300,{...idle,z:-1});
b.queueAction('dodge',{x:0,z:-1});run(65);
assert.ok(b.p.z>b.foes[0].z,'forward roll cannot pass through the dummy');
for(let n=0;n<7;n++){b.queueAction('heavy');run(100)}
b.p.x=b.foes[0].x;b.p.z=b.foes[0].z;run(1);
// A miss must not start an endless chase. Wait without moving, then retry.
b.begin(3);until(()=>b.missed);
assert.equal(b.p.z,1.15);
until(()=>b.cue==='dodge');assert.match(b.tip,/现在闪/);
run(15);b.queueAction('dodge');run(90);assert.ok(b.solved);
// Rolling too early earns no perfect bonus. Walk back into range to retry.
b.begin(3);until(()=>b.foes[0].action==='slam');
b.queueAction('dodge');run(120);assert.ok(!b.solved);
assert.match(b.tip,/靠近刀手/);
for(let i=0;i<120&&Battle.dist(b.p,b.foes[0])>2.25;i++)run(1,{...idle,z:-1});
until(()=>b.cue==='dodge');b.queueAction('dodge',{x:1,z:0});run(100);
assert.ok(b.solved);
// A perfect dodge also grants a charged counter, but it cannot teach parry.
b.begin(2);until(()=>b.cue==='guard');
b.queueAction('dodge',{x:0,z:-1});run(46);
assert.ok(b.p.counter>0);b.queueAction('heavy');run(100);assert.ok(!b.solved);
console.log('18 drills + fixed dummy / collision / repeat cues / early roll / parry-only OK');
