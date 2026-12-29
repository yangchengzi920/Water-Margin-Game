(function(){
'use strict';
const $=id=>document.getElementById(id),show=(id,b)=>$(id).hidden=!b,
 text=(id,s)=>{if($(id).textContent!==s)$(id).textContent=s},
 html=(id,s)=>{if($(id).innerHTML!==s)$(id).innerHTML=s},
 scale=(e,f)=>e.style.transform='scaleX('+Math.max(0,Math.min(1,f))+')';
const hints=[
 '<kbd>W A S D</kbd> 移动　 <kbd>Shift</kbd> 疾跑　 <kbd>J</kbd> 轻击　 <kbd>K</kbd> 重击',
 '<kbd>J</kbd> 连按三击　 <kbd>K</kbd> 重击破势　 <kbd>空格</kbd> 闪避',
 '<kbd>L</kbd> 按住格挡　·　刀锋将至时轻按可弹反',
 '敌人金色架势耗尽，近身按 <kbd>E</kbd> 追击',
 '<kbd>R</kbd> 饮酒回血　 <kbd>Q</kbd> 满势释放回马枪',
 '<kbd>W</kbd> 穿过山门　·　靠近庙前听动静',
 '<kbd>鼠标中键</kbd> 切换锁定　 <kbd>空格</kbd> 闪避红色重劈'
];
class Hud{
 constructor(){this.clear()}
 clear(){
  this.tags=new Map();this.nums=[];$('marks').replaceChildren();this.message=this.notice=this.red=this.white=0;
  this.guideStart=null;this.tip='';this.last=0;this.frame=0;this.perfect=0;
 }
 toast(s,d=2.6){this.message=d;text('toast',s)}
 signal(s){this.notice=.62;text('signal',s)}
 damage(a,d){
  let el=document.createElement('div');el.className='float'+(d.critical?' big':'');el.textContent=d.amount;
  $('marks').appendChild(el);this.nums.push({el,x:a.x+.22+Math.random()*.16,y:1.56,z:a.z,t:0});
 }
 tag(a){
  let e=this.tags.get(a);if(e)return e;
  e=document.createElement('div');e.className='enemy';
  e.innerHTML='<div class="warn"></div><span>'+a.name+'</span><div class="bar"><i></i></div><div class="bar poise"><i></i></div><div class="lock">◇</div>';
  $('marks').appendChild(e);this.tags.set(a,e);return e;
 }
 update(b,v,dt,near,walk){
  const p=b.p,foes=b.foes,boss=b.cp===2?foes[0]:null;
  this.frame++;this.message-=dt;this.notice-=dt;this.red=Math.max(0,this.red-dt*1.9);this.white=Math.max(0,this.white-dt*3.8);
  $('damage').style.opacity=Math.max(this.red,p.hp<=37?.28+.093*Math.sin(b.time*4):0);
  $('flash').style.opacity=this.white;
  $('toast').style.opacity=this.message>0?1:0;show('signal',this.notice>0);
  for(let id of ['hp','hpghost'])scale($(id),p.hp/p.maxhp);
  text('hpvalue',p.hp+' / '+p.maxhp);scale($('qi'),b.stamina/100);
  Array.from($('focus').children).forEach((e,i)=>e.style.setProperty('--fill',Math.max(0,Math.min(100,b.focus*3-100*i))+'%'));
  text('pots','温酒 × '+b.wine);$('skill').classList.toggle('ready',b.focus>=99.9);
  show('chain',b.chain>=2);if(b.chain>=2)html('chain','<b>'+b.chain+'</b> 连');
  show('stats',!walk);show('moves',!walk);
  if(walk){
   show('boss',false);show('chain',false);show('guide',true);show('prompt',near);
   text('task',['','查看倒塌的草厅','入山神庙借宿','走近供桌','往门缝外看'][walk]);
   text('remaining',['','向左　←','向前穿过山门','山神像下','门外有脚步声'][walk]);
   html('prompt',near?'<kbd>E</kbd>　'+['','拨开积雪','推门进庙','坐下饮酒','屏息细听'][walk]:'');
   html('guide','<kbd>W A S D</kbd> 移动　　<kbd>E</kbd> 交互　　<kbd>F</kbd> 直入战斗');
   this.last=-1;return;
  }
  let mission=b.cp===0?(b.cleared?'穿过山门，往山神庙去':b.fighting?'击退纵火贼':'沽酒归来，赶回草料场'):b.cp===1?'截住差拨与富安':'击败陆谦';
  text('task',mission);text('remaining',b.cp===0&&!b.fighting?(near?'已到山门':Math.max(1,Math.ceil((p.z-(b.cleared?10:30))/3.3))+' 丈外　↑'):b.cp===2?(boss.enraged?'困兽之斗':'庙前决断'):'余 '+b.living.length+' 人');
  show('boss',!!boss);
  if(boss){
   text('bname','陆 虞 候　·　陆 谦'+(boss.enraged?'　焚心':''));
   for(let id of ['bosshp','bossghost'])scale($(id),boss.hp/boss.maxhp);
   scale($('bossp'),boss.poise/boss.limit)
  }
  for(let a of foes){
   let el=this.tag(a),q=v.project(a.x,2.19,a.z);el.hidden=!a.alive||!q.visible||a.passive||!b.fighting;
   if(el.hidden)continue;
   let tell=Battle.attacks[a.action]&&a.t<.62,stun=a.action==='stunned';
   let w=el.children[0];w.className='warn'+(a.action==='slam'?' red':'');
   w.textContent=stun?'◆':tell?({thrust:'突刺',sweep:'横扫',slam:'危 · 重劈'})[a.action]:'';
   if(tell)w.style.transform='scale('+(a.t>.435?1.21:1)+')';else w.style.transform='';
   el.children[4].hidden=a!==b.lock;
   if(boss){el.children[1].hidden=el.children[2].hidden=el.children[3].hidden=true}
   else{scale(el.children[2].firstChild,a.hp/a.maxhp);scale(el.children[3].firstChild,a.poise/a.limit)}
   el.style.transform='translate('+q.x+'px,'+Math.max(77,q.y)+'px) translate(-50%,-100%)';
  }
  this.nums=this.nums.filter(n=>{
   n.t+=dt;let pt=v.project(n.x,n.y+n.t*1.13,n.z);
   n.el.style.transform='translate('+pt.x+'px,'+pt.y+'px)';n.el.style.opacity=pt.visible?Math.min(1,(.82-n.t)*3):0;
   if(n.t>.82){n.el.remove();return false}return true;
  });
  let hint=b.vulnerable()?'<kbd>E</kbd>　破势追击':near?'<kbd>E</kbd>　屏息细听':b.focus>=100&&b.fighting?'<kbd>Q</kbd>　回马枪':p.hp<=47&&b.wine?'<kbd>R</kbd>　饮酒疗伤':'';
  if(!p.alive||!b.fighting&&!near)hint='';
  show('prompt',!!hint);html('prompt',hint);
  if(b.fighting&&this.guideStart===null)this.guideStart=b.time;
  let ti=Math.max(0,b.time-(this.guideStart||0));
  let guide=b.cp===0?b.cleared?5:!b.fighting?0:[1,2,3,4,6][Math.floor(ti/5)%5]:b.cp===1?[6,2,3,4][Math.floor(ti/6)%4]:-1;
  show('guide',guide!==-1&&p.alive&&!near);
  if(guide!==-1&&this.last!==guide||!$('guide').innerHTML){html('guide',hints[guide]||'');this.last=guide}
 }
}
window.Hud=Hud;
})();
