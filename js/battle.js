/* Fixed-step combat simulation. Units are metres, radians and seconds.
   The rendering layer only consumes state and instantaneous battle events. */
(function(){
'use strict';
const {sin,cos,PI,hypot,max,min,abs,atan2}=Math;
const clamp=(x,a,b)=>max(a,min(b,x)), dist=(a,b)=>hypot(a.x-b.x,a.z-b.z),
      toward=(a,b)=>atan2(b.x-a.x,b.z-a.z),
      wrap=v=>atan2(sin(v),cos(v)),
      face=(a,yaw,k)=>a.yaw+=wrap(yaw-a.yaw)*min(1,k);
const actors={
 lin:['林冲',150,100,0],thug:['纵火贼',80,60,13],
 rogue:['富安',184,78,16],guard:['差拨',235,88,19],lu:['陆谦',800,128,25]
};
const attacks={
 thrust:{length:2.15,advance:1.60,arc:.84,dur:1.18,power:1,poise:22},
 sweep:{length:2.36,advance:.95,arc:1.69,dur:1.43,power:1.12,poise:30},
 slam:{length:2.32,advance:1.55,arc:1.01,dur:1.63,power:1.42,poise:60}
};
class Fighter{
 constructor(kind,x,z,yaw,id){
  const [name,hp,poise,power]=actors[kind];
  Object.assign(this,{kind,x,z,yaw,id,name,hp,maxhp:hp,poise,limit:poise,power,alive:true,
   run:0,phase:0,combo:0,side:1,cd:0,ifr:0,flash:0,tick:0,hit:0,guardAge:1,poiseWait:0,
   guardHits:0,charge:0,counter:0,series:0,kx:0,kz:0,pattern:0,enraged:false,deathAge:0,passive:false,wind:0});
  this.set('idle');
 }
 set(action,dur=1){if(action!=='heavy'){this.charge=0;this.holding=false}this.action=action;this.t=0;this.dur=dur;this.hit=0;this.sound=false}
 step(dt){
  this.ifr=max(0,this.ifr-dt);this.cd=max(0,this.cd-dt);this.flash=max(0,this.flash-dt);
  this.run*=Math.exp(-12*dt);this.tick+=dt;
  this.x+=this.kx*dt;this.z+=this.kz*dt;let loss=Math.exp(-13*dt);this.kx*=loss;this.kz*=loss;
  this.t=min(1,this.t+dt/this.dur);
  if(!this.alive)this.deathAge+=dt;
  if(this.kind!=='lin'&&this.action!=='stunned'){
   this.poiseWait-=dt;if(this.poiseWait<0)this.poise=min(this.limit,this.poise+dt*6);
  }
 }
 move(x,z,speed,dt){
  this.x+=x*speed*dt;this.z+=z*speed*dt;this.travel=wrap(atan2(x,z)-this.yaw);
  this.run=min(1,this.run+dt*21);this.phase+=dt*(3.1+speed*1.89);
 }
 push(yaw,speed){
  if(this.anchored)return;
  this.kx=sin(yaw)*speed;this.kz=cos(yaw)*speed
 }
}
class Battle{
 constructor(emit,mode=1){this.emit=emit;this.mode=mode;this.serial=0;this.time=0;
  this.stats={kills:0,deflects:0,dodges:0,combo:0,falls:0,elapsed:0};
  this.load(0);
 }
 load(cp){
  this.cp=cp;this.p=new Fighter('lin',0,[36,9,5.4][cp],PI,this.serial++);
  this.foes=[];this.chain=0;this.chainT=0;this.focus=cp===0?35:55;this.stamina=100;this.wine=3;
  this.nextGuard=0;this.parryWindow=0;this.regen=0;this.lastLight=0;this.queue=null;this.lock=null;
  this.dodgePerfect=false;this.aggression=0;this.over=0;this.fighting=false;this.cleared=false;
  this.zone=cp;this.p.counter=0;this.stats.kills=[0,2,4][cp];
  this.spawn(cp);this.guardWas=false;this.guardBuffer=0;
 }
 spawn(cp){
  const add=(k,x,z,wait,s)=>{let a=new Fighter(k,x,z,0,this.serial++);a.cd=wait;a.side=s;this.foes.push(a);return a};
  if(cp===0){add('thug',-1.65,22.3,.5,-1);add('thug',2.27,20.6,1.55,1)}
  if(cp===1){add('guard',-2.55,-1,.6,-1);add('rogue',2.72,.2,1.52,1);add('lu',0,-7.7,1.12,1).passive=true}
  if(cp===2){const lu=add('lu',0,-4.65,.85,1);if(this.mode===0)lu.hp=lu.maxhp=650}
 }
 get living(){return this.foes.filter(a=>a.alive&&!a.passive)}
 // In seconds, shared by simulation and HUD. The tail of a roll can still
 // avoid damage without earning a perfect counter.
 get perfectWindow(){return [.32,.29,.25][this.mode]}
 get parryDuration(){return [.29,.205,.158][this.mode]}
 engage(){this.fighting=true;this.cleared=false;this.lock=this.closest(16);this.aggression=.2}
 closest(limit=Infinity,skip=null){
  let best=null;
  for(let a of this.foes){if(a===skip||!a.alive||a.passive)continue;let d=dist(a,this.p);if(d<limit){best=a;limit=d}}
  return best;
 }
 vulnerable(){return this.foes.find(e=>e.alive&&!e.passive&&e.action==='stunned'&&dist(this.p,e)<3.75)}
 queueAction(id,direction){this.queue={id,direction,until:this.time+(id==='dodge'?.21:.33)}}
 signal(msg){this.emit('signal',this.p,msg)}
 gain(n){this.focus=clamp(this.focus+n,0,100)}
 spend(n){this.stamina=max(0,this.stamina-n);this.regen=.48}
 use(id,ix,iz){
  const p=this.p,a=p.action,busy=a!=='idle'&&a!=='guard';
  const cancel=(a==='light'&&p.t>(id==='dodge'?.43:.51))||(a==='heavy'&&(p.t>.68||p.holding&&id==='dodge'))||(a==='parry'&&p.t>.27);
  if(busy&&!cancel)return false;
  if(id==='dodge'){
   if(this.stamina<19)return false;
   this.spend(19);p.set('dodge',.5);p.ifr=.335;this.dodgePerfect=false;
   // A lunging opponent can pass through the original position before
   // impact. Remember who was already threatening us at the roll's start.
   const threats=this.living.filter(e=>!e.hit&&attacks[e.action]&&this.threatened(e,attacks[e.action]));
   p.dodgeFrom={x:p.x,z:p.z,threats};
   const dir=this.queue?.direction;
   if(dir&&hypot(dir.x,dir.z)>.1){ix=dir.x;iz=dir.z}
   p.roll=hypot(ix,iz)>.1?atan2(ix,iz):p.yaw+PI;
   p.side=sin(p.roll-p.yaw)<0?-1:1;this.emit('dash',p);return true;
  }
  if(busy&&a!=='parry'&&id!=='light'&&id!=='heavy'&&id!=='skill')return false;
  if(id==='heal'){
   if(!this.wine||p.hp>=p.maxhp){this.emit('hint',p,!this.wine?'酒已尽':'气血充盈');return true}
   p.set('heal',1);return true;
  }
  if(id==='skill'&&this.focus<99.9){this.emit('hint',p,'枪势未满　·　命中或弹反可蓄势');return true}
  let target=this.vulnerable();
  if(target&&(id==='finish'||id==='heavy')){
   p.yaw=toward(p,target);p.victim=target;p.set('finisher',1.08);p.ifr=1.12;
   target.set('stunned',1.05);this.emit('finisher',p);return true;
  }
  if(id==='finish')return true;
  if(!['light','heavy','skill'].includes(id))return true;
  if(a==='light'&&p.combo===2&&p.t<.8)return false;
  let cost={light:8,heavy:21,skill:0}[id];if(this.stamina<cost)return false;
  let t=(this.lock&&dist(p,this.lock)<5.5)?this.lock:this.closest(4.7);
  if(t)p.yaw=toward(p,t);else if(hypot(ix,iz)>.2)p.yaw=atan2(ix,iz);
  p.victim=t;this.spend(cost);
  if(id==='light'){
   p.combo=this.lastLight>this.time?(p.combo+1)%3:0;
   this.lastLight=this.time+.97;p.set('light',[.51,.55,.67][p.combo]);
  }else if(id==='heavy'){p.set('heavy',.90);p.charge=0;p.holding=false;p.released=false;this.lastLight=0;
   if(p.counter>0){p.charge=1;p.counter=0;p.released=true;p.t=.27;this.signal('借 力');this.emit('counter',p)}}
  else{this.focus=0;p.set('skill',1.18);p.ifr=1.03;this.emit('skill',p);this.signal('回马枪')}
  return true;
 }
 hurt(a,amount,poise,src,force=0,critical=false){
  if(!a.alive)return;
  const player=a===this.p,broken=a.action==='stunned';
  amount=Math.round(amount*(player?[.57,1,1.24][this.mode]:[1.28,1,.91][this.mode]));
  a.hp=max(0,a.hp-amount);a.flash=.17;
  this.emit(player?'hurt':'cut',a,{amount,critical,src});
  if(!player){
   this.chainT=2.4;this.chain++;this.stats.combo=max(this.stats.combo,this.chain);
   if(this.p.action!=='skill')this.gain(critical?11:7);
   if(!broken)this.crack(a,poise);
  }
  if(a.hp<=0){
   a.alive=false;a.set('dead',.92);a.push(toward(src,a),6);this.emit('fall',a);
   if(!player){this.stats.kills++;this.gain(10);if(this.lock===a)this.lock=this.closest(15)}
   else{this.chain=0;this.lock=null;this.queue=null}
   return;
  }
  if(a.action==='stunned'&&!critical)return;
  const armored=!player&&(a.action==='roar'||(attacks[a.action]&&(a.kind==='lu'||a.t>.33||a.action==='slam')));
  if(!armored)a.push(toward(src,a),force);
  if(player){this.chain=0;a.ifr=.56;a.set('hurt',.36)}
  else if(a.action!=='stunned'&&!armored&&(critical||a.kind==='thug'||a.kind==='rogue')){
   a.set('hurt',.29);a.cd=max(a.cd,.19);
  }
 }
 crack(a,n){
  a.poise=max(0,a.poise-n);a.poiseWait=2.4;
  if(a.poise<=0&&a.hp>0){
   a.set('stunned',3.1);this.emit('shatter',a);this.signal('破 势');
  }
 }
 strike(p){
  const id=p.action,heavy=id==='heavy',skill=id==='skill',fin=id==='finisher',last=p.combo===2;
  const power=heavy?p.charge:0;
  const range=skill?4.19:fin?4:heavy?3.38+power*.52:last?3.16:2.94;
  const arc=skill?PI:heavy?1.08:last?.93:1.38;
  const atk=fin?99:skill?40:heavy?34+power*38:last?24:16;
  const balance=fin?0:skill?35:heavy?33+power*29:last?21:12;
  for(const a of this.foes){
   if(!a.alive||a.passive||dist(a,p)>range||fin&&p.victim!==a)continue;
   if(abs(wrap(toward(p,a)-p.yaw))>arc&&dist(p,a)>.82)continue;
   if(a.action==='guard'&&a.kind==='lu'){
    if(!heavy&&!skill&&!fin){
     this.emit('block',a);p.push(toward(a,p),5);a.cd=.07;a.t=.87;this.crack(a,8);
     if(a.action!=='stunned')this.emit('hint',a,'陆谦架刀　·　重击可破',1.5);
     continue;
    }
    this.emit('shatter',a);this.signal('破 招');this.crack(a,25);
   }
   this.hurt(a,atk,balance,p,heavy||fin?9:3.5,heavy||skill||fin||last);
   if(a.kind==='lu'&&a.alive&&this.mode>0&&id==='light'){
    a.guardHits++;
    if(a.guardHits>=3&&!attacks[a.action]&&a.action!=='stunned'&&a.action!=='roar'){
      a.set('guard',.96);a.guardHits=0;a.cd=1;this.emit('stance',a);
    }
   }else if(heavy||skill)a.guardHits=0;
   if(fin&&a.alive){a.poise=a.limit;a.set('hurt',.72);a.cd=.9}
  }
 }
 threatened(e,move,q=this.p){
  return dist(q,e)<=move.length+(e.kind==='lu'?.47:.18)&&abs(wrap(toward(e,q)-e.yaw))<=move.arc;
 }
 defend(e,move){
  const p=this.p,unblock=e.action==='slam';
  const perfect=p.action==='dodge'&&!this.dodgePerfect&&p.t*p.dur<=this.perfectWindow;
  // A successful sidestep leaves the cone before the damage frame. Test its
  // starting position only to award the dodge, never to apply damage.
  if(!p.alive)return;
  if(!this.threatened(e,move)){
   const from=p.dodgeFrom;
   if(!perfect||!from||!(from.threats.includes(e)||this.threatened(e,move,from)))return;
  }
  if(p.ifr>0){
   if(perfect){
    this.dodgePerfect=true;p.counter=.97;this.stats.dodges++;this.gain(22);this.stamina=min(100,this.stamina+14);
    this.signal('惊 鸿');this.emit('perfect',p);
   }
   return;
  }
  if((p.action==='guard'||p.action==='parry')&&!unblock&&abs(wrap(toward(p,e)-p.yaw))<2.25){
   if(this.parryWindow>0){
    p.set('parry',.44);p.counter=.94;p.ifr=.33;this.stats.deflects++;this.gain(29);
    this.stamina=min(100,this.stamina+20);e.set('hurt',.72);e.cd=1.08;e.push(toward(p,e),5);
    this.crack(e,e.kind==='lu'?58:71);this.emit('parry',e);
    if(e.action!=='stunned')this.signal('弹 反');return;
   }
   if(this.stamina>=move.poise){
    this.spend(move.poise);this.emit('block',p);p.push(toward(e,p),5.5);this.gain(4);return;
   }
   this.stamina=0;this.regen=.84;this.signal('失 守');
  }
  this.hurt(p,e.power*move.power*(e.enraged?1.09:1),0,e,unblock?13:7);
 }
 player(dt,input){
  const p=this.p;
  let {x:ix,z:iz,guard}=input;
  if(this.lock&&(!this.lock.alive||this.lock.passive||dist(this.lock,p)>19))this.lock=null;
  p.counter=max(0,p.counter-dt);this.regen-=dt;this.parryWindow-=dt;this.nextGuard-=dt;this.chainT-=dt;
  if(this.chainT<=0)this.chain=0;
  if(this.regen<=0)this.stamina=min(100,this.stamina+dt*(p.action==='guard'?14:29));
  if(p.t>=1&&p.action!=='idle'&&p.action!=='guard')p.set('idle');
  if(guard&&!this.guardWas&&['light','heavy'].includes(this.queue?.id))this.queue=null;
  if(this.queue&&(this.time>this.queue.until||this.use(this.queue.id,ix,iz)))this.queue=null;
  if(guard&&!this.guardWas)this.guardBuffer=.115;
  this.guardBuffer-=dt;
  if(this.guardBuffer>0&&this.nextGuard<=0&&(p.action==='idle'||p.action==='guard'||(p.action==='light'&&p.t>.5))){
   this.guardBuffer=0;
   this.parryWindow=this.parryDuration;this.nextGuard=.41;p.set('guard');
  }
  this.guardWas=guard;
  if(p.action==='idle'&&guard)p.set('guard');
  if(p.action==='guard'&&!guard&&this.parryWindow<=0)p.set('idle');
  if(p.action==='idle'||p.action==='guard'){
   const walk=hypot(ix,iz)>.1,look=this.lock||(guard?this.closest(5):null);
   if(look)face(p,toward(p,look),dt*21);else if(walk)face(p,atan2(ix,iz),dt*16);
   if(walk){
    const old=p.phase;
    p.move(ix,iz,guard?2.1:input.sprint&&!this.lock?6.9:this.lock?4.15:5.18,dt);
    if(Math.floor(old/PI)!==Math.floor(p.phase/PI))this.emit('step',p);
   }
  }else if(p.action==='dodge'){
   const s=dt*11.4*(1-p.t**1.4);p.x+=sin(p.roll)*s;p.z+=cos(p.roll)*s;
  }else if(p.action==='heal'){
   if(!p.hit&&p.t>.56){p.hit++;this.wine--;p.hp=min(p.maxhp,p.hp+68);this.emit('heal',p)}
  }else if(['light','heavy','skill','finisher'].includes(p.action)){
   const a=p.action,t=p.victim,f=a==='light'?.44:a==='heavy'?.56:a==='skill'?.35:.54;
   if(t&&t.alive&&p.t<f*.84)face(p,toward(p,t),dt*16);
   if(a==='heavy'&&p.t>=.306&&!p.released){
    if(input.heavy&&p.charge<1){
      p.t=.305;p.holding=true;
      if(!p.charge)this.emit('windup',p);
      p.charge=min(1,p.charge+dt*1.39);this.regen=.34;
      if(p.charge===1){this.signal('破 阵');this.emit('counter',p)}
      return;
    }
    p.released=true;p.holding=false;
   }
   if(p.t<f+.08&&(!t||dist(t,p)>1.56)){
    const s=dt*(a==='finisher'?5:a==='heavy'?3.75+6.4*p.charge:3.28);p.x+=sin(p.yaw)*s;p.z+=cos(p.yaw)*s;
   }
   if(!p.sound&&p.t>f-.2){p.sound=true;this.emit(a==='heavy'?'heavy':a==='light'&&p.combo===2?'thrust':'swipe',p)}
   if(!p.hit&&p.t>=f||p.hit===1&&a==='skill'&&p.t>=.65){p.hit++;this.strike(p)}
  }
 }
 enemy(a,dt){
  const p=this.p,d=dist(a,p),boss=a.kind==='lu';
  if(a.passive||!this.fighting||!p.alive)return;
  if(a.t>=1&&a.action!=='idle'){
   if(a.action==='stunned'){a.poise=a.limit;a.cd=.48;a.series=0}
   a.set('idle');
  }
  if(a.action==='guard'){face(a,toward(a,p),dt*14);return}
  if(a.action==='idle'){
   if(boss&&a.hp<=a.maxhp*.52&&!a.enraged){a.enraged=true;a.set('roar',1.3);a.cd=1.4;this.emit('rage',a);return}
   face(a,toward(a,p),dt*12);
   const seq=boss?(a.enraged?['thrust','sweep','slam','thrust','slam']:['sweep','thrust','sweep','slam']):
     a.kind==='guard'?['sweep','slam','thrust']:['thrust','sweep','thrust'];
   const atk=seq[a.pattern%seq.length],range=(atk==='sweep'?2.7:3.28)+(boss?.38:0);
   if(d<range&&a.cd<=0&&this.aggression<=0){
    a.pattern++;a.series=0;a.set(atk,attacks[atk].dur*(a.enraged?.74:boss?.9:a.kind==='rogue'?.94:1.07)*(this.mode===0?1.14:1));
    a.yaw=toward(a,p);this.aggression=boss?.22:1.09;
    a.cd=a.dur+(boss?(a.enraged?.12:.48):a.kind==='thug'?1.45:.86);
    this.emit('warn',a);return;
   }
   let f=d>range-.15?1:d<1.62?-.55:0;
   let k=(f===1?.11:.65)*a.side;if(d>6)k=0;
   let speed=boss?(a.enraged?4.2:3.6):a.kind==='thug'?2.53:a.kind==='rogue'?3.4:2.55;
   if(d>0)a.move((p.x-a.x)*f/d+(p.z-a.z)*k/d,(p.z-a.z)*f/d-(p.x-a.x)*k/d,speed*(f===1?1:.64),dt);
  }else if(attacks[a.action]){
   let m=attacks[a.action];
   if(a.t<.38)face(a,toward(a,p),dt*6.9);
   if(a.t>.36&&a.t<.61&&d>1.28){
    let s=m.advance*dt/(a.dur*.25);a.x+=sin(a.yaw)*s;a.z+=cos(a.yaw)*s;
   }
   if(boss&&a.enraged&&this.mode>0&&a.action==='thrust'&&a.t>=.79&&a.hit&&a.series===0&&d<3.8){
    a.set('sweep',this.mode===1?.9:.82);a.yaw=toward(a,p);a.cd=a.dur+.48;a.series=1;this.emit('warn',a);return;
   }
   if(a.t>.44&&!a.sound){a.sound=true;this.emit(a.action==='slam'?'heavy':a.action==='thrust'?'thrust':'swipe',a)}
   if(a.t>=.60&&!a.hit){a.hit=1;if(a.action==='slam')this.emit('smash',a);this.defend(a,m)}
  }
 }
 constrain(a){
  if(this.zone===0){
   a.z=clamp(a.z,this.cleared?7.5:13.8,38.75);
   let w=a.z<15.9?4.65:6.5;a.x=clamp(a.x,-w,w);
  }else{
   let d=hypot(a.x,a.z);if(d>11.14){a.x*=11.14/d;a.z*=11.14/d}
  }
 }
 update(dt,input){
  this.time+=dt;this.stats.elapsed+=dt;this.aggression-=dt;
  const p=this.p;p.step(dt);if(p.alive)this.player(dt,input);
  for(let a of this.foes){a.step(dt);if(a.alive)this.enemy(a,dt)}
  const all=[p,...this.foes].filter(x=>x.alive);
  for(let i=0;i<all.length;i++){
   let a=all[i];
   for(let j=i+1;j<all.length;j++){
    let b=all[j],d=dist(a,b);
    if(d>=1.12)continue;
    // The training partner is a solid obstacle, even on a forward roll.
    // Move only the player. At coincident centres use the dummy's facing.
    if(b.anchored){
     const x=d?(a.x-b.x)/d:sin(b.yaw),z=d?(a.z-b.z)/d:cos(b.yaw);
     a.x=b.x+1.12*x;a.z=b.z+1.12*z;
     continue;
    }
    if(!d||a.action==='dodge')continue;
    let dx=(a.x-b.x)*.5*(1.12-d)/d,dz=(a.z-b.z)*.5*(1.12-d)/d;
    a.x+=dx;b.x-=dx;a.z+=dz;b.z-=dz;
   }
   this.constrain(a);
  }
  if(this.cp===0&&!this.fighting&&!this.cleared&&p.z<31)this.engage();
  if(this.fighting&&this.living.length===0){this.fighting=false;this.cleared=true;this.lock=null}
 }
}
Battle.attacks=attacks;Battle.dist=dist;Battle.wrap=wrap;
window.Battle=Battle;
})();
