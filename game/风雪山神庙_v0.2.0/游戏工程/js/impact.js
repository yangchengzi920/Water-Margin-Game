// Cues on the animated weapon, not the HUD. The timing in battle.js remains authoritative.
(function(){
'use strict';
const T=THREE,{sin,cos,PI,min,max,abs,random}=Math;
const clamp=n=>min(1,max(0,n)),v=()=>new T.Vector3();
function streak(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
 const g=canvas.getContext('2d');g.translate(128,128);g.globalCompositeOperation='lighter';
 for(const [a,w,h,o] of [[.0,128,1.3,.95],[.0,94,4.6,.38],[1.57,38,1,.82],[.0,13,13,.98],[.0,71,71,.37]]){
  g.save();g.rotate(a);g.scale(w,h);
  const r=g.createRadialGradient(0,0,0,0,0,1);r.addColorStop(0,'rgba(255,255,255,'+o+')');r.addColorStop(.18,'rgba(255,255,255,'+o*.69+')');r.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=r;g.fillRect(-1,-1,2,2);g.restore();
 }
 return new T.CanvasTexture(canvas)
}
class Impacts{
 constructor(scene){
  this.scene=scene;this.mat=streak();this.flares=[];this.rings=[];
  for(let i=0;i<12;i++){
   let m=new T.Sprite(new T.SpriteMaterial({map:this.mat,depthWrite:false,transparent:true,blending:T.AdditiveBlending,fog:false}));
   m.renderOrder=5;m.visible=false;scene.add(m);this.flares.push(m);
  }
  this.next=5;
  // Narrow calligraphic arcs, with fine eddy lines trailing the main blade.
  const seg=96,vertex=[],idx=[],tex=[];
  for(let j=0;j<=seg;j++){
   let a=j/seg*PI*2;
   for(let k=0;k<2;k++){vertex.push(cos(a),0,sin(a));tex.push(j/seg,k)}
   const n=j*2;if(j)idx.push(n-2,n-1,n,n,n-1,n+1);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertex,3));geo.setAttribute('uv',new T.Float32BufferAttribute(tex,2));geo.setIndex(idx);
  for(let i=0;i<10;i++){
   const mat=new T.ShaderMaterial({side:T.DoubleSide,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    uniforms:{age:{value:0},tone:{value:new T.Color()},band:{value:.18},intro:{value:0}},
    vertexShader:`varying vec2 st;uniform float band,age;void main(){
     st=uv;vec3 p=position*(1.-band*(1.-uv.y));
     p.y=sin(uv.x*18.8495+age*4.)*.017+uv.y*.016;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec2 st;uniform float age,intro;uniform vec3 tone;void main(){
     float w=st.y+.05*sin(st.x*42.+age*5.)+.032*sin(st.x*25.+age*3.);
     float b=.25*pow(st.y,3.)+exp(-1900.*pow(abs(w-.87),2.))*.72+.19*exp(-4700.*pow(abs(w-.63),2.));
     float taper=pow(sin(st.x*3.14159),1.45)*(.5+.5*sin(st.x*23.+.5));
     float fade=(1.-age)*(1.-age)*mix(.33+.67*taper,taper,intro);
     gl_FragColor=vec4(tone,fade*b*1.66);
    }`});
   let m=new T.Mesh(geo,mat);scene.add(m);m.visible=false;m.frustumCulled=false;this.rings.push(m);
  }
  this.cursor=0;
 }
 reset(){for(const m of this.rings)m.visible=false;for(const m of this.flares)m.visible=false;this.final=null}
 flash(m,pt,tint,size,angle){
  m.visible=true;m.position.copy(pt);m.scale.setScalar(size);m.material.color.set(tint).multiplyScalar(2.35);m.material.rotation=angle;m.material.opacity=1;
 }
 ring(x,y,z,size,tint,dur=.49,pitch=.025,band=.22,arc=0){
  let m=this.rings[this.cursor++%this.rings.length];
  m.visible=true;m.position.set(x,y,z);m.rotation.set(pitch,random()*PI*2,pitch*.3,'YXZ');
  m.material.uniforms.tone.value.set(tint);m.material.uniforms.band.value=band;m.material.uniforms.intro.value=arc;
  m.maxSize=size;m.life=dur;m.age=0;m.scale.setScalar(.15);
 }
 clash(id,a,d){
  if(id==='fall'&&a.kind==='lu'){this.final=a;return}
  const p=v().set(a.x,1.18,a.z);
  if(id==='cut'||id==='hurt'||id==='block'||id==='parry'||id==='shatter'){
   const metal=id!=='cut'&&id!=='hurt';
   const size=id==='parry'||id==='shatter'?3.5:d?.critical?2.6:1.65;
   if(d?.src)p.lerp(v().set(d.src.x,.98,d.src.z),.14);
   else{p.x+=sin(a.yaw)*.44;p.z+=cos(a.yaw)*.44}
   for(let n=0;n<(size>2?2:1);n++){
    const obj=this.flares[this.next];if(++this.next===12)this.next=5;
    this.flash(obj,p,metal?0xffe5a1:0xffae79,size*(1-.33*n),(random()-.5)*1.6+(n?1.46:0));
    obj.age=0;obj.life=metal?.25:.16;obj.maxSize=size;
   }
   if(id==='parry')this.ring(p.x,p.y,p.z,1.15,0xffd17b,.26,1.18,.15,.35);
   if(id==='shatter')this.ring(a.x,.065,a.z,2.15,0xffdb88,.54,.018,.12);
   if(d?.src?.charge>.68)this.ring(a.x,.096,a.z,2.38,0xb3eaff,.43,.017,.25,.28);
  }
  if(id==='perfect')this.ring(a.x,.12,a.z,1.76,0xc2f0ff,.45,.026,.2);
  if(id==='heal')this.ring(a.x,.28,a.z,.84,0x73edd0,.79,.05,.13);
  if(id==='smash')this.ring(a.x+sin(a.yaw)*1.5,.12,a.z+cos(a.yaw)*1.5,2.3,0xff8456,.38,.026,.17,.23);
  if(id==='rage')this.ring(a.x,.11,a.z,3.7,0xff813b,.79,.026,.26,.21);
 }
 update(dt,b,things,t){
  let j=0;
  for(let i=0;i<5;i++)this.flares[i].visible=false;
  for(const [a,k] of things){
   if(!a.alive)continue;
   let tint=0xffc67e,strength=0;
   if(a.action==='heavy'&&a.charge>.05&&a.t<.59){
    tint=0xa5e3ff;strength=.51+a.charge*1.31;
   }else if(a.action==='skill'&&a.t>.15&&a.t<.81){
    tint=0xb2eeff;strength=1.49;
   }else if(Battle.attacks[a.action]&&a.t<.61){
    const red=a.action==='slam';tint=red?0xff4627:0xffdb80;
    const gap=(.6-a.t)*a.dur;
    strength=.26+clamp(a.t*3)*.29+1.18*Math.exp(-Math.pow((gap-.162)/.071,2))+(red?.49:0);
   }else if(a.action==='guard'&&a.kind==='lu'){
    tint=0x89d6ff;strength=.72;
   }else if(a.action==='finisher'&&a.t>.24&&a.t<.67)strength=1.4;
   if(strength>0&&j<5){
    const pt=k.obj.tip.getWorldPosition(v()).lerp(k.obj.base.getWorldPosition(v()),.073);
    this.flash(this.flares[j++],pt,tint,strength*(.96+.08*sin(t*48)),.13*sin(t*4.4));
   }
   if(a.action==='skill'){
    if(a.t>.24&&!k.first){k.first=true;this.ring(a.x,1.07,a.z,3.64,0xabddff,.6,.086,.19,1)}
    if(a.t>.55&&!k.second){k.second=true;this.ring(a.x,.85,a.z,4.19,0xd6efff,.52,-.069,.14,.7)}
   }else{k.first=k.second=false}
  }
  for(let i=5;i<12;i++){
   let m=this.flares[i];if(!m.visible)continue;
   let f=(m.age+=dt)/m.life;if(f>=1){m.visible=false;continue}
   m.material.opacity=(1-f)*(1-f);m.scale.setScalar(m.maxSize*(.94+f*.4));
  }
  for(let m of this.rings){
   if(!m.visible)continue;
   let f=(m.age+=dt)/m.life;if(f>=1){m.visible=false;continue}
   const rad=m.maxSize*(.43+.57*(1-Math.pow(1-f,3)));
   m.scale.set(rad,1,rad);m.rotation.y+=dt*5.82;m.material.uniforms.age.value=f;
  }
 }
}
window.Impacts=Impacts;
})();
