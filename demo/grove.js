/* Autumn at the ferry. Twisted maples, brocade offerings and a light fall
 * of leaves. All positions in metres, all mesh and surface data local. */
(()=>{
'use strict';
const T=THREE,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const {sin,cos,PI,min,max,abs,floor}=Math,TAU=PI*2,up=V(0,1,0);
const sat=t=>min(1,max(0,t)),mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>sat(t)**2*(3-2*sat(t));
const tone=n=>new T.Color(n);
function seed(n){return ()=>((n=n*16807%2147483647)/2147483647)}
// A hand-shaped seven-lobe silhouette. The small-scale veins remain visible
// on the windblown leaves that pass near the camera.
function maple(){
 const paper=document.createElement('canvas');paper.width=paper.height=256;
 const c=paper.getContext('2d');c.translate(128,0);
 const side=[[0,5],[9,29],[14,21],[14,47],[26,37],[21,65],[33,54],[27,89],
  [43,67],[43,81],[69,51],[65,65],[94,42],[78,73],[92,69],[68,91],[79,89],
  [49,121],[80,116],[73,126],[106,116],[96,127],[126,121],[105,139],[114,143],
  [87,150],[100,157],[51,156],[67,174],[57,173],[81,197],[52,185],[58,196],
  [22,176],[23,184],[0,169]];
 c.beginPath();for(const [x,y] of side)c.lineTo(x,y);
 for(const [x,y] of side.slice().reverse())c.lineTo(-x,y);
 const g=c.createLinearGradient(0,6,0,183);g.addColorStop(0,'#ffc386');g.addColorStop(.55,'#ffffff');g.addColorStop(1,'#bfa382');
 c.fillStyle=g;c.fill();
 c.strokeStyle='#f2c884';c.lineWidth=2.6;
 for(const s of [-1,1])for(const [x,y] of [[0,14],[84,55],[113,129],[64,185]]){
  c.beginPath();c.moveTo(0,169);c.quadraticCurveTo(x*s*.21,y*.48+89,x*s,y);c.stroke()
 }
 c.strokeStyle='#dab285';c.lineWidth=4.5;c.beginPath();c.moveTo(0,163);c.quadraticCurveTo(-8,221,0,258);c.stroke();
 const map=new T.CanvasTexture(paper);map.colorSpace=T.SRGBColorSpace;return map
}
function bark(){
 const n=256,a=new Uint8Array(n*n*4),rnd=seed(94147),f=Float32Array.from({length:n*n},rnd);
 function noise(x,y,s,t){
  const u=floor(x*=s),v=floor(y*=t),p=ease(x-u),q=ease(y-v);
  const get=(i,j)=>f[(i+s)%s+n*((j+t)%t)];
  return mix(mix(get(u,v),get(u+1,v),p),mix(get(u,v+1),get(u+1,v+1),p),q)
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const a0=x/n,b=y/n,w=a0+.042*noise(a0,b,6,4)+.013*noise(a0,b,19,21);
  const h=.43*noise(w,b,29,6)+.26*noise(w,b,48,9)+.17*noise(w,b,14,4)+.14*rnd();
  const k=(x+n*y)*4,l=.39+.73*h-.38*ease((.41-h)*10),m=ease((noise(w,b,9,16)+.16*rnd()-.77)*7);
  a[k]=min(255,236*l+32*m);a[k+1]=min(255,219*l+74*m);a[k+2]=min(255,207*l+65*m);a[k+3]=255;
 }
 const t=new T.DataTexture(a,n,n);t.wrapS=t.wrapT=T.RepeatWrapping;
 t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;
 return t
}
function batch(){
 const p=[],uv=[],colors=[],idx=[];
 function vertex(v,c,u,w,tint=1){
  p.push(v.x,v.y,v.z);colors.push(tint*c.r,tint*c.g,tint*c.b);uv.push(u,w);return p.length/3-1;
 }
 function quad(a,b,c,d){idx.push(a,b,c);if(d!==a)idx.push(a,c,d)}
 function geometry(){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();return g
 }
 return {vertex,quad,geometry}
}
// Leaves within a spray share a low-frequency bend so that the stems stay
// attached. On the leaf blade itself, a faster gust rolls the shoulders.
function breeze(material,timer,leaves){
 material.customProgramCacheKey=()=>leaves?'maple-v1':'gnarled-bough-v1';
 material.onBeforeCompile=shader=>{
  shader.uniforms.season=timer;
  shader.vertexShader='uniform float season;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    float t=season;
    float h=smoothstep(1.5,7.0,position.y);
    float b=sin(t*1.79+.76*position.x+.38*position.z)+.43*sin(t*2.97+position.z+.528*position.y);
    transformed.x+=h*h*(.054*b+.027);
    transformed.y+=h*.018*b;
    ${leaves?`
    float flutter=sin(5.04*t+position.x*4.3+position.z*3.22-position.y*1.31);
    transformed.y+=uv.y*(.044*flutter+.02*b);
    transformed.x+=uv.y*.026*flutter;
    transformed.z+=uv.y*.018*sin(t*3.31+position.y*7.4);
    `:''}
  `);
  if(leaves)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    outgoingLight+=diffuseColor.rgb*(.278+.243*(1.-abs(dot(normal,normalize(vViewPosition)))));
    #include <opaque_fragment>
  `)
 }
}
function weave(){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;
 const c=canvas.getContext('2d'),rng=seed(141994);
 for(let j=0;j<4;j++){
  const x=j*128;c.fillStyle=['#941d14','#6c1212','#a22719','#801c13'][j];c.fillRect(x,0,128,512);
  c.strokeStyle='#d49354';c.lineWidth=1.9;c.strokeRect(x+16,-10,96,510);
  c.strokeStyle='#87371b';c.lineWidth=6;c.strokeRect(x+9,-10,110,521);
  c.fillStyle='#eabd78';c.textAlign='center';c.font='75px KaiTi, FangSong, serif';
  const line=['平安','归舟','渡','无恙'][j];
  for(let k=0;k<line.length;k++)c.fillText(line[k],x+65,171+91*k);
  c.strokeStyle='#bf7f48';c.lineWidth=3;c.strokeRect(x+43,306,42,42);
  c.fillStyle='#bc7342';c.fillRect(x+52,311,8,27);c.fillRect(x+68,316,8,24);
  for(let i=0;i<1500;i++){
   c.fillStyle=rng()>.5?'rgba(244,192,134,.13)':'rgba(23,14,11,.23)';
   c.fillRect(x+rng()*128,rng()*512,1+rng()*3,1+rng()*2.7)
  }
 }
 const tx=new T.CanvasTexture(canvas);tx.colorSpace=T.SRGBColorSpace;return tx
}
window.Grove=scene=>{
 const group=new T.Group();group.name='渡头枫树';scene.add(group);
 const grey=tone(0x615451),sepia=tone(0x624b3b),moss=tone(0x585f45),wood=batch(),foliage=batch();
 const timer={value:0},tapes=[],rnd=seed(19840),leafMap=maple();
 const reds=[0xab2819,0xc43d1a,0x82201a,0x782221,0xe85d29,0x921c11,0x70231d,0xe47c30].map(tone);
 const bronze=[0xae4321,0x8b311d,0x953821,0x77331f,0x89512c,0xc5662f,0xc59148,0x8e391d].map(tone);

 function add(geometry,material,shadow=true){
  const mesh=new T.Mesh(geometry,material);mesh.castShadow=shadow;mesh.receiveShadow=true;
  group.add(mesh);return mesh
 }
 function twig(points,n=6,k=1,tint=sepia,ridge=.046){
  const curve=new T.CatmullRomCurve3(points.map(v=>V(...v)));
  const steps=(points.length-1)*k,taper=points[0][3],X=V(1,0,0);
  let old,first,arc=0,last;
  for(let i=0;i<=steps;i++){
   const t=i/steps,p=curve.getPoint(t),j=min(points.length-2,floor(i/k));
   const dir=curve.getTangent(t);
   if(abs(dir.dot(X))>.977)X.set(0,0,1);
   X.addScaledVector(dir,-X.dot(dir)).normalize();
   const Y=dir.clone().cross(X),r=mix(points[j][3],points[j+1][3],(i-j*k)/k);
   const angle=t*(.55+ridge*3);
   if(old)arc+=old.distanceTo(p);
   old=p;
   for(let a=0;a<=n;a++){
    const phi=TAU*a/n+angle;
    const variation=1+ridge*(cos(7*phi+angle)*.78+sin(4*phi+t*2)+rnd()*.61);
    const normal=X.clone().multiplyScalar(cos(phi)).addScaledVector(Y,sin(phi));
    const age=normal.y*.182+.938+.072*rnd();
    const c=normal.y>.54&&r>.114&&rnd()>.48?moss:tint;
    const id=wood.vertex(p.clone().addScaledVector(normal,r*variation),c,a/n*max(.28,TAU*taper*1.652),arc*.713,age);
    if(!a)first=id;else if(i)wood.quad(last+a-1,last+a,id,id-1);
   }
   if(!i&&taper>.017){for(let l=1;l<n-1;l++)wood.quad(first,first+l+1,first+l,first)}
   last=first
  }
  return curve
 }
 // A folded leaf has a central keel and two independent side planes.
 function leaf(b,p,len,yaw,pitch,roll,c,tint=1){
  const axis=V(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch));
  const span=V(cos(yaw),0,-sin(yaw)).applyAxisAngle(axis,roll);
  const normal=axis.clone().cross(span);
  const bottom=p,top=p.clone().addScaledVector(axis,len),r=len*.417;
  const k=b.vertex(bottom.clone().addScaledVector(span,-r),c,0,0,tint);
  b.vertex(bottom.clone().addScaledVector(normal,-.071*len),c,.5,0,tint*.811);
  b.vertex(bottom.clone().addScaledVector(span,r),c,1,0,tint*.91);
  b.vertex(top.clone().addScaledVector(span,-r),c,0,1,tint*.946);
  b.vertex(top,c,.5,1,tint*1.09);
  b.vertex(top.clone().addScaledVector(span,r),c,1,1,tint);
  b.quad(k,k+1,k+4,k+3);b.quad(k+1,k+2,k+5,k+4)
 }
 function fork(at,vector,len,depth,colors){
  const theta=atan(vector),sign=rnd()>.5?1:-1;
  const mid=at.clone().addScaledVector(vector,len*.36).add(V((rnd()-.5)*.28*len,.094*len,(rnd()-.5)*.33*len));
  const turn=(rnd()-.5)*.76;
  const d=vector.clone().applyAxisAngle(up,turn);
  const end=mid.clone().addScaledVector(d,len*.624);
  end.y+=len*(rnd()-.53)*.31;
  const radius=len*(depth===2?.044:depth===1?.031:.024);
  const branch=twig([[...at.toArray(),radius],[...mid.toArray(),radius*.694],[...end.toArray(),max(.001,radius*.106)]],depth?6:4);
  if(depth){
   const n=depth===2?4:3;
   for(let i=0;i<n;i++){
    const a=theta+sign*(i%2?-1:1)*(.417+rnd()*.867)*(i===n-1?.26:1);
    const v=V(sin(a),vector.y*.334+(rnd()-.411)*.853,cos(a)).normalize();
    fork(branch.getPoint(.29+.71*(i/(n-1))),v,len*(.38+rnd()*.363),depth-1,colors);
   }
   return
  }
  const f=.712+rnd()*.528;
  const count=4+floor(rnd()*7);
  for(let i=0;i<count;i++){
   const angle=theta+(i%2?1:-1)*(.363+rnd()*1.275);
   leaf(foliage,branch.getPoint(.146+.854*i/count),.107+rnd()*.157,angle,(rnd()-.612)*1.63,(rnd()-.5)*1.92,colors[floor(rnd()*colors.length)],f)
  }
 }
 function atan(v){return Math.atan2(v.x,v.z)}
 function bough(points,count=4,length=1.61,colors=reds){
  const path=twig(points,points[0][3]>.24?16:10,3,grey,.106);
  const off=rnd()>.5?1:-1;
  for(let i=0;i<count;i++){
   const t=count===1?1:.363+.637*i/(count-1),dir=path.getTangent(t);
   const a=atan(dir)+off*(i%2?-1:1)*(.72+.57*rnd())*(i===count-1?.29:1);
   const v=V(sin(a),(.79*rnd()-.317)+dir.y*.47,cos(a)).normalize();
   fork(path.getPoint(t),v,length*(.787+.421*rnd()),2,colors)
  }
  return path
 }

 function roots(p){
  for(let i=0;i<11;i++){
   const a=i*2.397,v=V(sin(a),0,cos(a)),r=.118+rnd()*.217;
   const out=(t,y)=>[p[0]+v.x*t,y,p[2]+v.z*t];
   twig([[...out(.17,1+rnd()*.29),r*.119],[...out(.454,.45),r*.849],
    [...out(.737,.144),r],[...out(1.03,.092),r*.61],[...out(1.48+rnd()*.438,-.048),r*.371],[...out(2.21,-.212),.007]],9,2,grey,.153)
  }
 }
 function snag(p,dx,dy,dz,r){
  const [x,y,z]=p;
  twig([[x,y,z,r],[x+dx*.45,y+dy*.438,z+dz*.386,r*.661],
   [x+dx*.62,y+dy*.738,z+dz*.735,r*.428],[x+dx,y+dy,z+dz,.003]],7,3,grey,.066);
  twig([[x+dx*.623,y+dy*.738,z+dz*.735,r*.217],
   [x+dx*.733,y+dy*.83,z+dz*.68,r*.112],[x+dx*.984,y+dy*.853,z+dz*.524,.002]],5)
 }
 function offering(path,t,length,width,style){
  const pin=path.getPoint(t),yaw=atan(path.getTangent(t));
  const a=pin.toArray();
  const r=.09+width*.32;
  const before=path.getPoint(max(0,t-.022)),after=path.getPoint(min(1,t+.022));
  twig([[...before.toArray(),r],[...a,r*1.17],[...after.toArray(),r]],10,2,tone(0x8c1f19));
  pin.y-=r*.84;
  tapes.push({pin,length,width,style,phase:rnd()*TAU,yaw})
 }
 roots([-9,0,-4]);roots([10,0,-6]);
 twig([[-9,-.35,-4,.749],[-9,.185,-4,.711],[-9.025,.931,-4.064,.52],[-8.804,1.75,-4.061,.501],
  [-8.147,2.675,-4.23,.43],[-8.06,3.567,-4.167,.392],[-8.353,4.56,-4.22,.276],
  [-8.038,5.932,-4.33,.229],[-7.62,6.37,-4.45,.157],[-7.78,7.65,-4.15,.014]],24,5,grey,.098);
 // Twisted, exposed root-over-bark fluting at the foot of the old tree.
 for(let i=0;i<7;i++){
  const a=i*TAU/7,u=sin(a),v=cos(a);
  twig([[-9+.816*u,-.043,-4+.816*v,.173],[-8.965+.504*u,.987,-4.061+.497*v,.138],
   [-8.827+.461*u,1.761,-4.062+.447*v,.111],[-8.179+.397*u,2.682,-4.241+.394*v,.059],
   [-8.054+.319*u,3.477,-4.17+.324*v,.02]],9,3,grey,.177)
 }
 const west=bough([[-8.192,2.61,-4.21,.33],[-7.334,3.195,-4.168,.273],[-6.598,3.467,-4.49,.229],
  [-5.917,3.973,-4.547,.169],[-4.849,4.066,-4.11,.114],[-4.272,4.37,-4.039,.077],[-3.497,4.477,-4.222,.008]],4,1.14);
 offering(west,.631,1.102,.169,0);offering(west,.701,.763,.123,2);
 offering(west,.792,1.48,.148,3);offering(west,.878,.587,.103,1);
 bough([[-6.569,3.469,-4.47,.156],[-6.453,4.292,-4.128,.119],[-6.052,4.604,-3.83,.087],
  [-5.773,4.802,-3.127,.062],[-4.549,5.076,-2.663,.01]],4,1.02);
 snag([-5.918,3.965,-4.543],1.326,-.134,-.147,.053);
 bough([[-8.178,2.681,-4.222,.201],[-8.064,2.827,-3.264,.176],[-8.475,3.478,-2.527,.112],
  [-8.125,3.722,-1.349,.077],[-8.552,4.052,-.721,.009]],4,1.238);
 bough([[-8.324,4.561,-4.222,.236],[-7.367,5.022,-4.67,.204],[-6.353,5.64,-5.138,.172],
  [-5.717,5.73,-5.948,.151],[-4.482,6.073,-6.15,.128],[-3.062,6.036,-6.63,.087],
  [-2.479,6.29,-6.81,.041],[-1.17,6.483,-6.542,.009]],6,1.534);
 bough([[-4.49,6.07,-6.135,.113],[-4.052,6.478,-5.876,.098],[-3.135,6.813,-5.094,.074],
  [-2.812,6.814,-4.163,.061],[-1.807,6.676,-3.557,.009]],4,1.14);
 bough([[-7.959,5.897,-4.395,.186],[-7.232,6.312,-3.457,.144],[-6.91,6.859,-2.489,.094],
  [-6.119,7.03,-1.661,.053],[-5.902,7.181,-.573,.009]],5,1.738);
 bough([[-8.073,3.557,-4.163,.283],[-8.592,3.831,-5.466,.224],[-9.736,4.397,-6.074,.175],
  [-10.068,5.061,-7.369,.087],[-11.72,5.846,-7.736,.019]],5,1.694);
 const rear=bough([[-8.583,3.858,-5.469,.18],[-8.397,4.059,-6.881,.169],[-7.936,4.101,-7.617,.113],
  [-7.705,4.302,-8.959,.089],[-6.953,4.61,-9.748,.011]],4,1.344);
 offering(rear,.616,1.332,.184,1);offering(rear,.709,1.115,.147,0);
 bough([[-8,5.9,-4.398,.199],[-9.143,6.777,-4.42,.142],[-10.859,7.076,-4.99,.106],
  [-11.739,7.568,-4.521,.016]],4,1.916);
 snag([-8.773,1.83,-4.044],-.987,.957,.017,.137);
 // Across the landing, a second, storm-broken maple catches the warm light.
 twig([[10,-.314,-6,.634],[9.96,.229,-6,.541],[9.814,.992,-6.232,.461],
  [9.031,2.006,-6.568,.382],[8.854,2.92,-6.068,.314],[8.066,3.47,-5.674,.257],
  [7.646,4.466,-5.505,.172],[6.983,4.805,-5.344,.116],[6.873,5.334,-5.441,.023]],19,4,grey,.121);
 bough([[8.974,2.29,-6.438,.291],[8.059,2.971,-6.979,.219],[7.057,3.408,-7.556,.178],
  [6.158,3.648,-7.584,.14],[5.886,4.012,-7.636,.082],[4.53,4.283,-7.576,.01]],4,1.128,bronze);
 bough([[8.075,3.458,-5.695,.217],[7.471,3.753,-4.689,.187],[7.507,4.101,-3.551,.113],
  [6.769,4.338,-2.591,.073],[5.638,4.763,-1.998,.01]],4,1.38);
 bough([[8.824,2.973,-6.041,.196],[8.951,3.956,-6.221,.153],[8.578,4.46,-7.481,.117],
  [8.654,5.007,-8.775,.084],[7.689,5.972,-9.638,.011]],4,1.475,bronze);
 bough([[7.651,4.454,-5.493,.151],[7.892,5.096,-4.795,.131],[7.483,5.848,-4.388,.116],
  [6.184,6.361,-4.487,.098],[5.094,6.177,-4.881,.062],[4.156,6.584,-4.631,.01]],5,1.811);
 bough([[9.034,2.009,-6.564,.216],[9.957,2.695,-6.211,.183],[10.385,3.08,-5.076,.137],
  [10.867,3.271,-3.687,.07],[10.468,3.553,-2.826,.011]],5,1.631,bronze);
 snag([9.259,1.78,-6.449],.251,.984,-1.439,.117);
 snag([7.646,4.466,-5.508],-1.791,.488,-.175,.111);
 // Sparse windrows keep the duelling circle legible.
 const floorLeaves=batch();
 for(let i=0;i<249;i++){
  const t=rnd()**2.6,r=7.956-t*5.88,a=(i%2?-1:1)*(1.01+rnd()*1.649);
  const p=V(r*sin(a),.029+rnd()*.013,r*cos(a));
  leaf(floorLeaves,p,.081+rnd()*.093,TAU*rnd(),.039*rnd(),(rnd()-.5)*.14,reds[floor(8*rnd())],.61+rnd()*.59)
 }
 // Broken slate outcrops underneath the roots. The ledges descend beyond
 // the arena edge so there is no flat cut-off when the camera tracks low.
 const shale=tone(0x49585c),weather=tone(0x68746a),lichen=tone(0x7b805b);
 function shelf(x,y,z,w,d,h){
  const n=11,angle=rnd()*TAU,dx=.187*w*(rnd()-.5),dz=.2*d*(rnd()-.5);
  const profile=Array.from({length:n},()=>[.825+.278*rnd(),rnd()-.5]);
  const layers=[[-1,.791,.48],[-.572,.949,.69],[-.226,1,.73],[-.193,.958,.67],
    [-.146,1,.992],[-.025,.951,.792],[0,.864,.941],[.01,.513,1],[.02,.001,.88]];
  for(let j=0;j<layers.length;j++){
   const [offset,r,light]=layers[j];
   for(let i=0;i<=n;i++){
    const a=angle+i/n*TAU,[scale,k]=profile[i%n];
    const u=sin(a)*r*scale,v=cos(a)*r*scale;
    const point=V(x+w*u+offset*dx,y+h*offset+r*(k*.168+u*.055),z+v*d+offset*dz);
    const tint=j<5?shale:(rnd()>.72?lichen:weather);
    const id=wood.vertex(point,tint,(u+v*.623)*w,.931*offset+.618*v,(.892+rnd()*.21)*light);
    if(j&&i)wood.quad(id-n-2,id-n-1,id,id-1)
   }
  }
 }
 for(const [x,z] of [[-9,-4],[10,-6]]){
  shelf(x,-.045,z,2.02,2.251,4.72);
  for(let j=0;j<12;j++){
   const a=j*TAU/12,r=1.112+.747*rnd(),bx=x+r*sin(a),bz=z+r*cos(a);
   const inner=Math.hypot(bx,bz)<8.97;
   shelf(bx,(inner?-.239:-.083)+.321*rnd(),bz,.491+rnd()*.713,.546+rnd()*.688,2.193+rnd()*2)
  }
 }
 // Shorter catches of red leaves gather around the lower bough forks.
 for(const [x,y,z] of [[-7.331,3.19,-4.159],[-5.923,3.967,-4.551],[-6.348,5.633,-5.128],
   [-5.72,5.73,-5.95],[-7.38,5.018,-4.665],[-8.055,3.572,-4.15],[-8.593,3.831,-5.465],
   [7.059,3.401,-7.551],[8.061,2.956,-6.991],[7.478,3.758,-4.683],[7.484,5.857,-4.395]]){
   const a=rnd()*TAU;
   for(const s of [-1,1])fork(V(x,y,z),V(sin(a)*s,.15+rnd()*.79,cos(a)*s).normalize(),.841+rnd()*.327,1,reds)
 }
 const grain=bark();
 const barkPaint=new T.MeshPhongMaterial({vertexColors:true,map:grain,bumpMap:grain,bumpScale:.039,
  shininess:13,specular:0x24292d,side:T.DoubleSide});
 breeze(barkPaint,timer,false);add(wood.geometry(),barkPaint);
 const paint=new T.MeshPhongMaterial({vertexColors:true,map:leafMap,alphaTest:.34,side:T.DoubleSide,
  specular:0x261410,shininess:13});
 add(floorLeaves.geometry(),paint,false);
 const canopy=paint.clone();breeze(canopy,timer,true);add(foliage.geometry(),canopy,false);


 // Cut small notches in the frayed ends, integrate equal-length fabric links
 // each frame and preserve the weave aspect as the cloth twists.
 const ribbons=batch(),rows=19,columns=5;
 for(const {style} of tapes){
  for(let i=0;i<rows;i++)for(let j=0;j<columns;j++){
   const u=j/(columns-1),v=i/(rows-1);
   const ix=ribbons.vertex(V(),tone(0xffffff),(.011+style+u*.978)/4,1-v,.821+.166*sin(u*PI));
   if(i&&j)ribbons.quad(ix-columns-1,ix-columns,ix,ix-1)
  }
 }
 const rg=ribbons.geometry(),rp=rg.attributes.position;
 const ribbonPaint=new T.MeshPhongMaterial({map:weave(),side:T.DoubleSide,vertexColors:true,shininess:9,specular:0x2e1b12,emissive:0x200301});
 const flags=add(rg,ribbonPaint,false);flags.frustumCulled=false;
 function flutter(t){
  let k=0;
  for(const {pin,phase,width,length,yaw} of tapes){
   let cx=pin.x,cy=pin.y,cz=pin.z;
   const h=ease((cy-1.5)/5.5);
   const b=sin(t*1.79+.76*cx+.38*cz)+.43*sin(t*2.97+cz+.528*cy);
   cx+=h*h*(.054*b+.027);cy+=h*.018*b;
   const gust=.51+.231*sin(t*1.79+.76*cx)+.16*sin(t*3.323+phase);
   for(let i=0;i<rows;i++){
    const v=i/(rows-1),s=v*8.17-t*6.054+phase;
    const dx=gust*(v+.66)+.31*sin(s)*v,dy=-1+.29*cos(s+1.049)*v,dz=.231*gust+.23*v*sin(s*.892);
    const speed=i?length/(rows-1)/Math.hypot(dx,dy,dz):0;
    cx+=speed*dx;cy+=speed*dy;cz+=speed*dz;
    const a=.19+.63*v*sin(phase+t*3.82-5.558*v)+.106*sin(yaw);
    for(let j=0;j<columns;j++){
     const u=j/(columns-1)*2-1,w=u*width*.5,tip=i===rows-1?.082*(1-abs(u)):0;
     const x=w*cos(a),z=w*sin(a)+.016*sin(u*5.1+v*4.64-t*2.016+phase);
     rp.setXYZ(k++,cx+x,cy+tip-(dx*x+dz*z)/dy,cz+z)
    }
   }
  }
  rp.needsUpdate=true;rg.computeVertexNormals()
 }
 // Tumbling leaves are individual folded meshes in a single instance buffer.
 const paper=batch();leaf(paper,V(0,0,-.46),1,0,0,0,tone(0xffffff));
 const count=52,free=new T.InstancedMesh(paper.geometry(),paint,count),pivot=new T.Object3D();
 group.add(free);free.frustumCulled=false;
 const motes=Array.from({length:count},(_,i)=>{
  free.setColorAt(i,reds[floor(rnd()*reds.length)]);
  return {x:rnd()*18-12,z:rnd()*15-10.4,flight:rnd()*7.5+6.61,s:rnd()*.11+.076,
   off:rnd(),yaw:rnd()*TAU,w:rnd()*2+1.4}
 });
 function update(time=0,dt=0){
  timer.value=time;flutter(time);
  for(let i=0;i<count;i++){
   const {x,z,s,off,flight,yaw,w}=motes[i];
   const u=(time/flight+off)%1,t=time*w+yaw;
   const y=(1-u)*7.647;
   pivot.position.set(x+u*7.13+.612*sin(t*.67)+.227*sin(time*1.79),
    y+.147*cos(t)*min(1,y),z+u*1.7+.45*sin(t*.884));
   pivot.rotation.set(.53*sin(t)+.332*t,yaw+.64*t,sin(t*1.176)*1.077);
   pivot.scale.setScalar(s*ease(u/.086)*ease((1-u)/.079));
   pivot.updateMatrix();free.setMatrixAt(i,pivot.matrix);
  }
  free.instanceMatrix.needsUpdate=true
 }
 update(0,0);return update
}
})();
