/* Half-resolution obscurance and light spill. A final pass applies film contrast
   and a radial impulse at impact. The low graphics tier bypasses this entirely. */
(function(){
'use strict';
const T=THREE;
const vertex=`varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const prep=`
varying vec2 v;
uniform vec2 uvStep; uniform sampler2D source, zTex;
uniform float near, far;
float viewZ(vec2 p){float d=textureLod(zTex,p,0.).r;return near*far/(far+d*(near-far));}
float ambient(vec2 uv){
 float z=viewZ(uv);
 if(z>32.)return 1.;
 float rad=clamp(110./z,3.,32.);
 vec2 dir=vec2(.37,.932);
 float sum=0.;
 // Occlusion in pairs cancels slowly varying gradients on sloping surfaces.
 for(int i=0;i<5;i++){
  vec2 off=dir*uvStep*rad*(.22+.16*float(i));
  float a=z-viewZ(uv+off),b=z-viewZ(uv-off);
  float bias=.009+.002*z;
  float r=(.18+.093*float(i));
  vec2 pair=vec2(a,b);
  vec2 occ=clamp((pair-bias)*12.,0.,1.)*(1.-smoothstep(vec2(.11),vec2(r*1.9),abs(pair)));
  float concavity=clamp((a+b-bias)*12.,0.,1.);
  sum+=dot(occ,vec2(.5))*(.36+.64*concavity);
  dir=mat2(.087,.996,-.996,.087)*dir;
 }
 return max(.54,1.-sum*.25);
}
void main(){
 vec3 a=texture2D(source,v+uvStep*vec2(1.,1.)).rgb;
 vec3 b=texture2D(source,v+uvStep*vec2(-1.,1.)).rgb;
 vec3 c=texture2D(source,v+uvStep*vec2(1.,-1.)).rgb;
 vec3 d=texture2D(source,v-uvStep).rgb;
 vec3 hi=(a+b+c+d)*.25;
 float m=max(hi.r,max(hi.g*.86,hi.b*.64));
 gl_FragColor=vec4(hi*smoothstep(.27,.91,m),ambient(v));
}`;
const blur=`
varying vec2 v;
uniform sampler2D source;uniform vec2 axis;
void main(){
 vec4 cur=texture2D(source,v);
 vec3 halo=cur.rgb*.22;
 for(int k=1;k<=4;k++){
  float x=float(k);
  vec2 off=axis*(x*x*.93+.56);
  halo+=(texture2D(source,v+off).rgb+texture2D(source,v-off).rgb)*(.185-.035*x);
 }
 float contact=cur.a*.5+(texture2D(source,v+axis*.92).a+texture2D(source,v-axis*.92).a)*.25;
 gl_FragColor=vec4(halo,contact);
}`;
const finish=`
varying vec2 v;uniform vec2 uvStep;uniform sampler2D source, glow;
uniform float time, amount, interior, frenzy, speed;
vec3 curve(vec3 x){return (x*(2.22*x+.107))/(x*(2.21*x+.45)+.183);}
void main(){
 vec2 d=v-.5;float r=dot(d,d);vec3 raw=texture2D(source,v).rgb;
 vec4 h=texture2D(glow,v);
 vec2 along=d*amount*r*.049;
 vec3 sharp=(texture2D(source,v+vec2(uvStep.x,0.)+along).rgb+texture2D(source,v-vec2(uvStep.x,0.)-along).rgb
          +texture2D(source,v+vec2(0.,uvStep.y)+2.*along).rgb+texture2D(source,v-vec2(0.,uvStep.y)-2.*along).rgb)*.25;
 raw=mix(raw,sharp,clamp(speed*1.6*r+amount*.7-.15,-.16,.78));
 // Linear lighting, split tone between snow shadows and candlelight.
 vec3 scene=max(vec3(.0),raw*h.a + h.rgb*vec3(.59,.47,.37));
 vec3 rgb=curve(scene*mix(1.032,1.16,interior));
 float y=dot(rgb,vec3(.229,.661,.11));
 vec3 ink=mix(vec3(.004,.012,.02),vec3(.012,.007,.003),interior);
 rgb+=ink*(1.-smoothstep(0.,.19,y));
 rgb*=mix(vec3(.88,.99,1.075),vec3(1.,.98,.935),smoothstep(.18,.8,scene.r));
 rgb=mix(vec3(y),rgb,.947+frenzy*.118);
 rgb*=1.-r*r*.6;
 rgb=pow(max(rgb,vec3(0.)),vec3(.477));
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy+fract(time)*341.,vec2(.06711,.005838))));
 gl_FragColor=vec4(rgb+(grain-.5)*.0175,1.);
}`;
class Cinema{
 constructor(renderer,fast){
  this.r=renderer;this.fast=fast;
  this.main=new T.WebGLRenderTarget(1,1,{depthBuffer:true,stencilBuffer:false,samples:fast?4:2});
  this.main.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
  this.a=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  this.b=this.a.clone();
  const dim=new T.Vector2(1,1);this.dim=dim;
  const mat=(shader,props)=>new T.ShaderMaterial({
    uniforms:Object.fromEntries(Object.entries(props).map(([k,x])=>[k,{value:x}])),
    vertexShader:vertex,fragmentShader:shader,depthTest:false,depthWrite:false
  });
  this.pre=mat(prep,{uvStep:dim,source:this.main.texture,zTex:this.main.depthTexture,near:.08,far:155});
  this.blur=mat(blur,{source:this.a.texture,axis:new T.Vector2()});
  this.final=mat(finish,{uvStep:dim,source:this.main.texture,glow:this.a.texture,time:0,amount:0,interior:0,frenzy:0,speed:0});
  this.sc=new T.Scene();this.camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const g=new T.PlaneGeometry(2,2);
  this.quad=new T.Mesh(g,this.pre);this.quad.frustumCulled=false;this.sc.add(this.quad);
 }
 pass(m,target){this.quad.material=m;this.r.setRenderTarget(target);this.r.render(this.sc,this.camera)}
 draw(scene,camera,opt){
  const w=this.r.domElement.width,h=this.r.domElement.height;
  if(w!==this.main.width||h!==this.main.height){
   this.main.setSize(w,h);this.a.setSize(Math.ceil(w/2),Math.ceil(h/2));this.b.setSize(this.a.width,this.a.height);this.dim.set(1/w,1/h);
  }
  this.r.setRenderTarget(this.main);this.r.render(scene,camera);
  this.pass(this.pre,this.a);
  const u=this.blur.uniforms;u.axis.value.set(1/this.a.width,0);u.source.value=this.a.texture;this.pass(this.blur,this.b);
  u.axis.value.set(0,1/this.a.height);u.source.value=this.b.texture;this.pass(this.blur,this.a);
  const f=this.final.uniforms;
  for(const k of ['time','amount','interior','frenzy','speed'])f[k].value=opt[k]||0;
  this.pass(this.final,null);
 }
}
window.Cinema=Cinema;
})();
