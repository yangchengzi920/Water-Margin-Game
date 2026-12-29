// Deterministic 120 Hz encounter. Timings are matched to the blade contacts in figures.js.
(function(){
'use strict';
const {min,max,atan2,sin,cos,hypot,PI}=Math;
const dist=(u,v)=>hypot(u.x-v.x,u.z-v.z);
const angle=(u,v)=>atan2(v.x-u.x,v.z-u.z);
const wrap=a=>atan2(sin(a),cos(a));
function fighter(x,z,yaw,hp){
 return {x,z,yaw,state:'idle',age:0,dur:1,hp,full:hp,hit:false,iframe:0,runAngle:0};
}
function set(f,state,dur=1){
 f.state=state;f.age=0;f.dur=dur;f.hit=f.sounded=false;
}
function advance(f,a,d){
 f.x+=sin(a)*d;f.z+=cos(a)*d;
 const side=hypot(f.x,f.z);
 if(side>6.35){f.x*=6.35/side;f.z*=6.35/side}
}
const free=a=>['idle','run','guard'].includes(a.state);
class Duel{
 constructor(send=()=>{}){this.send=send;this.reset()}
 reset(){
  this.p=fighter(-.85,3.12,Math.PI,125);this.b=fighter(.72,-2.76,0,925);
  this.p.yaw=angle(this.p,this.b);this.b.yaw=angle(this.b,this.p);
  this.time=0;this.cd=.94;this.tempo=0;this.stamina=100;this.jade=100;this.wine=2;
  this.chain=0;this.last=-5;this.riposte=0;this.parry=0;this.guardCD=0;this.rage=false;
  this.roll=null;this.done=null;this.queue=null;this.stats={parry:0,dodge:0,breaks:0};
 }
 command(id,dx=0,dz=0){
  if(this.done)return;
  const counter=id==='heavy'&&this.riposte>0&&this.p.state==='dodge';
  const window=counter?max(.26,this.p.dur-this.p.age+.08):id==='dodge'?.19:.26;
  this.queue={id,dx,dz,expiry:this.time+window}
 }
 perform(a){
  const p=this.p,b=this.b,action=a.id;
  const cancel=p.state==='attack'&&p.age/p.dur>(action==='dodge'?.45:.73)||p.state==='heavy'&&p.age/p.dur>.81;
  if(!free(p)&&!cancel)return;
  const cost={attack:10,heavy:24,dodge:18,guard:0,heal:0}[action];
  if(this.stamina<cost)return;
  if(action==='guard'&&this.guardCD>0)return;
  this.queue=null;
  if(action==='heal'){
   if(!this.wine||p.hp===p.full)return;
   this.wine--;set(p,'heal',.93);this.send('heal');return;
  }
  this.stamina-=cost;p.yaw=angle(p,b);
  if(action==='dodge'){
   this.roll={x:p.x,z:p.z,yaw:hypot(a.dx,a.dz)>.12?atan2(a.dx,a.dz):p.yaw+PI};
   set(p,'dodge',.54);p.iframe=.36;this.send('dash');return;
  }
  if(action==='guard'){
   this.parry=.21;this.guardCD=.48;set(p,'guard');return;
  }
  this.chain=action==='attack'&&this.time-this.last<.78?(this.chain+1)%3:0;
  this.last=action==='attack'?this.time:-5;
  p.power=action==='heavy'&&this.riposte>0;
  if(p.power)this.riposte=0;
  set(p,action,action==='heavy'?(p.power?.52:.94):this.chain===2?.57:.435);
 }
 damage(amount){
  const b=this.b,p=this.p;
  b.hp=max(0,b.hp-amount);
  if(!b.hp){set(b,'death',1.8);this.done='won';this.send('victory');return}
  if(!this.rage&&b.hp<=b.full*.48){
   this.rage=true;this.tempo=0;set(b,'hurt',1.04);this.cd=.33;this.jade=100;this.send('rage');
  }else if(this.jade<=0){
   this.jade=100;set(b,'hurt',1.94);this.stats.breaks++;this.riposte=1.7;this.cd=.68;this.send('break');
  }
 }
 strike(){
  const p=this.p,b=this.b,h=p.state==='heavy';
  if(dist(p,b)>(h?3.02:2.93)||absAngle(p,b)>1.14)return;
  this.jade=max(0,this.jade-(h?29:13));const dmg=(h?(p.power?92:46):[18,21,27][this.chain])*(b.state==='hurt'?1.32:1);
  this.send(h?'critical':'cut');this.damage(Math.round(dmg))
 }
 defend(){
  const b=this.b,p=this.p,heavy=b.state==='heavy',range=heavy?4.1:3.96,arc=heavy?.91:1.53;
  const threatened=q=>dist(q,b)<range&&absAngle(b,q)<arc;
  const direct=threatened(p);
  if(heavy)this.send('quake');
  if(p.iframe>0){
   if(p.state==='dodge'&&p.age<.29&&(direct||this.roll&&threatened(this.roll))){
    this.riposte=1.38;this.stats.dodge++;this.send('perfect')
   }
   return;
  }
  if(!direct)return;
  if(!heavy&&p.state==='guard'&&this.parry>0){
   this.stats.parry++;this.jade=max(0,this.jade-53);this.riposte=1.32;this.stamina=min(100,this.stamina+16);
   set(b,'hurt',.83);this.cd=.47;this.send('parry');this.damage(8);return;
  }
  if(!heavy&&p.state==='guard'&&this.stamina>=20){
   this.stamina-=20;advance(p,angle(b,p),.34);this.send('block');return;
  }
  p.hp=max(0,p.hp-(heavy?39:22));p.iframe=.69;this.queue=null;
  if(!p.hp){set(p,'death',1.4);this.done='lost';this.send('defeat');return}
  set(p,'hurt',.43);this.send('hurt')
 }
 tick(dt,input){
  const p=this.p,b=this.b,dir=hypot(input.x,input.z),moving=dir>.1;
  if(this.done){const survivor=p.hp?p:b;const fallen=p.hp?b:p;fallen.age+=dt;
   if(survivor.state!=='idle')set(survivor,'idle');return}
  this.time+=dt;this.riposte=max(0,this.riposte-dt);this.parry-=dt;this.guardCD-=dt;
  p.iframe=max(0,p.iframe-dt);
  for(const f of [p,b]){
   f.age+=dt;if(!free(f)&&f.age>=f.dur)set(f,'idle');
  }
  if(this.queue&&this.queue.expiry<this.time)this.queue=null;
  if(this.queue)this.perform(this.queue);
  if(free(p)){
   this.stamina=min(100,this.stamina+dt*(input.guard?13:28));
   p.yaw+=wrap(angle(p,b)-p.yaw)*min(1,dt*19);
   const state=input.guard||this.parry>0?'guard':moving?'run':'idle';
   if(state!==p.state)set(p,state);
   if(moving){const a=atan2(input.x,input.z);p.runAngle=wrap(a-p.yaw);advance(p,a,dt*(state==='guard'?1.8:4.9)*min(1,dir))}
  }else if(p.state==='dodge')advance(p,this.roll.yaw,dt*8.7*max(0,cos(p.age*3.53)));
  else if(p.state==='hurt')advance(p,angle(b,p),dt*2.51*(1-p.age/p.dur));
  else if(p.state==='heal'){
   if(!p.hit&&p.age>.54){p.hit=true;p.hp=min(p.full,p.hp+54);this.send('cured')}
  }else{
   const t=p.age/p.dur,h=p.state==='heavy';
   if(t<.48)p.yaw+=wrap(angle(p,b)-p.yaw)*min(1,dt*14);
   if(dist(p,b)>1.96&&t>.09&&t<.59)advance(p,p.yaw,dt*(p.power?6.48:h?2.53:2.35));
   if(!p.sounded&&t>.33){p.sounded=true;this.send(h?'heavy':'swipe')}
   if(!p.hit&&t>=(h?.65:.58)){p.hit=true;this.strike()}
  }
  if(this.done)return;
  if(free(b)){
   this.cd-=dt;
   b.yaw+=wrap(angle(b,p)-b.yaw)*min(1,dt*8.5);
   let d=dist(b,p),a=b.yaw;
   const state=d>3.18?'run':'idle';
   if(state!==b.state)set(b,state);
   if(state==='run')advance(b,a,dt*(this.rage?2.61:2.1));
   if(d<3.7&&this.cd<=0){
    const heavy=(this.rage?[0,1,0,0,1]:[0,1,0,1,1])[this.tempo++%5];
    set(b,heavy?'heavy':'attack',(heavy?1.85:1.43)*(this.rage?.79:1));
    this.cd=this.rage?.26:.63;this.send(heavy?'windup':'warn')
   }
  }else if(b.state==='attack'||b.state==='heavy'){
   const t=b.age/b.dur,h=b.state==='heavy';
   if(t<.37)b.yaw+=wrap(angle(b,p)-b.yaw)*min(1,dt*6.8);
   if(t>.34&&t<.54&&dist(b,p)>2.03)advance(b,b.yaw,dt*2.66);
   if(!b.sounded&&t>.44){b.sounded=true;this.send('slash')}
   if(!b.hit&&t>=(h?.65:.58)){b.hit=true;this.defend()}
  }
  const d=dist(p,b);
  if(d<1.48){
   const a=angle(b,p);
   advance(p,a,1.48-d);
   if(dist(p,b)<1.475)advance(b,a+PI,1.48-dist(p,b))
  }
 }
}
const absAngle=(f,q)=>Math.abs(wrap(angle(f,q)-f.yaw));
window.Duel=Duel;
})();
