// Pointer capture keeps each finger bound to its original control, even during camera swipes.
(function(){
'use strict';
const key=(code,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true,cancelable:true}));
class SnowTouch{
 constructor(enabled,look){
  this.on=enabled;this.forward=this.x=0;this.sprint=false;
  if(!enabled)return;
  document.body.classList.add('mobile');
  const box=this.box=document.createElement('div');
  box.id='touch';box.hidden=true;document.body.append(box);
  box.innerHTML='<div id="pan"></div><div id="stick"><i></i></div>';
  const defs=[['KeyZ','枪','轻击'],['KeyX','重','长按蓄力'],['Space','闪','闪避'],['KeyF','挡','格挡弹反'],['KeyE','交','交互或追击'],['KeyQ','回','回马枪'],['KeyR','酒','饮酒'],['KeyC','切','切换目标'],['KeyV','正','视角回正'],['KeyP','Ⅱ','暂停']];
  for(const [code,label,hint] of defs){
   const b=document.createElement('button');b.dataset.code=code;b.type='button';b.textContent=label;b.setAttribute('aria-label',hint);box.append(b);
  }
  this.active=new Map();
  this.knob=box.querySelector('#stick i');
  const release=e=>{
   const f=this.active.get(e.pointerId);if(!f)return;
   this.active.delete(e.pointerId);
   if(f.code){f.el.classList.remove('pressed');key(f.code,false)}
   if(f.el.id==='stick')this.center();
  };
  const drag=e=>{
   const f=this.active.get(e.pointerId);if(!f)return;
   if(f.el.id==='stick'){
    const r=f.el.getBoundingClientRect(),dx=e.clientX-r.x-r.width/2,dy=e.clientY-r.y-r.height/2;
    const rad=r.width*.42,mag=Math.hypot(dx,dy),amp=Math.min(1,Math.max(0,(mag/rad-.1)/.9));
    this.x=dx/(mag||1)*amp;this.forward=-dy/(mag||1)*amp;this.sprint=mag>rad*1.08;
    this.knob.style.transform='translate('+this.x*rad+'px,'+(-this.forward*rad)+'px)';
   }else if(f.el.id==='pan'){
    look((e.clientX-f.x)*2.1,(e.clientY-f.y)*1.8);f.x=e.clientX;f.y=e.clientY;
   }
  };
  box.addEventListener('pointerdown',e=>{
   e.preventDefault();
   const el=e.target,code=el.dataset.code;
   if([...this.active.values()].some(a=>a.el===el))return;
   el.setPointerCapture(e.pointerId);
   this.active.set(e.pointerId,{el,code,x:e.clientX,y:e.clientY});
   if(code){el.classList.add('pressed');key(code,true)}else drag(e)
  });
  box.addEventListener('pointermove',drag);
  for(let ev of ['pointerup','pointercancel','lostpointercapture'])box.addEventListener(ev,release);
  document.getElementById('homeHelp').textContent='横屏游玩　·　双指可同时移动与出招';
 }
 center(){this.x=this.forward=0;this.sprint=false;this.knob.style.transform=''}
 reset(){
  if(!this.on)return;
  this.center();
  for(const f of this.active.values())if(f.code){key(f.code,false);f.el.classList.remove('pressed')}
  this.active.clear();
 }
 show(visible,walk){
  if(!this.on)return;
  this.box.hidden=!visible;this.box.classList.toggle('walk',!!walk);
  if(!visible)this.reset();
 }
 update(b,walk,near){
  if(!this.on)return;
  const btn=code=>this.box.querySelector('[data-code="'+code+'"]');
  btn('KeyE').classList.toggle('lit',near||!!b.vulnerable());
  btn('KeyQ').classList.toggle('lit',b.focus>=100);
  btn('KeyR').textContent='酒'+b.wine;
  btn('Space').classList.toggle('lit',b.cue==='dodge');
  btn('KeyF').classList.toggle('lit',b.cue==='guard');
  const guide=document.getElementById('guide');
  if(walk)guide.textContent='左侧移动　·　滑屏转向　·　交 互动';
  else if(b.practice)guide.textContent=b.tip.replaceAll('鼠标左键或 Z','「枪」').replaceAll('鼠标右键或 X','「重」')
   .replaceAll('Shift 或空格','「闪」').replaceAll(' F','「挡」').replaceAll(' E','「交」').replaceAll(' Q','「回」').replaceAll(' X','「重」');
  else guide.hidden=true;
 }
}
window.SnowTouch=SnowTouch;
})();