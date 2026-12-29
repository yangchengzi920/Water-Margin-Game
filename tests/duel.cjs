// Run with node tests/duel.cjs. Durations below use the 120 Hz simulation
// clock, excluding the renderer's hit stops, slow motion and end screen.
'use strict';
const assert=require('node:assert/strict');
global.window=global;
require('../demo/duel.js');

const step=1/120,neutral={x:0,z:0,guard:false};
const distance=g=>Math.hypot(g.p.x-g.b.x,g.p.z-g.b.z);
const frames=(g,n,input=neutral)=>{for(let i=0;i<n;i++)g.tick(step,input)};
function game(){
 const events=[];
 const g=new Duel(id=>events.push({id,t:g.time,hp:g.b.hp,duration:g.b.dur}));
 g.events=events;
 return g;
}
// Isolate one contact in an otherwise quiet arena. Movement, attack release,
// collision, timing and all damage still go through the normal tick loop.
function contact(move,gap=.12,d=2.25){
 const g=game();
 Object.assign(g.p,{x:0,z:d,yaw:Math.PI});
 Object.assign(g.b,{x:0,z:0,yaw:0});
 g.cd=10;
 if(move){
  const heavy=move==='heavy',dur=heavy?1.85:1.43;
  Object.assign(g.b,{state:move,dur,age:(heavy?.65:.58)*dur-gap});
 }
 return g;
}
const count=(g,id)=>g.events.filter(e=>e.id===id).length;
for(const side of [-1,0,1]){
 const g=contact('heavy',.26,3.95);
 g.command('dodge',side,0);frames(g,34);
 assert.ok(distance(g)>4.1,'evaded before impact');
 assert.ok(side?side*g.p.x>1:g.p.z>5,'side roll or default backstep');
 assert.equal(g.stats.dodge,1);assert.equal(g.p.hp,g.p.full);
 assert.ok(g.riposte>0);assert.equal(count(g,'perfect'),1);
 frames(g,60);assert.equal(count(g,'perfect'),1,'no repeated reward');
}
for(const [gap,d] of [[.32,2.25],[.15,5]]){
 const g=contact('heavy',gap,d);g.command('dodge',1,0);frames(g,55);
 assert.equal(g.p.hp,g.p.full);assert.equal(g.stats.dodge,0,'early or out-of-range roll');
 assert.equal(g.riposte,0);
}
{
 // One press on the perfect-dodge flash must survive the remaining roll.
 const g=contact('heavy');g.command('dodge',1,0);frames(g,15);
 assert.equal(g.stats.dodge,1);assert.equal(g.p.state,'dodge');
 g.command('heavy');frames(g,115);
 assert.equal(count(g,'critical'),1,'buffer the immediate heavy counter');
 assert.equal(g.riposte,0);assert.equal(g.b.full-g.b.hp,92);
}
{
 // A killing blow can also break stance. Its meter must never go negative.
 const g=contact();g.jade=1;g.b.hp=1;
 g.command('attack');frames(g,48);
 assert.equal(g.done,'won');assert.ok(g.jade>=0);
}
{
 const g=contact('attack');g.command('guard');frames(g,18);
 assert.equal(g.stats.parry,1);assert.equal(g.p.hp,g.p.full);
 assert.ok(g.riposte>0);assert.equal(count(g,'parry'),1);
 const before=g.b.hp;g.command('heavy');frames(g,1);
 assert.equal(g.p.power,true);assert.equal(g.riposte,0,'counter consumed once');
 frames(g,48);assert.equal(count(g,'critical'),1);assert.ok(before-g.b.hp>=92);
}
{
 const early=contact('attack',.33);early.command('guard');frames(early,44,{...neutral,guard:true});
 assert.equal(count(early,'block'),1);assert.equal(early.stats.parry,0);
 assert.equal(early.p.hp,early.p.full);assert.ok(early.stamina<100);
 const g=contact('heavy');g.command('guard');frames(g,22,{...neutral,guard:true});
 assert.equal(count(g,'quake'),1);assert.equal(g.stats.parry,0);
 assert.equal(count(g,'block'),0);assert.equal(g.p.hp,g.p.full-39,'heavy breaks through guard');
 frames(g,70);g.command('heal');frames(g,80);
 assert.equal(g.wine,1);assert.equal(g.p.hp,g.p.full);assert.equal(count(g,'cured'),1);
}
{
 const g=contact();
 for(const [i,dmg] of [18,21,27].entries()){
  const before=g.b.hp;g.command('attack');frames(g,50);
  assert.equal(g.chain,i);assert.equal(before-g.b.hp,dmg);
 }
 frames(g,105);g.command('attack');frames(g,50);
 assert.equal(g.chain,0,'late tap starts a new chain');assert.equal(count(g,'cut'),4);
}

{
 const g=contact();g.command('heavy');frames(g,116);
 g.command('attack');frames(g,22);
 assert.equal(g.chain,0,'light attack after a heavy must start a fresh combo');
}

// No state patches for the complete encounters. The counter player responds
// once per tell, waits for recovery, and uses only the offered heavy attacks.
function simulate(strategy){
 const g=game();
 for(let i=0;i<120*75&&!g.done;i++){
  const {p,b}=g;
  if(strategy==='counter'){
   const heavy=b.state==='heavy',eta=b.dur*(heavy?.65:.58)-b.age;
   const incoming=(heavy||b.state==='attack')&&!b.hit&&eta>0&&eta<=.125;
   if(incoming&&p.state!=='dodge'&&p.state!=='guard'){
    if(heavy)g.command('dodge',p.z-b.z,b.x-p.x);
    else g.command('guard');
   }else if(g.riposte>0&&['idle','guard','run'].includes(p.state))g.command('heavy');
  }else if(strategy!=='idle'&&i%24===0)g.command(strategy);
  g.tick(step,neutral);
  for(const f of [p,b]){
   assert.ok(Math.hypot(f.x,f.z)<=6.350001,'inside arena');
   assert.ok(f.hp>=0&&f.hp<=f.full,'bounded health');
  }
  assert.ok(g.stamina>=0&&g.stamina<=100);assert.ok(g.jade>=0&&g.jade<=100);
 }
 assert.ok(g.done,'encounter must reach a result');
 const won=g.done==='won',fallen=won?g.b:g.p;
 assert.equal(fallen.state,'death');assert.equal(fallen.hp,0);
 assert.equal(count(g,'victory'),Number(won));assert.equal(count(g,'defeat'),Number(!won));
 const end={strategy,seconds:+g.time.toFixed(2),result:g.done,hp:g.p.hp,boss:g.b.hp,...g.stats};
 const time=g.time,n=g.events.length;
 g.command('attack');frames(g,240);
 assert.equal(g.time,time);assert.equal(g.events.length,n);assert.equal(fallen.state,'death');
 assert.equal(g.done,end.result);
 return {g,end};
}
const idle=simulate('idle'),win=simulate('counter');
assert.equal(idle.g.done,'lost');assert.equal(idle.g.b.hp,idle.g.b.full);
assert.equal(win.g.done,'won');assert.ok(win.g.stats.parry&&win.g.stats.dodge&&win.g.stats.breaks);
assert.equal(count(win.g,'rage'),1);
const events=win.g.events,phase=events.find(e=>e.id==='rage');
assert.ok(phase.hp>0&&phase.hp<=win.g.b.full*.48);
const first=events.find(e=>e.id==='warn'),second=events.find(e=>e.id==='warn'&&e.t>phase.t);
assert.ok(first.t<phase.t&&second.duration<first.duration,'faster phase two');
assert.deepEqual(simulate('counter').g.events,events,'same input produces the same encounter');
win.g.reset();assert.equal(win.g.time,0);assert.equal(win.g.done,null);assert.equal(win.g.rage,false);
assert.deepEqual(win.g.stats,{parry:0,dodge:0,breaks:0});assert.equal(win.g.b.hp,win.g.b.full);
console.table([idle.end,simulate('attack').end,simulate('heavy').end,win.end]);
console.log('120 Hz duel OK. Phase two at '+phase.t.toFixed(2)+' simulation seconds.');
