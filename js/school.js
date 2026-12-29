/* Practice is a separate simulation. Nothing here changes the story checkpoint. */
(function(){
'use strict';
const {max,atan2}=Math;
const lessons=[
 ['探路','轻击三连','连按三次鼠标左键或 Z，打出最后一记直刺。','一步一枪，不必挨到刀手跟前。'],
 ['蓄锋','蓄力破阵','按住鼠标右键或 X，枪尖亮起后自动出枪。','保持两步距离，等刀手露出空当。'],
 ['借力','弹反接重击','刀将落时轻按 F 弹反，随即按鼠标右键或 X 反击。','松开 F，等下一刀快落下时再按。'],
 ['惊鸿','完美闪避','留在刀锋前，等出招提示亮起再按 Shift 或空格。','等刀快落下再闪。按住方向可侧闪，直接按可后闪。'],
 ['破势','近身追击','用重击打空金条，随即贴近按 E 追击。','看准敌人的金色架势条，破势后有三秒机会。'],
 ['回马','回马枪','枪势已满，走近刀手，按 Q 扫中两段。','回马枪出手时能避开敌人的刀。']
];
class Training extends Battle{
 constructor(send,opt){
  super(send,opt);this.practice=true;this.success=0;this.ident=0;this.begin(0)
 }
 begin(i){
  this.idx=i;this.solved=this.done=this.missed=false;this.success=0;this.challenge=lessons[i];
  this.load(1);this.foes.length=1;
  let a=this.foes[0],p=this.p;
  a.name='陪练刀手';a.anchored=true;a.x=0;a.z=-1.1;p.z=1.15;
  a.hp=a.maxhp=1000;
  if(i===4){a.poise=a.limit=33}
  this.stamina=100;this.focus=i===5?100:0;
  this.engage();this.cool=1.34;this.perfectBefore=this.stats.dodges;this.countered=this.parried=false;
  this.stats.kills=0;this.ident++;
 }
 get perfectWindow(){return .32}
 get cue(){
  const a=this.foes[0],move=Battle.attacks[a.action];
  if(this.solved||!move||a.hit||!this.threatened(a,move))return '';
  const gap=(.60-a.t)*a.dur;
  if(this.idx===3&&gap<=this.perfectWindow&&this.p.action!=='dodge')return 'dodge';
  if(this.idx===2&&gap<=this.parryDuration&&!this.guardWas)return 'guard';
  return '';
 }
 get tip(){
  if(this.solved)return '已掌握　·　'+this.challenge[1];
  if(this.idx===2&&this.parried&&this.p.counter>0)return '就是现在，用鼠标右键或 X 借力还击！';
  if(this.idx===4&&this.vulnerable())return '架势已破，按 E 追击！';
  if(this.cue==='dodge')return '现在闪！按 Shift 或空格，可配合方向键。';
  if(this.cue==='guard')return '现在按 F 弹反！';
  if(Battle.dist(this.p,this.foes[0])>2.45&&this.p.action==='idle'){
   return this.idx===2||this.idx===3?'靠近刀手，站定等他出刀。':'靠近刀手再出枪。';
  }
  return this.challenge[this.missed?3:2];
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
   if(d>2.45)return;
   if(this.cool<=0&&[2,3].includes(this.idx)){
    this.missed=false;
    a.set(this.idx===2?'sweep':'slam',this.idx===2?1.48:1.62);this.emit('warn',a)
   }
  }else if(Battle.attacks[a.action]){
   if(a.t>.4&&!a.sound){a.sound=true;this.emit(a.action==='sweep'?'swipe':'heavy',a)}
   if(a.t>=.6&&!a.hit){
    a.hit=1;
    if(a.action==='slam')this.emit('smash',a);
    this.defend(a,Battle.attacks[a.action]);
    // The drill repeats in place after a missed block. Voluntary movement
    // (including the roll itself) is never reset or snapped back.
    p.kx=p.kz=0;
    this.parried=p.action==='parry';
    if(this.idx===3&&this.stats.dodges>this.perfectBefore)this.win();
    else this.missed=!this.parried;
   }
  }
 }
 win(){
  if(this.solved)return;
  this.solved=true;this.success=1.19;this.emit('checkpoint',this.p)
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
  const counter=this.parried&&this.p.counter>0&&id==='heavy';
  const accepted=super.use(id,x,z);
  if(id==='heavy'&&accepted)this.countered=counter;
  return accepted
 }
 update(dt,input){
  this.p.hp=this.p.maxhp;this.stamina=max(80,this.stamina);
  if(this.idx===5&&this.p.action!=='skill')this.focus=100;
  if(this.solved){this.success-=dt;if(this.success<=0)this.done=true}
  super.update(dt,input)
 }
}
Training.lessons=lessons;
window.Training=Training;
})();
