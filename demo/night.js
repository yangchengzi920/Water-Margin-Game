(function(){
'use strict';
const $=s=>document.getElementById(s),T=THREE,V=(...a)=>new T.Vector3(...a);
const {PI,sin,cos,atan2,exp,min,max,hypot,random}=Math,clamp=(n,l,r)=>max(l,min(r,n)),wrap=a=>atan2(sin(a),cos(a));
const mobile=matchMedia('(pointer:coarse)').matches;
const renderer=new T.WebGLRenderer({canvas:$('world'),powerPreference:'high-performance',antialias:true});
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.96;
renderer.shadowMap.enabled=!mobile;renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate=false;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(43,1,.06,128);
let maxRes=mobile?960:1680;
function resize(){
 const f=min(devicePixelRatio,maxRes/innerWidth,maxRes*.68/innerHeight);
 renderer.setSize(Math.round(innerWidth*f),Math.round(innerHeight*f),false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
}
resize();window.addEventListener('resize',resize);
const gate=RainGate(scene,renderer);
const hero=ForgeActor('hero'),boss=ForgeActor('warden');
scene.add(hero.root,boss.root);
const hitLight=new T.PointLight(0xffbf66,0,5,1.7),tellLight=new T.PointLight(0xff8215,0,4,1.56);
scene.add(hitLight,tellLight);
const pool=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({blending:T.AdditiveBlending,transparent:true,depthWrite:false}),256);
pool.frustumCulled=false;pool.count=0;scene.add(pool);
const debris=[],spark=new T.Object3D();
function burst(p,color,n,force,high){
 for(let i=0;i<n;i++){
  const a=random()*PI*2,r=(.3+random()*.7)*force;
  debris.push({p:p.clone(),v:V(r*sin(a),random()*force*.99+high,r*cos(a)),color:new T.Color(color).multiplyScalar(1+random()),size:.008+random()*.017,t:0,life:.21+random()*.53})
 }
}
function particles(dt){
 for(let i=debris.length-1;i>=0;i--){
  const s=debris[i];s.t+=dt;
  if(s.t>s.life||i>254){debris.splice(i,1);continue}
  s.v.y-=dt*11.3;s.p.addScaledVector(s.v,dt);
  if(s.p.y<0){s.p.y=.02;s.v.y*=-.39;s.v.x*=.64;s.v.z*=.64}
  spark.position.copy(s.p);spark.lookAt(V().copy(s.p).add(s.v));
  const size=s.size*(1-s.t/s.life);spark.scale.set(size,size,size*(2+s.v.length()));spark.updateMatrix();
  pool.setMatrixAt(i,spark.matrix);pool.setColorAt(i,s.color)
 }
 pool.count=debris.length;pool.instanceMatrix.needsUpdate=true;if(pool.instanceColor)pool.instanceColor.needsUpdate=true
}
function ribbon(actor,color){
 const pts=[],g=new T.BufferGeometry(),buffer=new T.BufferAttribute(new Float32Array(24*6),3),uv=new T.BufferAttribute(new Float32Array(24*4),2);
 g.setAttribute('position',buffer);g.setAttribute('uv',uv);let index=[];
 for(let j=2;j<48;j+=2)index.push(j-2,j,j-1,j-1,j,j+1);
 g.setIndex(index);
 const o=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
  uniforms:{tint:{value:new T.Color(color)}},
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 v;uniform vec3 tint;void main(){float w=pow(v.y,3.)*.46+smoothstep(.94,1.,v.y)*.5;gl_FragColor=vec4(tint,w*pow(1.-v.x,1.3));}'}));
 o.frustumCulled=false;scene.add(o);
 return function(f,dt){
  for(const p of pts)p.age+=dt;
  while(pts.length&&(pts.at(-1).age>.178||pts.length>=24))pts.pop();
  const t=f.age/f.dur;
  if((f.state==='attack'||f.state==='heavy')&&t>.34&&t<.86){
   const tip=actor.tip.getWorldPosition(V()),base=actor.base.getWorldPosition(V()).lerp(tip,.42);
   pts.unshift({tip,base,age:0})
  }
  for(let i=0;i<pts.length;i++){
   const {tip,base,age}=pts[i];buffer.setXYZ(i*2,base.x,base.y,base.z);buffer.setXYZ(i*2+1,tip.x,tip.y,tip.z);
   uv.setXY(i*2,age/.18,0);uv.setXY(i*2+1,age/.18,1)
  }
  if(actor===boss)o.material.uniforms.tint.value.setHex(f.state==='heavy'?0xff4117:0xffbc51);
  o.visible=pts.length>1;buffer.needsUpdate=uv.needsUpdate=true;g.setDrawRange(0,max(0,pts.length-1)*6)
 }
}
const heroTrail=ribbon(hero,0xc7eaff),bossTrail=ribbon(boss,0xffad42);
const wave=new T.Mesh(new T.RingGeometry(.93,1,96),new T.MeshBasicMaterial({color:0xffb36b,blending:T.AdditiveBlending,transparent:true,opacity:0,depthWrite:false}));
wave.rotation.x=-PI/2;scene.add(wave);
let time=0,mode='menu',stop=0,slow=0,shake=0,wound=0,sign=0,after=0,zoom=0,waveAge=1;
let orbit=0,pitch=0,free=0,last=performance.now(),acc=0,feet=0,frame=0;
const music=new Audio('rain-gate.mp3'),crescendo=new Audio('rain-gate.mp3'),drums=[new Audio('bronze.mp3'),new Audio('bronze.mp3')];
let drum=0,muted=false;
music.loop=crescendo.loop=true;music.volume=.48;crescendo.volume=0;
let scoreBlend=0;
function score(dt){
 const fade=sim.done?max(0,1-after*.42):1;
 scoreBlend=min(1,scoreBlend+(sim.rage?dt*.9:0));
 music.volume=.48*cos(scoreBlend*PI*.5)*fade;crescendo.volume=.43*sin(scoreBlend*PI*.5)*fade;
 if(scoreBlend===1&&!music.paused)music.pause();
}
function mix(){
 const silent=muted||document.hidden||mode!=='fight';
 if(silent){music.pause();crescendo.pause()}
 else{
  if(scoreBlend<1)music.play().catch(()=>{});
  if(sim.rage)crescendo.play().catch(()=>{})
 }
 for(const a of drums)if(silent)a.pause();
 SFX.mix(silent?0:.83,.13,mode==='fight'?.9:0,.04)
}
function slam(){
 if(muted)return;
 const a=drums[drum++%2];a.currentTime=.06;a.volume=.83;a.playbackRate=.79+random()*.18;
 a.ontimeupdate=()=>{if(a.currentTime>1.47)a.pause()};a.play().catch(()=>{})
}
$('sound').onclick=()=>{muted=!muted;$('sound').textContent=muted?'声　关':'声　开';mix()};
function notice(text,sec=.85){$('sign').textContent=text;sign=sec}
function hit(id){
 const p=hero.root.position,b=boss.root.position,contact=p.clone().lerp(b,.71);contact.y=1.45;
 if(id==='parry'||id==='block'){
  // The steel contact is between the grips, not at the centre of the enemy.
  contact.copy(p).lerp(b,.38);contact.y=1.65;
 }
 const show={perfect:'惊 鸿',parry:'借 力',break:'石 破',rage:'怒 目',victory:'门 开',cured:'暖 酒'};
 if(show[id])notice(show[id],id==='victory'?1.92:.88);
 SFX.play(({critical:'cut',break:'shatter',rage:'boss',quake:'smash',slash:'heavy',cured:'checkpoint'})[id]||id);
 if(id==='rage'){
  crescendo.currentTime=38;mix();slow=.47;
  burst(b.clone().add(V(0,2.54,0)),0xff581e,104,4.21,.38)
 }
 if(id==='quake'||id==='rage'||id==='break'){
  slam();waveAge=0;wave.position.copy(b).lerp(p,.77);wave.position.y=.039;shake=.115;
  burst(wave.position,0xffb45d,92,5.6,1);
 }
 if(id==='hurt'){wound=1;shake=.091;stop=.068;zoom=3.6;burst(p.clone().add(V(0,1.3,0)),0xff5925,38,4.1,.3)}
 if(['cut','critical','parry','block','break'].includes(id)){
  const major=id!=='cut'&&id!=='block';
  stop=major?.088:.045;shake=major?.078:.038;zoom=major?4:2;
  hitLight.position.copy(contact);hitLight.intensity=major?19:8;
  burst(contact,major?0xffd068:0xff9433,major?87:37,major?6:4,.35)
 }
 if(id==='perfect'||id==='parry'||id==='victory'||id==='break'){
  slow=id==='victory'?.97:.44;zoom=6;
  if(id==='perfect')burst(p.clone().add(V(0,.36,0)),0x82e4ff,55,3.8,.13)
 }
 if(id==='dash')burst(p.clone().add(V(0,.14,0)),0x91cadc,17,1.62,.26)
}
const sim=new Duel(hit),buttons=new Set(),fingers=new Map();
let stickX=0,stickZ=0;
const axis=k=>Number(buttons.has(k));
function input(){
 const f=axis('KeyW')-axis('KeyS')+stickZ,r=axis('KeyD')-axis('KeyA')+stickX;
 return {x:sin(orbit)*f+cos(orbit)*r,z:sin(orbit)*r-cos(orbit)*f,guard:!!axis('KeyF')}
}
function press(k){
 if(mode!=='fight'||sim.done)return;
 if(k==='KeyV'){free=pitch=0;return}
 const id=({KeyZ:'attack',KeyX:'heavy',KeyF:'guard',Space:'dodge',ShiftLeft:'dodge',ShiftRight:'dodge',KeyR:'heal'})[k];
 buttons.add(k);if(id){const i=input();sim.command(id,i.x,i.z)}
}
function resetKeys(){
 buttons.clear();fingers.clear();stickX=stickZ=0;$('move').firstChild.style.transform='none';sim.queue=null;
}
function setMode(m){
 resetKeys();mode=m;
 $('front').hidden=m!=='menu';$('play').hidden=m!=='fight';$('note').hidden=['menu','fight'].includes(m);
 if(m!=='fight'&&document.pointerLockElement)document.exitPointerLock();
 last=performance.now();mix()
}
function begin(){
 SFX.start();sim.reset();scoreBlend=0;score(0);setMode('fight');time=0;acc=stop=slow=shake=wound=sign=after=zoom=pitch=free=0;orbit=.23;
 debris.length=0;waveAge=1;music.currentTime=0;hit('boss');notice('镇 川 石 将',1.37);
}
function panel(type){
 const over=type==='result',info=type==='learn',won=sim.done==='won';
 setMode(type);
 $('caption').textContent=info?'枪　诀':over?won?'一 枪 开 渡':'雨 葬 石 门':'暂　歇';
 const s=sim.stats;
 $('detail').textContent=over?(won?'石盔坠地。风雨里，渡船正靠岸。':'金刃可弹，赤刃须闪。等它露出破绽再出枪。')+'\n'+sim.time.toFixed(1)+' 秒　·　弹反 '+s.parry+'　·　惊鸿 '+s.dodge+'　·　破势 '+s.breaks:
 (mobile?'左手摇杆移动，滑动空白处调整视角。\n点「枪」连击，「重」破势，「酒」疗伤。\n金刃落下前点「挡」，红刃落下前点「闪」。':'WASD 移动，滑动鼠标转向，V 回正。\n左键或 Z 连击，右键或 X 重击，R 饮酒。\n金刃将落时按 F 弹反，红刃将落时按 Shift 或空格闪避。')+'\n弹反或完美闪避后立刻重击，可借力还击。';
 $('resume').textContent=info?'应 战':over?'再 战':'继 续';$('again').hidden=info||over;
 $('resume').onclick=()=>over||info?begin():setMode('fight')
}
$('leave').onclick=()=>{sim.reset();debris.length=0;wound=zoom=shake=0;waveAge=1;setMode('menu')};
$('again').onclick=$('start').onclick=begin;$('guide').onclick=()=>panel('learn');$('rest').onclick=()=>panel('pause');
function pause(){if(mode==='fight'&&!sim.done)panel('pause')}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();mix()});
window.addEventListener('blur',pause);
window.addEventListener('keydown',e=>{
 const k=e.code;if(e.repeat)return;
 if(k==='Escape'||k==='KeyP'){e.preventDefault();if(mode==='pause')setMode('fight');else if(mode==='learn')setMode('menu');else pause();return}
 if(k==='Enter'){e.preventDefault();if(mode==='menu')begin();else if(mode!=='fight')$('resume').click();return}
 if(mode==='fight'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&['KeyW','KeyA','KeyS','KeyD','KeyZ','KeyX','KeyF','KeyR','KeyV','Space','ShiftLeft','ShiftRight'].includes(k)){e.preventDefault();press(k)}
});
window.addEventListener('keyup',e=>buttons.delete(e.code));
window.addEventListener('contextmenu',e=>e.preventDefault());
function look(x,y){if(!x&&!y)return;orbit=wrap(orbit+.005*x);pitch=clamp(pitch+.004*y,-.68,1.52);free=1.6}
window.addEventListener('pointerdown',e=>{
 if(mode!=='fight'||!['world','move'].includes(e.target.id)&&!e.target.dataset.key)return;
 e.preventDefault();
 if(e.pointerType==='mouse'&&e.target.id==='world'){
  if(!document.pointerLockElement)try{$('world').requestPointerLock?.()?.catch(()=>{})}catch{}
  press(e.button===0?'KeyZ':e.button===2?'KeyX':'KeyV');return;
 }
 const el=e.target;
 el.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{el,x:e.clientX,y:e.clientY});
 if(el.dataset.key)press(el.dataset.key);else touchMove(e)
});
function touchMove(e){
 const a=fingers.get(e.pointerId);if(!a)return;
 if(a.el.id==='move'){
  const q=a.el.getBoundingClientRect(),x=e.clientX-q.left-q.width/2,z=q.top+q.height/2-e.clientY;
  const f=max(q.width*.38,hypot(x,z));stickX=x/f;stickZ=z/f;
  a.el.firstChild.style.transform='translate('+100*stickX+'%,'+(-100*stickZ)+'%)'
 }else if(a.el.id==='world'){look((e.clientX-a.x)*2,(e.clientY-a.y)*2);a.x=e.clientX;a.y=e.clientY}
}
window.addEventListener('pointermove',e=>{
 if(mode!=='fight')return;
 if(e.pointerType!=='mouse')touchMove(e);
 else if(document.pointerLockElement||e.target.id==='world')look(e.movementX,e.movementY)
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(type,e=>{
 const a=fingers.get(e.pointerId);if(!a)return;
 if(a.el.id==='move'){stickX=stickZ=0;a.el.firstChild.style.transform='none'}
 buttons.delete(a.el.dataset.key);fingers.delete(e.pointerId)
});
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement)pause()});
function hud(dt){
 const {p,b}=sim;
 $('play').classList.toggle('ended',!!sim.done);
 for(const [id,v] of [['vital',p.hp/p.full],['stone',b.hp/b.full],['breath',sim.stamina/100],['stance',sim.jade/100]])
  $(id).firstChild.style.transform='scaleX('+v+')';
 const text=(id,s)=>{if($(id).textContent!==s)$(id).textContent=s};
 text('wine','温酒 × '+sim.wine);text('phase',sim.rage?'二 相　·　嗔':'一 相　·　镇');
 const heavy=b.state==='heavy',warn=(heavy||b.state==='attack')&&!b.hit;
 const gap=b.dur*(heavy?.65:.58)-b.age;
 text('warning',warn?(heavy?(gap<.29?'闪　避':'危　·　坠岳'):(gap<.21?'弹　反':'横　扫')):'');
 $('warning').classList.toggle('red',heavy);$('warning').style.transform='translateX(-50%) scale('+(gap<.29?1.22:1)+')';
 text('counter',sim.riposte>0?'重 击　·　借 力':'');
 $('sign').style.opacity=sign>0?1:0;
 tellLight.intensity=warn?max(0,1-gap)*8:0;tellLight.color.setHex(heavy?0xff2b09:0xffad19);
 if(warn)boss.tip.getWorldPosition(tellLight.position);
}
function pose(a,f,dt){
 a.root.position.set(f.x,0,f.z);a.root.rotation.y=f.yaw;
 a.pose(f.state,min(1,f.age/f.dur),time,dt,f.runAngle)
}
const aim=V(),eye=V();
function camera(dt,menu){
 const p=sim.p,b=sim.b,d=hypot(b.x-p.x,b.z-p.z);
 if(menu){
  const drift=sin(time*.18)*.34;
  eye.set(-.26+drift,1.46+.13*cos(time*.31),6.84);
  aim.set(-1.49,1.71,-1.44);cam.fov=42;
 }else{
  free=max(0,free-dt);
  if(!free){
   orbit=wrap(orbit+wrap(atan2(b.x-p.x,p.z-b.z)-orbit)*(1-exp(-dt*4.7)));pitch*=exp(-dt*2.5)
  }
  const side=1.11+clamp(4-d,0,2.1)*.56,D=3.65+min(1.4,d*.15),s=sin(orbit),c=cos(orbit);
  eye.set(p.x-s*D+c*side,2.16+pitch+max(0,3.25-d)*.31,p.z+c*D+s*side);
  if(eye.length()>8.2){
   const excess=max(0,hypot(eye.x,eye.z)-7.9);
   const k=min(.53,excess*.112);
   eye.x+=(p.x-eye.x)*k;eye.z+=(p.z-eye.z)*k;eye.y+=excess*.38;
  }
  aim.set(p.x+s*min(d*.38,1.94)+c*.32,1.54+pitch*.11,p.z-c*min(d*.38,1.94)+s*.32);
  cam.fov=51-zoom;
  if(sim.done==='won'){
   const y=atan2(p.x-b.x,p.z-b.z),u=min(1,after/2.32),w=u*u*(3-2*u);
   const q=y+1.2+.36*w;
   eye.lerp(V(b.x+sin(q)*5.8,1.14+w*1.6,b.z+cos(q)*5.8),min(1,after*2.6));
   aim.lerp(V(b.x+(p.x-b.x)*.24,1.82-w*.94,b.z+(p.z-b.z)*.24),min(1,after*2.6));
   cam.fov=46-w*5
  }
 }
 cam.position.lerp(eye,menu||sim.time<.025?1:1-exp(-dt*16));
 cam.position.x+=(random()-.5)*shake;cam.position.y+=(random()-.5)*shake;
 cam.lookAt(aim);cam.updateProjectionMatrix();cam.updateMatrixWorld()
}
let avg=0,frames=0;
function frameLoop(ts){
 requestAnimationFrame(frameLoop);
 const raw=max(.001,(ts-last)/1000);last=ts;
 if(document.hidden||mode==='pause'||mode==='result')return;
 const dt=min(.08,raw),menu=mode!=='fight';
 if(++frames>12)avg+=raw;
 if(frames===88){
  if(avg/76>.026&&maxRes>970){maxRes=max(960,maxRes-260);resize()}
  frames=avg=0
 }
 const speed=stop>0?.035:slow>0?.37:1;
 time+=dt*(.44+.56*speed);sign-=dt;
 if(stop>0)stop-=dt;else slow-=dt;
 if(!menu){
  acc+=dt*speed;
  while(acc>=1/120){sim.tick(1/120,input());acc-=1/120}
  if(sim.done){
   const before=after;after+=dt;
   if(sim.done==='won'&&before<1.96&&after>=1.96){
    burst(boss.root.position.clone(),0xffa446,72,4.9,1.2);slam();shake=.085
   }
   if(after>2.94){panel('result');return}
  }
  score(dt);
  feet-=dt;
  if(sim.p.state==='run'&&feet<=0){feet=.32;SFX.play('wood');burst(hero.root.position.clone(),0x92c6df,7,.95,.24)}
 }
 boss.root.userData.enraged=sim.rage;pose(hero,sim.p,dt*speed);pose(boss,sim.b,dt*speed);
 heroTrail(sim.p,dt*speed);bossTrail(sim.b,dt*speed);particles(dt*speed);
 waveAge+=dt;wave.scale.setScalar(.21+waveAge*9);wave.material.opacity=max(0,.54-waveAge);wave.visible=waveAge<.54;
 camera(dt,menu);hud(dt);
 shake*=exp(-dt*12);zoom*=exp(-dt*7);hitLight.intensity*=exp(-dt*16);wound*=exp(-dt*4);$('wound').style.opacity=wound;
 renderer.shadowMap.needsUpdate=frame++%2===0;
 gate(time,dt,cam,hero.root.position,boss.root.position);
 renderer.render(scene,cam);
 if($('start').disabled){$('start').disabled=false;$('start').textContent='应　战'}
}
requestAnimationFrame(frameLoop);
})();
