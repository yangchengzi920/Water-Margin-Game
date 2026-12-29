global.window=global;
require('../js/battle.js');
const assert=require('node:assert/strict');
const step=1/120, zero={x:0,z:0,guard:false};
const tick=(g,n,input=zero)=>{for(let i=0;i<Math.round(n/step);i++)g.update(step,input)};
const direct=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
function duel(mode=1) {
 const g=new Battle(()=>{},mode);g.load(2);g.engage();
 const p=g.p,e=g.foes[0]; p.x=0;p.z=1;e.x=0;e.z=-1;
 return [g,p,e];
}
for(let n=0;n<3;n++){
 let [g,p,e]=duel(n);
 e.set('thrust',1);e.t=.50;tick(g,.11,{...zero,guard:true});
 assert.equal(g.stats.deflects,1);assert.equal(p.hp,p.maxhp);assert.ok(e.poise<e.limit);
 [g,p,e]=duel(n);
 e.set('thrust',1);e.t=.2;tick(g,.41,{...zero,guard:true});
 assert.equal(g.stats.deflects,0);assert.equal(p.hp,p.maxhp);assert.ok(g.stamina<100);
 [g,p,e]=duel(n);
 e.set('slam',1);e.t=.5;tick(g,.11,{...zero,guard:true});assert.ok(p.hp<p.maxhp);
 [g,p,e]=duel(n);
 e.set('slam',1);e.t=.5;g.queueAction('dodge');tick(g,.11,{...zero,x:1});
 assert.equal(g.stats.dodges,1);assert.equal(p.hp,p.maxhp);assert.equal(g.focus,77);
 [g,p,e]=duel(n);
 p.hp=48;g.queueAction('heal');tick(g,.65);assert.equal(p.hp,116);assert.equal(g.wine,2);
 [g,p,e]=duel(n);
 p.hp=48;g.queueAction('heal');e.set('thrust',1);e.t=.31;tick(g,.68);assert.ok(p.hp<48);assert.equal(g.wine,3);
 [g,p,e]=duel(n);
 e.poise=40;e.set('sweep',1);e.t=.55;tick(g,.1,{...zero,guard:true});
 assert.equal(e.action,'stunned');assert.equal(g.vulnerable(),e);
 g.queueAction('heavy');tick(g,.9);assert.ok(e.hp<e.maxhp);assert.equal(e.poise,e.limit);assert.equal(p.action,'finisher');assert.ok(p.ifr>0);
 [g,p,e]=duel(n);
 g.focus=100;g.queueAction('skill');tick(g,.99);assert.equal(g.focus,0);assert.equal(g.chain,2);assert.equal(p.hp,p.maxhp);
}
{
 let [g,p,e]=duel(1);
 g.queueAction('heavy');tick(g,.7,{...zero,heavy:true});assert.ok(p.holding&&p.charge>.45);
 tick(g,.5);assert.ok(e.hp<e.maxhp-44);
 [g,p,e]=duel(1);e.set('thrust',1);e.t=.49;tick(g,.13,{...zero,guard:true});
 g.queueAction('heavy');tick(g,.31);assert.equal(p.charge,1);assert.equal(p.counter,0);
 [g,p,e]=duel(1);e.set('guard',.98);g.queueAction('light');tick(g,.33);assert.equal(e.hp,e.maxhp);
 [g,p,e]=duel(1);e.set('guard',.98);g.queueAction('heavy');tick(g,.56);assert.ok(e.hp<e.maxhp);
}
// Strike during the final part of a dodge. The start point must be a real
// threat. Leaving the cone must not lose a perfect dodge, or grant two.
for(let mode=0;mode<3;mode++){
 for(const direction of [{x:1,z:0},{x:-1,z:0},{x:0,z:0}]){
  const [g,p,e]=duel(mode);
  const lead=g.perfectWindow-.01;
  e.set('slam',1);e.t=.6-lead;
  g.queueAction('dodge',direction);
  tick(g,lead+.015);
  assert.equal(g.stats.dodges,1,'perfect sidestep / backstep');
  assert.equal(p.hp,p.maxhp);
  assert.ok(p.counter>0);
  g.defend(e,Battle.attacks.slam);
  assert.equal(g.stats.dodges,1,'one counter per roll');
 }
 {
  const [g,p,e]=duel(mode);
  e.set('slam',1);e.t=.20;g.queueAction('dodge');tick(g,.42);
  assert.equal(g.stats.dodges,0,'early retreat must not be perfect');
  assert.equal(p.counter,0);
 }
 {
  const [g,p,e]=duel(mode);
  p.z=6;e.set('slam',1);e.t=.5;g.queueAction('dodge');tick(g,.12);
  assert.equal(g.stats.dodges,0,'out of range');
  assert.equal(p.hp,p.maxhp);
 }
}
{
 // At point-blank range the boss can step past the original position
 // during a single dodge. The impact still counts as a narrowly avoided hit.
 const [g,p,e]=duel(1);p.z=1.12;e.z=0;
 e.set('slam',Battle.attacks.slam.dur*.74);e.t=.6-.28/e.dur;
 assert.ok(g.threatened(e,Battle.attacks.slam));
 g.queueAction('dodge',{x:1,z:0});tick(g,.30);
 assert.ok(!g.threatened(e,Battle.attacks.slam,p.dodgeFrom));
 assert.equal(g.stats.dodges,1,'sidestep past lunging boss');
}
{
 const [g,p,e]=duel();e.set('slam',1);e.t=.58;tick(g,.04);
 g.queueAction('dodge');tick(g,.08);
 assert.ok(p.hp<p.maxhp);assert.equal(g.stats.dodges,0,'late dodge cannot erase damage');
 const oldZ=e.z;e.push(Math.PI,6);tick(g,.03);
 assert.ok(e.z<oldZ,'story enemies can still be displaced');
}
console.log('3x mechanic tests + counter / guard / hold / dodge timing OK');
function trial(cp,mode,style,period=.18,draw=false){
 const counts={},log=[];
 const g=new Battle((id,actor,data)=>{
  counts[id]=(counts[id]||0)+1;
  if(draw&&['warn','cut','parry','heal','hurt','rage','perfect','shatter','fall','skill','finisher'].includes(id))log.push([g.time.toFixed(2),id,actor.kind,actor.hp,actor.action,g.p.action,g.stamina.toFixed(1),data?.amount].join(' '));
 },mode);g.load(cp);if(cp)g.engage();
 if (process.env.HP) {
  const [thug,guard,rogue,lu]=process.env.HP.split(',').map(Number);
  for(const e of g.foes)e.maxhp=e.hp=({thug,guard,rogue,lu})[e.kind]||e.maxhp;
 }
 let p=g.p,next=0;
 for(let i=0;i<120/step;i++){
  if(g.cleared||!p.alive)break;
  const inp={...zero};
  const dst=g.closest(),d=Battle.dist(p,dst);
  const dir=direct(p,dst);
  function run(yaw){ inp.x=Math.sin(yaw);inp.z=Math.cos(yaw); }
  const near=g.foes.filter(e=>e.alive&&Battle.attacks[e.action]&&!e.hit).sort((a,b)=>(.6-a.t)*a.dur-(.6-b.t)*b.dur);
  const sr=near[0],eta=sr?(.6-sr.t)*sr.dur:9;
  const action=id=>{g.queueAction(id);next=g.time+period};
  if(!g.fighting) {
    inp.z=-1;
  } else if (style.startsWith('naive')){
    if(d>1.9)run(dir);
    if(d<4.25&&g.time>=next)action(style==='naiveH'?'heavy':'light');
  } else if(style==='wine'){
    if(d>1.9)run(dir);
    if(g.time>=next) {
      if(p.hp<84&&g.wine&&p.action==='idle')action('heal');
      else if (d<4.1)action(g.focus===100?'skill':g.vulnerable()?'heavy':'light');
    }
  } else {
    if(d>2.5)run(dir);
    if(eta<.12&&eta>0){
      if(sr.action==='slam'||(style==='dodge')){
        run(dir+Math.PI/2);
        if(p.action!=='dodge')g.queueAction('dodge');
      } else inp.guard=true;
    } else if(eta>.36&&g.time>=next) {
      if(g.vulnerable())action('heavy');
      else if(p.hp<77&&g.wine&&eta>1.2&&p.action==='idle')action('heal');
      else if(g.focus>=100&&d<4.3)action('skill');
      else if(d<3.6&&eta>.46&&g.stamina>24&&style!=='onlyparry')action('light');
    }
  }
  g.update(step,inp);
 }
 if(draw)console.log(log.join('\n'));
 return {cp,mode,style,seconds:g.time.toFixed(1),hp:p.hp,wine:g.wine,left:g.living.map(e=>e.hp).join('/')||'-',hurt:counts.hurt??0,shots:counts.warn??0,parry:g.stats.deflects,evade:g.stats.dodges,fin:counts.finisher??0,rage:counts.rage??0,win:g.cleared};
}
if(process.argv[2]){
 const [cp,mode,style,period]=process.argv.slice(2);
 console.log(trial(+cp,+mode,style,+period||.18,true));
} else {
 if(!process.env.SHORT)for(let mode=0;mode<3;mode++) {
 let rows=[];
 for(let cp=0;cp<3;cp++)for(let style of ['naiveL','naiveH','wine','skill','dodge','onlyparry'])rows.push(trial(cp,mode,style));
 console.table(rows);
 }
 for(let mode=0;mode<3;mode++){
  const rows=[];
  for(let cp=0;cp<3;cp++)for(let style of ['naiveL','naiveH','wine','skill','onlyparry']) {
   const runs=Array.from({length:17},(_,i)=>trial(cp,mode,style,.12+i*.021));
   rows.push({mode,cp,style,victories:runs.filter(r=>r.win).length+'/17',medianHP:runs.map(r=>r.hp).sort((a,b)=>a-b)[8],medianSeconds:runs.map(r=>+r.seconds).sort((a,b)=>a-b)[8]});
  }
  if(process.env.SHORT) console.log('mode',mode,rows.map(r=>[r.cp,r.style,r.victories,r.medianHP,r.medianSeconds].join(' ')).join('\n'));else console.table(rows);
 }
}
