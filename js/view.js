// WebGL scene, over-the-shoulder camera, weapon sweep ribbons and transient effects.
(function(){
'use strict';
const T=THREE,{sin,cos,PI,atan2,hypot,exp,max,min,random}=Math,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const sat=x=>max(0,min(1,x)),lerp=(a,b,t)=>a+(b-a)*t;
function gradient(){
 const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),l=g.createRadialGradient(48,48,0,48,48,47);
 for(let [x,y] of [[0,1],[.13,.92],[.36,.48],[.67,.145],[1,0]])l.addColorStop(x,'rgba(255,255,255,'+y+')');
 g.fillStyle=l;g.fillRect(0,0,96,96);return new T.CanvasTexture(c);
}
class Trail{
 constructor(scene,color){
  this.pts=[];let g=new T.BufferGeometry(),count=16;
  this.p=new T.BufferAttribute(new Float32Array(count*6),3);g.setAttribute('position',this.p);
  let uv=[],ix=[];for(let i=0;i<count;i++){
   uv.push(i/(count-1),0,i/(count-1),1);let j=i*2;if(i)ix.push(j-2,j-1,j,j,j-1,j+1);
  }
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);
  this.mesh=new T.Mesh(g,new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   uniforms:{tone:{value:new T.Color(color)}},
   vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 v;uniform vec3 tone;void main(){float l=smoothstep(.0,.85,v.y);gl_FragColor=vec4(tone, (.29*l+.65*smoothstep(.91,.99,v.y))*(1.-v.x)*smoothstep(0.,.17,v.x));}'}));
  this.mesh.frustumCulled=false;scene.add(this.mesh);
 }
 update(a,obj,dt){
  for(const k of this.pts)k.age+=dt;
  this.pts=this.pts.filter(k=>k.age<.15);
  const t=a.t,on=(a.action==='skill'&&t>.15&&t<.86)||(['light','finisher','heavy'].includes(a.action)&&t>.22&&t<.73)||(Battle.attacks[a.action]&&t>.42&&t<.73);
  if(on){
   let u=obj.tip.getWorldPosition(V()),v=obj.base.getWorldPosition(V()).lerp(u,.26);
   this.pts.unshift({u,v,age:0});
  }
  let ar=this.pts,ct=min(ar.length,16);this.mesh.visible=ct>1;
  if(ct<2)return;
  for(let i=0;i<ct;i++){
    let {u,v,age}=ar[i];v=v.clone().lerp(u,sat(age/.15));
    this.mesh.geometry.attributes.uv.setX(i*2,age/.15);this.mesh.geometry.attributes.uv.setX(i*2+1,age/.15);
    this.p.setXYZ(i*2,v.x,v.y,v.z);this.p.setXYZ(i*2+1,u.x,u.y,u.z);
  }
  this.p.needsUpdate=this.mesh.geometry.attributes.uv.needsUpdate=true;this.mesh.geometry.setDrawRange(0,(ct-1)*6);
 }
}
class SnowView{
 constructor(canvas,opt){
  this.opt=opt;this.canvas=canvas;this.scene=new T.Scene();const sc=this.scene;
  this.cam=new T.PerspectiveCamera(50,1,.08,155);this.cam.position.set(0,2.25,41);
  const renderer=this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  const gl=renderer.getContext(),dbg=gl.getExtension('WEBGL_debug_renderer_info');
  this.gpu=dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):'WebGL 2';
  this.fast=/NVIDIA|Radeon RX|Arc\(TM\)/i.test(this.gpu);
  this.cinema=new Cinema(renderer,this.fast);this.cap=this.fast?2160:1440;this.fps=60;this.count=0;this.total=0;
  renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.setClearColor(0x344d68);
  sc.fog=new T.FogExp2(0x3e566d,.028);
  this.weather=new Winter(sc);
  this.hemi=new T.HemisphereLight(0xc0dbf9,0x8c9abf,1.23);sc.add(this.hemi);
  const sun=this.sun=new T.DirectionalLight(0xabcdf8,1.39);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-20,right:20,top:20,bottom:-20,near:1,far:80});
  sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00034;sun.shadow.normalBias=.028;
  sc.add(sun,sun.target);
  this.fireLight=new T.PointLight(0xff6a21,0,32,1.45);this.fireLight.position.set(-7,4,26);sc.add(this.fireLight);
  this.hitLight=new T.PointLight(0xffb152,0,5.5,1.5);sc.add(this.hitLight);
  this.world=makeWorld(sc);this.pool=[];this.things=new Map();
  this.map=gradient();this.part=[];this.time=0;this.fire=0;this.zoom=0;this.shake=0;this.orbit=0;this.pitch=0;this.tm=0;
  this.impacts=new Impacts(sc);this.makeFx();this.applySettings();
 }
 applySettings(){
  let hi=(this.opt.quality===2||this.opt.quality===0&&this.fast),lo=this.opt.quality===1;
  this.renderer.shadowMap.enabled=this.opt.shadow&&!lo;
  this.frameCount=0;this.adapt=0;this.economy=false;this.renderer.shadowMap.autoUpdate=this.fast||this.opt.quality===2;
  this.renderer.shadowMap.needsUpdate=true;
  let n=hi?2048:1024;
  if(this.sun.shadow.mapSize.x!==n){
   if(this.sun.shadow.map){this.sun.shadow.map.dispose();this.sun.shadow.map=null}
   this.sun.shadow.mapSize.set(n,n);
  }
  this.flakes.geometry.setDrawRange(0,hi?2400:lo?970:1970);this.resize();
 }
 resize(){
  const w=innerWidth,h=innerHeight;this.cam.aspect=w/h;this.cam.updateProjectionMatrix();
  let m=[this.cap,1152,2560,1680][this.opt.quality],f=min(devicePixelRatio,m/w,m*.72/h);
  this.renderer.setSize(Math.round(w*f),Math.round(h*f),false);
 }
 measure(dt){
  this.count++;this.total+=dt;
  if(this.total<1.2)return;
  this.fps=Math.round(this.count/this.total);this.count=this.total=0;
  if(!this.opt.quality&&this.time>2&&!this.inside){
   const c=this.cap;
   // Do not alternate tiers on short frame-time spikes.
   if(this.fps<49){
    this.cap=max(1104,this.cap-160);this.adapt=0;
    if(c===1104&&this.fps<43)this.economy=true;
   }else if(this.fps>61){
    if(++this.adapt>=3){this.cap=min(this.fast?2256:1440,this.cap+80);this.adapt=0}
   }else this.adapt=0;
   if(c!==this.cap)this.resize();
  }
 }
 mesh(geo,mat){let m=new T.Mesh(geo,mat);this.scene.add(m);return m}
 makeFx(){
  const sc=this.scene;
  let buf=new Float32Array(2400*3);
  for(let i=0;i<buf.length;i+=3){buf[i]=random()*36-18;buf[i+1]=random()*16;buf[i+2]=random()*34-17}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(buf,3));
  this.flakes=new T.Points(geo,new T.PointsMaterial({size:.116,color:0xedf6ff,map:this.map,transparent:true,opacity:.86,depthWrite:false}));
  this.flakes.frustumCulled=false;sc.add(this.flakes);
  this.blaze=[];
  let buildings=[[-10,4.2,25],[-13,4.2,31],[-15,5.2,22],[-8.5,1.1,30],[-9,1.1,21],[-8.6,1.1,26]];
  this.tongues=[];
  const mat=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,
    uniforms:{clock:{value:0},heat:{value:0}},
    vertexShader:`varying vec2 u;varying float offset;void main(){
     u=uv;offset=modelMatrix[3].z*2.39+modelMatrix[3].x;
     vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
     p.xy+=position.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
     gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying vec2 u;varying float offset;uniform float clock,heat;
    float rand(vec2 p){return fract(sin(dot(p,vec2(32.167,9.1)))*45765.234);}
    float noise(vec2 p){vec2 f=fract(p);p=floor(p);f=f*f*(3.-2.*f);
      return mix(mix(rand(p),rand(p+vec2(1.,0.)),f.x),mix(rand(p+vec2(0.,1.)),rand(p+1.),f.x),f.y);}
    void main(){
     vec2 p=vec2(u.x*5.+offset,u.y*2.-clock*2.72);
     float k=.56*noise(p)+.31*noise(2.37*p+1.03)+.13*noise(5.2*p);
     float x=u.x-.5+.088*sin(u.y*6.-clock*4.8+offset)*u.y;
     float temp=k*1.22+(.55-u.y)*.69-x*x*3.9-.12;
     float alpha=smoothstep(.135,.28,temp)*smoothstep(.0,.12,u.y)*(1.-smoothstep(.78,1.,u.y))*heat*smoothstep(0.,.16,u.x)*(1.-smoothstep(.84,1.,u.x));
     vec3 col=mix(vec3(.96,.15,.018),vec3(1.,.62,.08),smoothstep(.15,.5,temp));
     col=mix(col,vec3(1.,.96,.67),smoothstep(.5,.87,temp));
     gl_FragColor=vec4(col,alpha);}`
  });
  this.fireMat=mat;
  for(let [x,y,z] of buildings)for(let j=-1;j<=1;j++){
   let l=y>2?1:.59,m=this.mesh(new T.PlaneGeometry(),mat);m.scale.set(3.5*l,5*l,1);
   m.position.set(x+l*j*.5,y+l*.84,z+l*1.43*j);this.tongues.push(m)
  }
  // Batch the entire fire line into two billboard draws. Flares are additive,
  // smoke absorbs. Their transformations stay on the GPU.
  this.haze=[];
  for(let smoke of [false,true]){
   const bill=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry()), places=[],phases=[];
   for(let [x,y,z] of buildings){
    let size=y>2?1.1:.72;
    for(let i=0;i<(smoke?4:13);i++){
     let k=smoke?3:i%3;
     let px=x+size*(random()-.5)*3.9,py=y-.9*size,pz=z+size*(random()-.5)*4.3;
     places.push(px,py,pz,size);phases.push(random(),random()*.55+.56,k);
     if(!k)this.blaze.push([px,py,pz]);
    }
   }
   bill.instanceCount=places.length/4;
   bill.setAttribute('base',new T.InstancedBufferAttribute(new Float32Array(places),4));
   bill.setAttribute('anim',new T.InstancedBufferAttribute(new Float32Array(phases),3));
   const shader=new T.ShaderMaterial({
    depthWrite:false,transparent:true,blending:smoke?T.NormalBlending:T.AdditiveBlending,
    uniforms:{clock:mat.uniforms.clock,heat:mat.uniforms.heat},
    vertexShader:`attribute vec4 base;attribute vec3 anim;uniform float clock,heat;varying vec2 st;varying vec3 col;
    void main(){
     st=uv;float k=anim.z;bool sm=k>2.5;
     float u=fract(clock*(sm?.24:anim.y)+anim.x),h=(sm?12.:4.9-k)*u*base.w;
     float r=base.w*heat*(sm?5.32:2.46)*(1.-u*u);
     vec4 p=modelViewMatrix*vec4(base.xyz+vec3(-.37*h+.25*sin(clock*11.+anim.x*35.),h,0.),1.);
     p.xy+=position.xy*vec2(r,r*(sm?1.2:1.84));
     col=sm?vec3(.051,.034,.041):(k<.5?vec3(1.,.056,.003):k<1.5?vec3(1.,.27,.007):vec3(1.,.61,.082));
     gl_Position=projectionMatrix*p;
    }`,
    fragmentShader:`varying vec2 st;varying vec3 col;void main(){
     vec2 d=st-.5;float q=clamp(1.-4.*dot(d,d),0.,1.);
     gl_FragColor=vec4(col,q*q*q*.35);
     #include <colorspace_fragment>
    }`
   });
   let mesh=this.mesh(bill,shader);mesh.frustumCulled=false;this.haze.push(mesh)
  }
  const spark=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({blending:T.AdditiveBlending,transparent:true,depthWrite:false}),360);
  spark.frustumCulled=false;spark.count=0;sc.add(spark);this.spark=spark;
  this.dummy=new T.Object3D();this.footprints=[];
  let plane=new T.PlaneGeometry(.158,.367),dirty=new T.MeshBasicMaterial({color:0x334157,transparent:true,opacity:.32,depthWrite:false,map:this.map});
  for(let i=0;i<64;i++){let m=this.mesh(plane,dirty);m.rotation.x=-PI/2;m.visible=false;this.footprints.push(m)}
  this.cursor=0;
 }
 burst(a,n,tone,speed=1,y=1.13){
  for(let i=0;i<n;i++){
   const yaw=random()*PI*2,v=(1+random()*4.8)*speed,life=.18+random()*.45;
   this.part.push({x:a.x+(random()-.5)*.43,y:y+random()*.23,z:a.z+(random()-.5)*.43,vx:sin(yaw)*v,vy:(random()*5-1)*speed,vz:cos(yaw)*v,life,age:0,color:new T.Color(tone).multiplyScalar(1+random()*1.6)});
  }
 }
 event(id,a,d){
  this.impacts.clash(id,a,d);
  const impact=(force,color,x=a)=>{
   this.shake=max(this.shake,force);this.hitLight.color.set(color);
   this.hitLight.intensity=force*220;this.hitLight.position.set(x.x,1.45,x.z+.38);
  };
  if(id==='step'){
   const m=this.footprints[this.cursor++%64],s=this.cursor%2?.14:-.14;
   m.position.set(a.x+s*cos(a.yaw),.023,a.z-s*sin(a.yaw));m.rotation.set(-PI/2,a.yaw,0,'YXZ');m.visible=true;
   this.burst(a,5,0xb9d8ef,.33,.02);
  }
  if(id==='cut'||id==='hurt'){
   this.burst(a,d.critical?29:14,0xffa15d);impact(d.critical?.125:.059,0xff9944);
   if(d.critical)this.zoom=2.4;
  }
  if(id==='parry'||id==='shatter'){this.burst(a,67,0xffc767,1.35);impact(.16,0xffd589);this.zoom=4}
  if(id==='smash'){this.burst({x:a.x+sin(a.yaw)*1.63,z:a.z+cos(a.yaw)*1.63},32,0xdbe8ff,1.15,.04);this.shake=.085}
  if(id==='block'){this.burst(a,25,0xffc18c);impact(.105,0xffb159)}
  if(id==='heal'||id==='skill'){this.burst(a,40,id==='heal'?0xa2fbcb:0x9cefff,.52,.67);impact(.072,0x91ffe1)}
  if(id==='dash'||id==='perfect')this.burst(a,26,0xbad4e1,.69,.11);
  if(id==='rage')this.burst(a,65,0xff763c,1.14,.46);
 }
 effects(p,dt){
  let t=this.time,att=this.flakes.geometry.attributes.position,ar=att.array;
  this.flakes.position.set(p.x,0,p.z);
  for(let j=0;j<ar.length;j+=3){
   ar[j]-=dt*(2.1+(j%7)*.2+.74*sin(t));ar[j+1]-=dt*(1.95+(j%9)*.136);ar[j+2]+=dt*.88;
   if(ar[j+1]<0){ar[j+1]+=16;ar[j]=random()*36-18;ar[j+2]=random()*34-17}
   if(ar[j]<-18)ar[j]+=36;if(ar[j+2]>17)ar[j+2]-=34;
  }
  att.needsUpdate=true;
  const f=this.fire;
  this.fireMat.uniforms.clock.value=t;this.fireMat.uniforms.heat.value=f;
  this.tongues.forEach(m=>m.visible=f>.01);
  this.fireLight.intensity=f*(104+10*sin(t*16)+14*sin(t*25));
  this.haze.forEach(m=>m.visible=f>.01&&p.z>-5);
  if(f>.01)for(let [x,y,z] of this.blaze){
   if(random()<dt*2.8)this.part.push({x,y:y+1,z,vx:-3*random(),vy:2+random()*4,vz:.55,age:0,life:1.8,color:new T.Color(0xff7a22)});
  }
  let ob=this.dummy,i=0;
  this.part=this.part.filter(k=>(k.age+=dt)<k.life&&k.y>-.09);
  for(let a of this.part){
   if(i>=360)break;
   a.x+=a.vx*dt;a.y+=a.vy*dt;a.z+=a.vz*dt;a.vy-=dt*(a.life>1?1:9.2);
   let sz=(1-a.age/a.life)*.028;
   ob.position.set(a.x,a.y,a.z);ob.lookAt(a.x+a.vx,a.y+a.vy,a.z+a.vz);ob.scale.set(sz,sz,sz*(a.life>1?1.75:4.75));ob.updateMatrix();
   this.spark.setMatrixAt(i,ob.matrix);this.spark.setColorAt(i++,a.color);
  }
  this.spark.count=i;if(i){this.spark.instanceMatrix.needsUpdate=true;this.spark.instanceColor.needsUpdate=true}
  this.hitLight.intensity*=exp(-17*dt);
 }
 obtain(a){
  let k=this.pool.find(x=>!x.busy&&x.kind===a.kind);
  if(!k){
   const obj=makeActor(a.kind);this.scene.add(obj.root);
   const shadow=this.mesh(new T.PlaneGeometry(2.15,1.6),new T.MeshBasicMaterial({map:this.map,color:0x06101e,depthWrite:false,transparent:true,opacity:.85}));
   shadow.rotation.x=-PI/2;let body;obj.root.traverse(m=>{if(m.material?.emissive)body=m.material});
   k={obj,shadow,body,kind:a.kind,trail:new Trail(this.scene,a.kind==='lin'?0x99e6ff:0xff9c5e)};this.pool.push(k);
  }
  k.busy=true;this.things.set(a,k);return k;
 }
 sync(b){
  const units=[b.p,...b.foes];
  for(let [a,k] of this.things)if(!units.includes(a)){
   k.busy=false;k.obj.root.visible=k.shadow.visible=k.trail.mesh.visible=false;k.trail.pts=[];this.things.delete(a);
  }
  for(let a of units)if(!this.things.has(a))this.obtain(a);
 }
 clear(){this.freeAim=false;this.impacts.reset();this.part.length=0;this.footprints.forEach(m=>m.visible=false);this.orbit=this.pitch=this.zoom=this.shake=0;this.snap=true}
 camera(b,dt,shot){
  const p=b.p,lock=this.freeAim?null:b.lock;
  let target=V(p.x,1.24,p.z),eye=V(),fov=51-this.zoom;
  if(shot){
   eye.set(...shot.eye);target.set(...shot.at);fov=shot.fov||46;
  }else{
   let D=4.45,H=1.05+this.pitch,offset=.48;
   if(lock){
    const d=Battle.dist(p,lock),a=atan2(lock.x-p.x,p.z-lock.z);
    this.orbit+=Battle.wrap(a-this.orbit)*(this.snap?1:1-exp(-dt*(d<2?5.8:8)));
    const close=sat((5.6-d)/3.4);
    D=3.9+min(2.32,d*.23)-close*1.54;H=1.74+min(1.1,d*.13)+this.pitch;offset=1.62+close*2.16;
    target.x+=sin(this.orbit)*min(2.12,d*.48);target.z-=cos(this.orbit)*min(2.12,d*.48);target.y=1.02;
    fov+=3;
   }else{target.y=1.25+this.pitch*.27}
   const s=sin(this.orbit),c=cos(this.orbit);
   let dx=-s*D+c*offset,dz=c*D+s*offset,k=1;
   const width=p.z>13?7.49:12.35;
   if(dx>0)k=min(k,(width-p.x)/dx);if(dx<0)k=min(k,(-width-p.x)/dx);
   if(dz<0)k=min(k,(-12.9-p.z)/dz);
   k=max(.47,k);if(k<.98)H+=1.35*(1-k);
   eye.set(p.x+dx*k,target.y+H,p.z+dz*k);
   if(!lock){target.x+=c*offset+s*.32;target.z+=s*offset-c*.32}
   else{target.x+=c*.08;target.z+=s*.08}
   for(let a of this.world.colliders){
    let bx=eye.x-a.x,bz=eye.z-a.z,r=hypot(bx,bz);
    if(r<a.r+.19){eye.x=a.x+(a.r+.19)*bx/(r||1);eye.z=a.z+(a.r+.19)*bz/(r||1)}
   }
  }
  // Controlled push-in for an execution, a held thrust, and the last exchange.
  if(!shot&&this.opt.shake){
   let foe=this.impacts.final||(p.action==='finisher'?p.victim:null);
   if(foe){
    let e=this.impacts.final?min(1,foe.deathAge*3.4):sin(PI*p.t);
    const a=atan2(foe.x-p.x,p.z-foe.z)-e*.39;
    const mx=.5*(p.x+foe.x),mz=.5*(p.z+foe.z);
    let o=V(mx+cos(a)*3.68,1.27+.28*e,mz+sin(a)*3.68);
    const w=p.z>13?7.5:12.6;o.x=max(-w,min(w,o.x));o.z=max(-12.42,o.z);
    if(o.distanceTo(V(mx,1.1,mz))>2.39){
     target.lerp(V(mx,1.05,mz),e);eye.lerp(o,e);fov-=6.72*e
    }
   }else if(p.holding){fov-=p.charge*4;target.y+=.11*p.charge}
  }
  this.zoom*=exp(-dt*8);this.shake*=exp(-dt*12);
  if(this.snap||!this.anchor){this.cam.position.copy(eye);this.anchor=target;this.snap=false}
  else{this.cam.position.lerp(eye,1-exp(-dt*(shot?5:17)));this.anchor.lerp(target,1-exp(-dt*(shot?6:23)))}
  const shaker=this.opt.shake?this.shake:0;
  this.cam.position.x+=(random()-.5)*shaker;this.cam.position.y+=(random()-.5)*shaker;
  this.cam.lookAt(this.anchor);this.cam.fov=shot?fov:lerp(this.cam.fov,fov,1-exp(-dt*25));this.cam.updateProjectionMatrix();this.cam.updateMatrixWorld();this.weather.update(this.time,this.fire,p,this.cam,this.opt.quality===1);
 }
 indoors(on){
  this.inside=on;
  if(on&&!this.room){
   this.room=new T.Scene();this.room.background=new T.Color(0x121519);this.interior=makeShrine(this.room);
  }
  this.snap=true;
 }
 render(b,dt,fire,shot){
  this.time+=dt;let t=this.time,p=b.p;
  this.sync(b);this.fire=lerp(this.fire,fire,1-exp(-dt*1.75));
    if(this.renderer.shadowMap.autoUpdate||this.snap||this.frameCount++%(this.economy?4:2)===0){
   this.sun.target.position.set(0,0,p.z);this.sun.position.set(14,24,p.z-16);
   this.renderer.shadowMap.needsUpdate=true;
  }
  if(this.inside)this.interior.update(t,this.fire,dt);else this.world.update(t,this.fire,dt);
  const active=this.inside?this.room:this.scene;
  for(let [a,k] of this.things){
   const {obj,shadow,body,trail}=k;if(obj.root.parent!==active){active.add(obj.root,shadow)}
   obj.root.visible=shadow.visible=a.deathAge<4.8;if(!obj.root.visible)continue;
   obj.root.position.set(a.x,-max(0,a.deathAge-4)*.99,a.z);obj.root.rotation.y=a.yaw;
   obj.pose({time:t+a.id*.63,run:a.run,phase:a.phase,runAngle:a.travel||0,action:a.action,t:a.t,combo:a.combo,side:a.side,dt});
   shadow.position.set(a.x,.032,a.z);shadow.material.opacity=a.alive?.81:.46;
   if(body){
    let heat=a.action==='slam'&&a.t<.58?.083:a.enraged?.025:0;
    body.emissive.setRGB(a.flash*3.3+heat,a.flash*1.9+heat*.09,a.flash*.83);
   }
   trail.update(a,obj,dt);
  }
  if(!this.inside){this.impacts.update(dt,b,this.things,t);this.effects(p,dt)}
  this.camera(b,dt,shot);
  if(this.opt.quality!==1&&this.opt.cinema!==false&&(!this.economy||this.opt.quality!==0||this.inside)){
   this.cinema.draw(active,this.cam,{time:t,amount:this.opt.shake?min(1,this.zoom*.31):0,interior:this.inside?1:0,frenzy:b.foes.some(a=>a.enraged)?1:0,speed:p.action==='dodge'?1:0});
  }else this.renderer.render(active,this.cam);
 }
 project(x,y,z){
  const n=V(x,y,z).project(this.cam);
  return {x:(n.x*.5+.5)*innerWidth,y:(.5-n.y*.5)*innerHeight,visible:n.z<1&&n.z>0&&Math.abs(n.x)<1.03};
 }
}
window.SnowView=SnowView;
})();
