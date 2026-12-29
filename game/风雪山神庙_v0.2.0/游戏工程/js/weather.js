// Weather lives in world space. Wind carries spindrift across the road and stirs the ground fog.
(function(){
'use strict';
const T=THREE,{PI,sin,cos}=Math;
const noise=`
 float hash(vec2 q){vec3 a=fract(vec3(q.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float noise(vec2 p){
  vec2 f=fract(p);p=floor(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(p),hash(p+vec2(1.,0.)),f.x),mix(hash(p+vec2(0.,1.)),hash(p+1.),f.x),f.y);
 }
 float fbm(vec2 p){return noise(p)*.54+noise(p*2.21+4.04)*.26+noise(p*5.23+6.8)*.13+noise(p*10.1+1.064)*.07;}
`;
class Winter{
 constructor(scene){
  this.time={value:0};this.fire={value:0};this.player={value:new T.Vector2()};
  this.sky=new T.Mesh(new T.SphereGeometry(122,32,16),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,uniforms:{clock:this.time},
   vertexShader:'varying vec3 direction;void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec3 direction;uniform float clock;
   `+noise+`
   void main(){
    vec3 d=normalize(direction);
    float h=max(.0,d.y);
    float moon=distance(d,normalize(vec3(.313,.276,-1.)));
    vec2 sky=d.xz/(.11+h)+vec2(clock*.0146,0.);
    float n=fbm(sky*2.),n2=fbm(sky*4.6+vec2(clock*.025,1.));
    vec3 c=mix(vec3(.058,.128,.193),vec3(.005,.013,.033),smoothstep(.04,.6,h));
    c+=vec3(.049,.069,.088)*(n2*.63+.37*n);
    float disk=1.-smoothstep(.038,.0394,moon);
    float glow=.18*exp(-moon*4.85)+.51*exp(-moon*17.);
    c+=vec3(.68,.845,1.12)*(disk*(1.33-.39*fbm(d.xy*124.))+glow);
    vec3 cloud=mix(vec3(.015,.046,.069),vec3(.109,.178,.248),n2);
    c=mix(c,cloud,smoothstep(.478,.78,n)*.84);
    c+=vec3(.046,.072,.096)*pow(n,4.);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`
  }));this.sky.renderOrder=-100;scene.add(this.sky);
  // Vary snow cover and valley depth rather than using a single repeating horizon.
  let seed=18698;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  let arr=[],colors=[];
  for(let k=0;k<3;k++){
   const n=233,h=5.6+k*2.76,r=40+k*13;let last;
   for(let i=0;i<=n;i++){
    let a=i*2*PI/n;
    let height=h+sin(a*8+k*1.65)*2.04+2.1*sin(a*5-k)+1.47*cos(a*22)+sin(a*41)*.66+1.51*rnd();
    let ridge=r+3.8*sin(a*7-k)+2.2*cos(a*5+k);let now=[];
    for(let row=0;row<=5;row++){
     let s=ridge-row*1.38,yy=height-row*(height+10)*.2;
     now.push([sin(a)*s,yy,cos(a)*s+11]);
    }
    if(last)for(let j=0;j<5;j++){
     const shade=(.88+.16*k+.17*rnd()-.041*j)*(j===0&&k&&rnd()<.36?1.26:1);
     let tone=new T.Color([0x20394d,0x2b475d,0x365268][k]).multiplyScalar(shade);
     for(let vertex of [last[j],now[j],now[j+1],now[j+1],last[j+1],last[j]]){
      arr.push(...vertex);colors.push(tone.r,tone.g,tone.b)
     }
    }
    last=now;
   }
  }
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(arr,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const mountain=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,fog:false}));scene.add(mountain);
  const mistMat=new T.ShaderMaterial({
   side:T.DoubleSide,transparent:true,depthWrite:false,
   uniforms:{clock:this.time,fire:this.fire,player:this.player},vertexShader:`
    varying vec2 st;varying vec3 pos;varying float eyeDepth;
    void main(){
     st=uv;pos=(modelMatrix*vec4(position,1.)).xyz;
     vec4 eye=viewMatrix*vec4(pos,1.);eyeDepth=-eye.z;
     gl_Position=projectionMatrix*eye;
    }`,
   fragmentShader:`varying vec2 st;varying vec3 pos;varying float eyeDepth;
    uniform float fire,clock;uniform vec2 player;`+noise+`
    void main(){
     vec2 q=pos.xz*vec2(.18,.327)+vec2(clock*.84,-clock*.245)+vec2(pos.y*.63,pos.y*1.14);
     float n=fbm(q+vec2(0.,.67*noise(q*1.79+clock*.28)));
     float w=smoothstep(0.,.43,st.y)*(1.-smoothstep(.42,1.,st.y));
     float a=smoothstep(.324,.814,n)*w*smoothstep(.0,.25,st.x)*smoothstep(.0,.25,1.-st.x);
     a*=smoothstep(1.6,5.,eyeDepth)*mix(.205,.56,smoothstep(6.,15.,eyeDepth));
     vec3 col=mix(vec3(.28,.413,.58),vec3(.62,.26,.117),fire*(1.-smoothstep(2.,11.,distance(pos.xz,vec2(-8.,25.)))));
     gl_FragColor=vec4(col,a);
     #include <colorspace_fragment>
    }`
  });
  this.mist=new T.Group();scene.add(this.mist);
  const plane=new T.PlaneGeometry(1,1);
  for(let i=0;i<16;i++){
   const m=new T.Mesh(plane,mistMat),side=i%2?1:-1;
   m.rotation.y=i<6?0:PI*.5+side*.3;
   m.position.set(i<6?0:side*(6.75+3*rnd()),.15+1.04*rnd(),i<6?-14+i*11:-9+Math.floor((i-6)/2)*11);
   m.scale.set(i<6?36:18,1.45+2.14*rnd(),1);this.mist.add(m)
  }
  // Narrow moving bands of powder along the ground. All ribbons in one draw.
  let vertices=[],indices=[],uv=[];
  for(let i=0;i<51;i++){
   const N=13,x=rnd()*50-25,z=rnd()*64-18,h=.14+rnd()*.35,l=3.8+rnd()*8.6;
   for(let j=0;j<N;j++){
    let f=j/(N-1),k=vertices.length/3;
    for(let a=0;a<2;a++){vertices.push(x+f*l,z-l*f*.23,h*(a+.15*sin(i+f*6.)));uv.push(f,a)}
    if(j)indices.push(k-2,k-1,k,k-1,k,k+1);
   }
  }
  g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);
  this.drift=new T.Mesh(g,new T.ShaderMaterial({
   uniforms:{clock:this.time},side:T.DoubleSide,transparent:true,depthWrite:false,
   vertexShader:`uniform float clock;varying vec2 q;varying float a;
   void main(){float speed=3.78+sin(clock*1.18);float x=mod(position.x-clock*4.32-1.36*sin(clock*1.18),50.)-25.;
    float f=sin(uv.x*3.14159);
    float y=.012+position.z*f+.12*abs(sin(position.y*7.+clock*2.+uv.x*3.14));
    q=uv;a=f*f*(.18+.09*sin(position.y*.68+clock))*(1.-smoothstep(10.,18.,abs(x)));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(x,y,position.y,1.);
   }`,
   fragmentShader:`varying vec2 q;varying float a;void main(){gl_FragColor=vec4(.495,.633,.87,a*pow(1.-q.y,2.7));
   #include <colorspace_fragment>
   }`
  }));this.drift.frustumCulled=false;scene.add(this.drift);
 }
 update(t,fire,p,cam,low){
  this.time.value=t;this.fire.value=fire;this.player.value.set(p.x,p.z);
  this.sky.position.copy(cam.position);this.mist.visible=!low;this.drift.visible=!low;
 }
}
window.Winter=Winter;
})();
