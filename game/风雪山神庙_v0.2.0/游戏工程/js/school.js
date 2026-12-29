/* Practice is a separate simulation. Nothing here changes the story checkpoint. */
(function(){
'use strict';
const {PI,min,max,sin,cos,atan2}=Math;
const lessons=[
 ['探路','轻击三连','连按三次 J，打出最后一记直刺。','一步一枪，不必挨到刀手跟前。'],
 ['蓄锋','蓄力破阵','按住 K，等枪尖亮起，蓄满后会自动出枪。','保持两步距离，等刀手露出空当。'],
 ['借力','弹反接重击','等刀尖闪金光，轻按 L 弹反，随即按 K 反击。','按早了只能格挡。松开 L，等下一刀。'],
 ['惊鸿','完美闪避','刀尖发红时留意下劈，刀将落时按方向和空格。','提前跑远能避开，贴近刀锋闪避才能打出惊鸿。'],
 ['破势','近身追击','用重击打空金条，随即贴近按 E 追击。','看准敌人的金色架势条，破势后有三秒机会。'],
 ['回马','回马枪','枪势已满，走近刀手，按 Q 扫中两段。','回马枪出手时能避开敌人的刀。']
];
class Training extends Battle{
 constructor(send,opt){
  super(send,opt);this.practice=true;this.success=0;this.ident=0;this.begin(0)
 }
 begin(i){
  this.idx=i;this.solved=false;this.strikes=0;this.success=0;this.challenge=lessons[i];this.tip=this.challenge[2];
  this.load(1);this.foes.length=1;
  let a=this.foes[0],p=this.p;
  a.name='陪练刀手';a.x=.03;a.z=-1.1;p.z=1.15;
  a.hp=a.maxhp=1000;
  if(i===4){a.poise=a.limit=33}
  this.stamina=100;this.focus=i===5?100:0;
  this.engage();this.cool=1.34;this.perfectBefore=this.stats.dodges;this.countered=false;
  this.stats.kills=0;this.ident++;
 }
 enemy(a,dt){
  if(this.solved)return;
  let p=this.p,d=Battle.dist(a,p);
  if(a.action==='idle')a.yaw=atan2(p.x-a.x,p.z-a.z);
  if(a.t>=1&&a.action!=='idle'){
   if(a.action==='stunned')a.poise=a.limit;
   a.set('idle');this.cool=1.24;
  }
  if(a.action==='idle'){
   this.cool-=dt;
   if(d>2.45){a.move(sin(a.yaw),cos(a.yaw),2.37,dt);return}
   if(this.cool<=0&&[2,3].includes(this.idx)){
    a.set(this.idx===2?'sweep':'slam',this.idx===2?1.48:1.62);this.emit('warn',a)
   }
  }else if(Battle.attacks[a.action]){
   if(a.t>.4&&!a.sound){a.sound=true;this.emit(a.action==='sweep'?'swipe':'heavy',a)}
   if(a.t>=.6&&!a.hit){
    a.hit=1;
    if(a.action==='slam')this.emit('smash',a);
    this.defend(a,Battle.attacks[a.action]);
    if(this.idx===3&&this.stats.dodges>this.perfectBefore)this.win();
    else if(p.action!=='parry')this.tip=this.challenge[3];
   }
  }
 }
 win(){
  if(this.solved)return;
  this.solved=true;this.success=1.19;this.tip='已掌握　·　'+this.challenge[1];this.emit('checkpoint',this.p)
 }
 hurt(a,amount,poise,src,force,crit){
  const p=this.p;
  if(a===p){p.hp=p.maxhp;super.hurt(a,5,poise,src,force,crit);return}
  if([2,3].includes(this.idx)&&a.action!=='hurt'&&!(p.action==='heavy'&&p.charge>.95))return;
  if(a.hp<300)a.hp=a.maxhp;
  super.hurt(a,amount,this.idx===4?poise:0,src,force,crit);
  switch(this.idx){
   case 0: if(p.action==='light'&&p.combo===2)this.win();break;
   case 1: if(p.action==='heavy'&&p.charge>.93)this.win();break;
   case 2: if(p.action==='heavy'&&p.charge>.93&&this.countered)this.win();break;
   case 4: if(p.action==='finisher')this.win();break;
   case 5: if(p.action==='skill'&&p.hit===2)this.win();break;
  }
 }
 use(id,x,z){
  if(this.solved)return true;
  const counter=this.p.counter>0&&id==='heavy';
  const accepted=super.use(id,x,z);
  if(id==='heavy'&&accepted)this.countered=counter;
  return accepted
 }
 update(dt,input){
  this.p.hp=this.p.maxhp;this.stamina=max(80,this.stamina);
  if(this.idx===5&&this.p.action!=='skill')this.focus=100;
  if(this.p.counter>0&&this.idx===2)this.tip='就是现在，按 K 借力还击！';
  if(this.vulnerable()&&this.idx===4)this.tip='架势已破，按 E 追击！';
  if(this.solved){this.success-=dt;if(this.success<=0)this.done=true}
  super.update(dt,input)
 }
}
Training.lessons=lessons;
window.Training=Training;
})();
