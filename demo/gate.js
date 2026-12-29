// Wet stone courtyard. The gate, roof tiles and cliff faces are batched once per material.
(function(){
'use strict';
const T=THREE,V=(...n)=>new T.Vector3(...n),{PI,cos,sin,abs,max,min,pow}=Math,TAU=2*PI;
let seed=395;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
function canvasTexture(w,h,paint){
 const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
}
const cloudShader=`
 float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
 float noise(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 float mist(vec2 p){return .51*noise(p)+.26*noise(p*2.14)+.14*noise(p*4.51)+.07*noise(p*9.9);}
`;
window.RainGate=function(scene,renderer){
 scene.fog=new T.FogExp2(0x446477,.031);
 const mesh=(geo,m)=>{let o=new T.Mesh(geo,m);scene.add(o);return o};
 const clock={value:0},flash={value:0};
 const sky=mesh(new T.SphereGeometry(96,48,32),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
  uniforms:{t:clock,flash},vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 v;uniform float t,flash;${cloudShader}
   void main(){vec3 d=normalize(v);vec2 q=d.xz/(.15+max(0.,d.y));float c=mist(q*1.5-t*.018);
   float h=clamp(d.y,0.,1.),moon=length(d-normalize(vec3(.39,.33,-1.)));
   vec3 col=mix(vec3(.205,.338,.389),vec3(.009,.022,.055),smoothstep(.0,.6,h));
   col+=vec3(.55,.73,.8)*(.31*exp(-5.2*moon)+1.25*(1.-smoothstep(.061,.064,moon)));
   col*=.65+.76*c+.29*mist(q*3.+c);col+=flash*.6*vec3(.46,.76,1.);
   gl_FragColor=vec4(col,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`}));
 const sun=new T.DirectionalLight(0xace0ff,3.5);
 sun.position.set(6,13,-9);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);
 Object.assign(sun.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:.1,far:41});
 sun.shadow.bias=-.00045;sun.shadow.normalBias=.02;scene.add(sun);
 const fill=new T.HemisphereLight(0xafd9ff,0x695c53,.77);scene.add(fill);
 const warm=new T.DirectionalLight(0xffcc91,.69);warm.position.set(-5,4,6);scene.add(warm);
 const mat=(color,r=.76,m=.03)=>new T.MeshStandardMaterial({color,roughness:r,metalness:m});
 const stone=mat(0x576064),timber=mat(0x63312a),tile=mat(0x283f43,.45),trim=mat(0x9b7543,.4,.43),black=mat(0x211e1c),cliff=mat(0x203338);
 const ember=new T.MeshBasicMaterial({color:0xffb34c,fog:false,toneMapped:false});
 // Triplanar stone grain and damp vertical streaks on the gate timbers.
 for(const material of [stone,cliff,timber,tile]){
  material.onBeforeCompile=sh=>{
   sh.vertexShader='varying vec3 gateWorld;\n'+sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n gateWorld=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;');
   sh.fragmentShader='varying vec3 gateWorld;\n'+cloudShader+'\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 uvw=gateWorld.xz+vec2(.65,.9)*gateWorld.y;
   float grit=mist(uvw*4.2), patina=noise(uvw*92.);
   float stain=mist(vec2(17.*gateWorld.x+12.*gateWorld.z,gateWorld.y*.77));
   diffuseColor.rgb*=(.31+.79*grit+.46*patina+.26*stain)*(.61+.39*smoothstep(-.2,1.,gateWorld.y));`);
  }
 }
 const batch=new Map(),dummy=new T.Object3D(),lanterns=[];let currentLamp=null;
 function part(g,m,x,y,z,sx,sy,sz,ry=0,rz=0,rx=0){
  let a=batch.get(g);if(!a)batch.set(g,a=new Map());
  let b=a.get(m);if(!b)a.set(m,b=[]);
  dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.updateMatrix();const matrix=dummy.matrix.clone();matrix.lamp=currentLamp;b.push(matrix);
 }
 const cube=new T.BoxGeometry(),rod=new T.CylinderGeometry(.5,.5,1,12),ball=new T.SphereGeometry(.5,12,10),rock=new T.DodecahedronGeometry(.5,0);
 const box=(...a)=>part(cube,...a),pole=(...a)=>part(rod,...a);
 const veil=canvasTexture(128,128,(g,w,h)=>{const grad=g.createRadialGradient(64,64,1,64,64,64);
  for(let [p,a] of [[0,1],[.12,.62],[.29,.2],[.53,.06],[1,0]])grad.addColorStop(p,'rgba(255,255,255,'+a+')');g.fillStyle=grad;g.fillRect(0,0,w,h)});
 const halos=[];
 function glow(x,y,z,sz,color,opacity){
  const s=new T.Sprite(new T.SpriteMaterial({map:veil,transparent:true,opacity,color,blending:T.AdditiveBlending,depthWrite:false,fog:false}));
  s.position.set(x,y,z);s.scale.set(sz,sz,1);scene.add(s);halos.push([s,opacity]);return s;
 }
 const lamps=[];
 function lamp(x,y,z,hanging){
  if(hanging){
   pole(black,x,y+.86,z,.032,1.5,.032);
   part(ball,ember,x,y,z,.58,.82,.58);
   for(let k=-2;k<=2;k++)pole(k===0?trim:timber,x,y+k*.17,z,.61-abs(k)*.105,.026,.61-abs(k)*.105);
   pole(timber,x,y-.6,z,.07,.53,.07);
  }else{
   box(stone,x,y-.99,z,.73,.34,.73);box(stone,x,y-.62,z,.42,.6,.42);
   box(stone,x,y-.3,z,.74,.12,.74);box(ember,x,y,z,.47,.5,.47);
   for(let i of [-1,1])for(let j of [-1,1])box(black,x+i*.245,y,z+j*.245,.07,.54,.07);
   for(let j=0;j<4;j++)box(stone,x,y+.32+.085*j,z,.9-.18*j,.1,.9-.18*j);
   part(ball,trim,x,y+.71,z,.21,.26,.21);
  }
  glow(x,y,z,3.65,0xff6d14,.79);
 }
 function torch(x,y,z,power){
  const o=new T.PointLight(0xff8739,power,10,1.75);o.position.set(x,y,z);scene.add(o);lamps.push([o,power])
 }
 // The mountain pass recedes into a lower basin under the bridge.
 for(let i=0;i<104;i++){
  const a=TAU*i/104,r=22+rand()*26,h=5+rand()**2*31;
  for(let j=0;j<4;j++)part(rock,cliff,r*sin(a)+rand()*3,-4+h*.08,r*cos(a)+rand()*3,4+rand()*11,h*(.98+rand()*.75)+5,6+rand()*7,a,rand()*.22-.11);
 }
 for(let i=0;i<200;i++){
  const a=TAU*rand(),r=8.5+rand()*4.5;
  part(rock,stone,r*sin(a),-1.8-rand()*2,r*cos(a),1+rand()*4,3+rand()*2,1+rand()*3,a,.3*rand())
 }
 pole(stone,0,-1.21,0,16.65,2.36,16.65);
 for(let i=0;i<48;i++){
  const a=i/48*TAU,x=sin(a)*8,z=cos(a)*8;
  box(stone,x,-.17,z,1.02,.41,.64,a,.026*rand());
  if(i%4===2){
   currentLamp={x,z,parts:[],hidden:false};lanterns.push(currentLamp);
   lamp(x,1.15,z,false);currentLamp.halo=halos.at(-1)[0];currentLamp=null;
  }
  if(i%4===0)box(stone,x,.35,z,.43,.83,.43,a);
 }
 torch(-5.7,1.52,-5.6,21);torch(5.9,1.42,-5.45,23);torch(-5.5,1.35,4.8,18);torch(5.5,1.35,4.8,18);
 // Mortised timber gate with interlocking brackets, upturned eaves and ridge ornaments.
 const Z=-12.4;
 for(let j=0;j<9;j++)box(stone,0,-.11+j*.14,-8.3-j*.36,8.7-j*.24,.27,.46);
 box(stone,0,.22,Z-1.44,18,1.8,6.4);
 for(let x of [-7,-4,-2.7,2.7,4,7]){
  for(let z of [Z,Z-2.7]){
   pole(stone,x,1.35,z,.86,.46,.86);pole(timber,x,3.62,z,.54,4.61,.54);
   for(let y of [1.67,1.93,4.81,5.37])pole(trim,x,y,z,.6,.086,.6);
   for(let n=0;n<4;n++){
    box(n%2?trim:tile,x,5.1+.22*n,z,.7+n*.44,.16,.68+n*.27);
    for(let side of [-1,1])box(timber,x+side*(.34+n*.21),5.24+.22*n,z+.45,.49,.16,.88,0,side*.62)
   }
  }
  lamp(x,4.28,Z+.66,true);
 }
 for(let s of [-1,1]){
  box(timber,s*5.62,3.31,Z-.65,5.42,4.4,.35);
  for(let i=0;i<24;i++)box(black,s*(3.1+i*.22),3.21,Z-.42,.048,3.9,.044);
  for(let i=0;i<3;i++)box(trim,s*5.54,2+i*1.14,Z-.41,5.08,.058,.05);
 }
 for(let y of [4.86,5.36,5.91])box(timber,0,y,Z,15.87,.28,1.04);
 for(let level=0;level<2;level++){
  const w=level?5.62:8.25,y=5.76+level*1.74;
  if(level)box(timber,0,y-.28,Z-1,8.62,1.6,3.4);
  for(let i=-45;i<=45;i++){
   const x=i*w/45,up=pow(abs(i)/45,4);
   for(let s of [-1,1]){
    const size=2.57+up*.34;
    box(tile,x,y+.39+up*.81,Z-1.2+s*size*.49,w/43,.154,size*1.1,0,0,s*(.39-.21*up));
    pole(tile,x,y+.45+up*.81,Z-1.2+s*size*.49,.103,size*1.11,.103,0,0,PI/2+s*(.39-.21*up));
    box(trim,x,y-.14+up*1.08,Z-1.2+s*size,w/41,.088,.088);
    box(timber,x,y-.31+up*1.08,Z-1.2+s*size,w/41,.24,.19)
   }
  }
  box(tile,0,y+.97,Z-1.2,w*1.97,.24,.29);
  for(let s of [-1,1])for(let i=0;i<9;i++)
   part(ball,trim,s*(w-.23+i*.067),y+1.1+i*.072,Z-1.2,.45-i*.032,.51-i*.041,.33);
 }
 const plaque=canvasTexture(768,240,(g,w,h)=>{
  g.fillStyle='#191c1a';g.fillRect(0,0,w,h);g.strokeStyle='#b28c4e';g.lineWidth=9;g.strokeRect(8,8,w-16,h-16);g.lineWidth=2;g.strokeRect(22,22,w-44,h-44);
  g.fillStyle='#f2c578';g.font='bold 164px STKaiti,KaiTi,serif';g.textAlign='center';g.fillText('鎮  川  門',384,176);
 });
 mesh(new T.PlaneGeometry(3.45,1.08),new T.MeshBasicMaterial({map:plaque})).position.set(0,5.12,Z+1.58);
 for(const [g,items] of batch)for(const [m,arr] of items){
  const o=new T.InstancedMesh(g,m,arr.length);arr.forEach((a,i)=>{o.setMatrixAt(i,a);if(a.lamp)a.lamp.parts.push({o,i,a})});o.receiveShadow=true;scene.add(o);
 }
 // Rain darkens the joints and catches the projected reflection unevenly.
 const mirror=new T.WebGLRenderTarget(640,360,{type:renderer.extensions.has("EXT_color_buffer_float")?T.HalfFloatType:T.UnsignedByteType,depthBuffer:true});
 const refCam=new T.PerspectiveCamera(),vp=new T.Matrix4(),hero=V(),foe=V();
 const geo=new T.CircleGeometry(8.04,128);geo.rotateX(-PI/2);
 const floor=mesh(geo,new T.ShaderMaterial({
  uniforms:{t:clock,projection:{value:vp},mirror:{value:mirror.texture},h:{value:hero},b:{value:foe},flash},
  vertexShader:`varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 p;uniform mat4 projection;uniform sampler2D mirror;uniform float t,flash;uniform vec3 h,b;
   ${cloudShader}
   float ring(float radius,float width,float at){return 1.-smoothstep(width,width+.011,abs(at-radius));}
   void main(){
    vec2 v=p.xz;float r=length(v),ang=atan(v.y,v.x);
    float broad=mist(v*1.77),fine=noise(v*62.),grit=noise(v*218.);
    vec2 grid=(v+.014*(fine-.5)+.017*(broad-.5))/vec2(1.64,.84);grid.x+=.5*mod(floor(grid.y),2.);
    vec2 d=.5-abs(fract(grid)-.5);float seam=smoothstep(.003,.022,min(d.x,d.y));
    float edge=ring(6.35,.022,r)+ring(6.5,.011,r)+ring(2.6,.011,r)+ring(2.74,.011,r)+ring(2.43,.009,r);
    edge+=ring(2.3+.1*cos(12.*ang),.008,r)+ring(6.62+.04*cos(58.*ang),.012,r);
    edge+=step(.72,cos(32.*ang))*ring(6.19,.058,r)*.6;
    float dry=smoothstep(.34,.62,broad+fine*.14);
    float strata=hash(floor(grid));
    vec3 base=vec3(.055,.083,.098)*(.67+.63*strata)*(.22+1.1*broad+.2*fine+.38*grit)*(.37+.63*seam);
    base+=vec3(.28,.147,.046)*edge*(.55+.46*grit);
    vec4 clip=projection*vec4(p,1.);vec2 q=.5+.5*clip.xy/clip.w;
    vec2 drops=v*3.4;vec2 id=floor(drops);float seed=hash(id);
    vec2 z=fract(drops)-.5+.32*(vec2(seed,hash(id+9.))-.5);float age=fract(t*.98+seed*15.);
    float wave=sin(93.*(length(z)-age*.48))*(1.-smoothstep(.0,.09,abs(length(z)-age*.48)))*(1.-age);
    vec2 a=q+(.003+dry*.018)*vec2(broad+fine*.2-.6,fine-.5)+.018*z*wave;
    vec3 reflection=texture2D(mirror,a).rgb;
    reflection+=(texture2D(mirror,a+vec2(.002,.009)*dry).rgb+texture2D(mirror,a-vec2(.002,.009)*dry).rgb);
    float f=pow(1.-abs(normalize(cameraPosition-p).y),3.);
    vec3 col=mix(base,reflection/3.,min(.72,.045+f*.43+(1.-dry)*.34));
    col+=vec3(.095,.13,.16)*abs(wave)*(.45+f);
    float ao=1.-.87*exp(-3.8*dot(v-h.xz,v-h.xz))-.86*exp(-1.57*dot(v-b.xz,v-b.xz));
    col*=max(ao,.12)*(.62+.38*smoothstep(.03,.44,7.97-r));col+=flash*.08;
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`}));
 const rainPos=new Float32Array(1400*6),rainGeo=new T.BufferGeometry();
 for(let i=0;i<rainPos.length;i+=6){
  const x=rand()*24-12,z=rand()*23-12,y=rand()*11;
  rainPos.set([x,y,z,x+.039,y-.23-rand()*.2,z+.02],i)
 }
 rainGeo.setAttribute('position',new T.BufferAttribute(rainPos,3));
 const rain=new T.LineSegments(rainGeo,new T.LineBasicMaterial({color:0xbad7ef,transparent:true,opacity:.19,depthWrite:false,blending:T.AdditiveBlending}));scene.add(rain);
 const mistTex=canvasTexture(512,128,(g,w,h)=>{
  for(let i=0;i<370;i++){
   g.globalAlpha=.021;const x=rand()*w,y=h/2+rand()*24-12;const grad=g.createRadialGradient(x,y,0,x,y,48);
   grad.addColorStop(0,'#c9dae1');grad.addColorStop(1,'#a3bfca00');g.fillStyle=grad;g.fillRect(x-50,y-50,100,100)
  }
 });
 const clouds=[];
 for(let i=0;i<13;i++){
  const a=i*TAU/13,s=new T.Sprite(new T.SpriteMaterial({map:mistTex,transparent:true,depthWrite:false,opacity:.31,fog:false}));
  s.position.set(sin(a)*14,.54+rand()*1.3,cos(a)*14);s.scale.set(21,3.36,1);scene.add(s);clouds.push([s,s.position.x]);
 }
 const grove=window.Grove?.(scene);let frame=0;
 const sink=new T.Matrix4().makeTranslation(0,-20,0);
 function hideObstructions(camera,p){
  // Keep the hero visible when a backwards roll pushes the camera outside the ring.
  const dx=camera.x-p.x,dz=camera.z-p.z,len=dx*dx+dz*dz;
  for(const lamp of lanterns){
   const t=((lamp.x-p.x)*dx+(lamp.z-p.z)*dz)/(len||1);
   const occluded=t>0&&t<1.15&&Math.hypot(lamp.x-p.x-dx*t,lamp.z-p.z-dz*t)<(lamp.hidden?1.9:1.58);
   if(occluded===lamp.hidden)continue;
   lamp.hidden=occluded;lamp.halo.visible=!occluded;
   for(const {o,i,a} of lamp.parts){o.setMatrixAt(i,occluded?sink:a);o.instanceMatrix.needsUpdate=true}
  }
 }
 return function(time,dt,camera,player,enemy){
  hideObstructions(camera.position,player);clock.value=time;hero.copy(player);foe.copy(enemy);grove?.(time,dt);
  const lightning=time%19.7;flash.value=lightning>14&&lightning<14.5?pow(max(0,sin((lightning-14)*37)),6)*.92:0;
  sun.intensity=3.5+flash.value*5;
  for(let [o,p] of lamps)o.intensity=p*(1+.05*sin(time*10+p)+.04*sin(time*17+p));
  for(let [s,p] of halos)s.material.opacity=p*(1+.085*cos(time*8+s.position.x));
  for(let [s,x] of clouds)s.position.x=x+sin(time*.35+s.position.z)*2;
  for(let i=0;i<rainPos.length;i+=6){
   const y=dt*(11+i%7);
   for(let j=i;j<i+6;j+=3){rainPos[j]+=y*.114;rainPos[j+1]-=y}
   if(rainPos[i+1]<0){rainPos[i+1]+=11;rainPos[i+4]+=11;rainPos[i]-=1.254;rainPos[i+3]-=1.254}
  }
  rainGeo.attributes.position.needsUpdate=true;
  if(frame++%2===0||dt===0){
   refCam.copy(camera);refCam.position.y*=-1;const dir=camera.getWorldDirection(V());dir.y*=-1;
   refCam.up.set(0,-1,0);refCam.lookAt(dir.add(refCam.position));refCam.updateMatrixWorld();
   vp.multiplyMatrices(refCam.projectionMatrix,refCam.matrixWorldInverse);
   floor.visible=rain.visible=false;
   renderer.setRenderTarget(mirror);renderer.render(scene,refCam);renderer.setRenderTarget(null);
   floor.visible=rain.visible=true;
  }
 }
};
})();
