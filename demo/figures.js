/* Night Crossing / Gate of Stone. Metres, +Y up, +Z forward.
 * One material and one geometry batch per joint on the stone guardian.
 * Both characters use the visible weapon as the source of the trail anchors. */
(() => {
'use strict';
const T=THREE, {PI,cos,sin,sqrt,atan2,max,min,abs,exp,floor}=Math, TAU=PI*2;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const sat=x=>max(0,min(1,x)), mix=(a,b,u)=>a+(b-a)*u;
function ease(x){x=sat(x);return x*x*(3-2*x)}
function joint(parent,name,x=0,y=0,z=0){
 const a=new T.Group();a.name=name;a.position.set(x,y,z);parent?.add(a);return a
}
function seeded(n){return ()=>((n=n*16807%2147483647)/2147483647)}
const sides=[-1,1],up=V(0,1,0),down=V(0,-1,0);
const granite=0x716b60,ash=0x484942,smoke=0x283032,jade=0x397269,copper=0x925b31,
      gold=0xc99147,brass=0xe7b86a,iron=0x283539,verdigris=0x43605a,ink=0x161921,
      clay=0x71332b,rope=0x98784c,ivory=0xd6b98c,edge=0xc2cec3,ember=0xffbb48,core=0xfff6a7;
const paint=new Map();
function pigment(c){
 if(!paint.has(c)){
  const kind=[granite,ash,smoke].includes(c)?0:[copper,gold,brass,jade,iron,verdigris,edge].includes(c)?1:
    c===ember?3:c===core?4:2;
  paint.set(c,[...new T.Color(c).toArray(),kind]);
 }
 return paint.get(c)
}
// A tileable, warped distance field drives recessed seams, mineral grain,
// patina and roughness. Generated once without any external texture downloads.
let ageMap;
function minerals(){
 if(ageMap)return ageMap;
 const size=384,bytes=new Uint8Array(size*size*4),rnd=seeded(765431);
 const source=Float32Array.from({length:128*128},rnd);
 const at=(x,y,n)=>source[(x+n)%n+128*((y+n)%n)];
 function fb(x,y,n){
  const a=floor(x*=n),b=floor(y*=n),u=ease(x-a),v=ease(y-b);
  return mix(mix(at(a,b,n),at(a+1,b,n),u),mix(at(a,b+1,n),at(a+1,b+1,n),u),v)
 }
 const seeds=Array.from({length:36},()=>[rnd()*.86+.07,rnd()*.86+.07,rnd()]);
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const x=i/size,y=j/size,l=fb(x,y,9),m=fb(x,y,24),s=fb(x,y,61),h=rnd();
  const a=x*6+.32*l+.13*m+.068*s+.02*h,b=y*6+.32*fb(y,x,9)+.16*fb(y,x,37)+.04*m;
  let near=12,next=12,chip=0;
  for(let r=floor(a)-1;r<=floor(a)+1;r++)for(let q=floor(b)-1;q<=floor(b)+1;q++){
   const [u,v,k]=seeds[(r+6)%6+6*((q+6)%6)];
   const d=(a-r-u)**2+(b-q-v)**2;
   if(d<near){next=near;near=d;chip=k}else if(d<next)next=d;
  }
  const d=sqrt(next)-sqrt(near),w=(j*size+i)*4;
  bytes[w]=(l*.37+m*.27+s*.21+h*.15)*255;
  bytes[w+1]=(1-ease((d-.005)/.024))*255;
  bytes[w+2]=(h*.68+s*.32)*255;
  bytes[w+3]=(chip*.22+.78*ease(d/.075))*255;
 }
 const tx=new T.DataTexture(bytes,size,size);tx.wrapS=tx.wrapT=T.RepeatWrapping;
 tx.generateMipmaps=true;tx.minFilter=T.LinearMipmapLinearFilter;tx.magFilter=T.LinearFilter;tx.needsUpdate=true;
 return ageMap=tx
}
function guardianSurface(heat){
 const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide});
 mat.onBeforeCompile=shader=>{
  shader.uniforms.veins={value:minerals()};shader.uniforms.forge=heat;
  const shared='varying vec3 rockPos; varying vec3 rockNormal; varying float ore;\n';
  shader.vertexShader=shared+'attribute float mineral;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nrockPos=position; rockNormal=normal; ore=mineral;');
  shader.fragmentShader=shared+'uniform sampler2D veins; uniform float forge;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 q=rockPos*.88;
    vec3 weights=pow(abs(rockNormal),vec3(5.));
    weights/=max(.0001,dot(weights,vec3(1.)));
    vec4 rock=texture2D(veins,q.xy)*weights.z+texture2D(veins,q.zy)*weights.x+texture2D(veins,q.xz)*weights.y;
    vec4 detail=texture2D(veins,(q.xy+vec2(q.z*.72,-q.z*.588))*3.6);
    float dust=.64*rock.r+.36*detail.r;
    float metal=1.-step(.45,abs(ore-1.));
    float stone=1.-step(.5,ore);
    float erosion=1.-rock.a;
    float mortar=rock.g*smoothstep(.23,.60,detail.r)*stone;
    vec3 patina=vec3(.031,.142,.116);
    diffuseColor.rgb=mix(diffuseColor.rgb,patina,metal*smoothstep(.54,.77,dust)*.71);
    diffuseColor.rgb*=max(.19,1.+(dust-.5)*2.45+(rock.b-.5)*.45-erosion*(.16+.71*stone));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.96,.41,.062),mortar);
    `)
   .replace('#include <roughnessmap_fragment>',`
    float roughnessFactor=clamp(.804-.467*metal+.34*(dust-.5)+.32*erosion,.2,.96);
    float metalnessFactor=metal*.53;
   `).replace('#include <metalnessmap_fragment>','')
   .replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 mottled=vec3(rock.b,detail.b,detail.r)-.5;
    normal=normalize(normal+mottled*(.16+.23*stone)+vec3(erosion-.13)*stone*.16);
   `)
   .replace('#include <emissivemap_fragment>',`
    totalEmissiveRadiance+=vec3(1.,.31,.028)*mortar*(.37+max(forge,0.)*1.78)*smoothstep(-1.,0.,forge);
    if(ore>2.5) totalEmissiveRadiance+=diffuseColor.rgb*(ore>3.5?6.5:1.61)*(.84+max(forge,0.)*1.38)*smoothstep(-1.,0.,forge);
   `)
   .replace('#include <opaque_fragment>',`
    float grazing=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
    outgoingLight+=vec3(.061,.084,.093)*grazing*(.86+.79*metal);
    outgoingLight+=diffuseColor.rgb*metal*.118;
    #include <opaque_fragment>
   `);
 };
 return mat
}
// Mesh authoring helpers. Each loft ring is [height, xRadius, zRadius, x, z, material].
// Swept forms support profiles, creases and twists in any plane.
function sculpt(parent,name,material){
 const bone=joint(parent,name),positions=[],colors=[],kinds=[],indices=[];
 const rnd=seeded(5749);
 function vertex(p,c,k=1){
  const [r,g,b,id]=pigment(c);positions.push(...p);colors.push(r*k,g*k,b*k);kinds.push(id);return kinds.length-1
 }
 function patch(c,a,b,d,e,k=1){
  const i=vertex(a,c,k);vertex(b,c,k);vertex(d,c,k);vertex(e,c,k);indices.push(i,i+1,i+2,i,i+2,i+3)
 }
 function connect(i,j,n){
  for(let l=0;l<n;l++){const h=(l+1)%n;indices.push(i+l,i+h,j+h,i+l,j+h,j+l)}
 }
 function loft(c,rings,n=18,pleats=0){
  let last=-1,prev;
  for(const [y,w,d,x=0,z=0,tone=c,drop=0] of rings){
   const i=kinds.length;
   for(let j=0;j<n;j++){
    const a=TAU*j/n,s=sin(a),u=cos(a),fold=1+pleats*(j%2?1:-1);
    vertex([x+w*s*fold,y+u*drop,z+d*u*fold],tone,(.96+rnd()*.079)*(1+(fold-1)*1.2))
   }
   if(last!==-1){
    if(prev!==tone){
     const start=kinds.length;
     for(let j=0;j<n;j++)vertex(positions.slice(3*(last+j),3*(last+j)+3),tone);
     connect(start,i,n)
    }else connect(last,i,n)
   }
   last=i;prev=tone
  }
 }
 function orb(c,x,y,z,w,h,d,n=10){
  const rows=[];
  for(let i=0;i<=6;i++){
   const a=(i/6-.5)*PI;rows.push([y+h*sin(a),cos(a)*w,cos(a)*d,x,z])
  }
  loft(c,rows,n)
 }
 function tube(c,path,n=7,steps=path.length-1,flat=1,pole){
  const v=path.map(a=>V(...a)),curve=v.length>2?new T.CatmullRomCurve3(v):null;
  let last=-1,X=pole?V(...pole):null;
  for(let i=0;i<=steps;i++){
   const t=i/steps,j=min(path.length-2,floor(t*(path.length-1)));
   const p=curve?curve.getPoint(t):v[0].clone().lerp(v[1],t);
   const dir=curve?curve.getTangent(t):v[1].clone().sub(v[0]).normalize();
   const radius=mix(path[j][3],path[j+1][3],t*(path.length-1)-j);
   if(!X||abs(X.dot(dir))>.995)X=abs(dir.z)>.895?V(1,0,0):V(0,0,1);
   X.addScaledVector(dir,-X.dot(dir)).normalize();
   const Y=dir.clone().cross(X),start=kinds.length;
   for(let k=0;k<n;k++){
    const a=TAU*k/n;
    vertex(p.clone().addScaledVector(X,radius*cos(a)*flat).addScaledVector(Y,radius*sin(a)).toArray(),c)
   }
   if(i)connect(last,start,n);last=start;
  }
 }
 function ring(c,x,y,z,rx,ry,r,n=26,from=0,to=TAU){
  const path=[];
  for(let i=0;i<=n;i++){const a=mix(from,to,i/n);path.push([x+sin(a)*rx,y+cos(a)*ry,z,r])}
  tube(c,path,6,n);
 }
 function build(){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setAttribute('mineral',new T.Float32BufferAttribute(kinds,1));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
  const m=new T.Mesh(g,material);m.castShadow=m.receiveShadow=true;bone.add(m);return bone
 }
 return {bone,orb,tube,ring,loft,patch,build}
}

// Bronze guardian mask. Brow, layered eyelids, canine tusks and coiled beard
// are relief geometry rather than painted markings.
function guardianHead(d){
 const {orb,tube,ring,loft}=d;
 loft(copper,[[-.012,.02,.056,0,.16],[.038,.142,.149,0,.108],[.134,.199,.199,0,.066],
  [.237,.252,.226,0,.033],[.337,.254,.216,0,.021],[.47,.266,.239],[.61,.185,.179],[.652,.03,.025]],28);
 orb(smoke,0,.291,-.108,.289,.321,.221,22);
 orb(ink,0,.137,.272,.164,.056,.037,22);
 for(let i=-3;i<=3;i++){
  const x=.034*i,y=.158-.013*abs(i/3),z=.311-.016*(i/3)**2;
  tube(ivory,[[x,y+.012,z,.019],[x,y-.019,z,.015]],6);
  tube(ivory,[[x,.096,z,.016],[x,.124,z,.013]],6)
 }
 for(const s of sides){
  const curl=(c,points,flat=.72,n=12)=>tube(c,points.map(([x,y,z,r])=>[s*x,y,z,r]),7,n,flat);
  orb(gold,s*.254,.218,-.009,.069,.137,.078);
  ring(brass,s*.279,.088,.019,.068,.094,.014,16);
  // Concave socket surrounds a pair of inset glowing eyes.
  orb(ink,s*.113,.321,.219,.11,.062,.056,14);
  curl(ember,[[.032,.307,.279,.002],[.096,.319,.284,.027],[.152,.338,.266,.017],[.2,.357,.228,.002]]);
  orb(core,s*.102,.321,.303,.011,.018,.006,9);
  curl(gold,[[.031,.301,.278,.003],[.099,.285,.281,.014],[.167,.31,.261,.019],[.209,.371,.206,.005]]);
  curl(copper,[[.005,.372,.298,.023],[.082,.372,.302,.043],[.175,.421,.245,.05],[.267,.447,.151,.032],[.34,.562,.007,.001]],.89);
  curl(brass,[[.004,.348,.32,.006],[.081,.352,.328,.012],[.184,.405,.28,.015],[.274,.444,.174,.008],[.333,.545,.045,.001]]);
  curl(gold,[[.066,.421,.263,.012],[.14,.459,.213,.023],[.21,.516,.142,.013],[.219,.581,.107,.002]]);
  curl(copper,[[.079,.252,.284,.019],[.174,.263,.249,.051],[.224,.318,.217,.036],[.28,.352,.154,.002]]);
  curl(gold,[[.106,.224,.295,.004],[.184,.244,.285,.014],[.235,.289,.237,.008],[.263,.376,.18,.002]]);
  orb(gold,s*.055,.231,.306,.052,.037,.039);
  orb(ink,s*.058,.225,.341,.025,.011,.008);
  curl(copper,[[0,.187,.314,.023],[.082,.199,.339,.032],[.177,.178,.294,.028],[.254,.231,.246,.017],[.26,.281,.23,.001]]);
  curl(brass,[[.001,.185,.333,.006],[.079,.199,.368,.009],[.176,.178,.32,.013],[.24,.205,.268,.002]]);
  curl(ivory,[[.116,.097,.293,.026],[.145,.143,.34,.018],[.142,.197,.356,.001]],1,8);
  curl(gold,[[.009,.071,.303,.021],[.086,.077,.303,.019],[.147,.101,.271,.014],[.196,.172,.223,.003]]);
  for(let j=0;j<6;j++){
   const u=j/5,dx=.038*j;
   curl(j%2?ash:smoke,[[.015+dx,.053+.092*u,.218-.087*u,.043],[.033+dx,-.005+.089*u,.257-.037*u,.044],
    [.049+dx,-.076+.054*u,.266-.013*u,.027],[.017+dx*.7,-.23+.147*u,.321-.094*u,.001]],.96,8)
  }
  curl(gold,[[.082,.052,.284,.013],[.115,-.041,.301,.019],[.098,-.09,.312,.012],[.057,-.082,.313,.004]]);
  // Flame-shaped temple wings.
  for(let j=0;j<3;j++){
   const u=.047*j;
   curl(j===1?gold:verdigris,[[.221,.42-j*.044,.028-u,.053],[.336,.462,.008-u,.082],
    [.42+u,.608,-.07-u,.062],[.433+u,.74-u,-.141-u,.025],[.402+u,.81-u,-.17-u,.001]],.42)
  }
 }
 loft(gold,[[.203,.012,.02,0,.302],[.231,.058,.058,0,.318],[.262,.051,.054,0,.312],
   [.332,.032,.039,0,.267],[.395,.054,.041,0,.252]],12);
 // Diadem and central flame jewel.
 loft(verdigris,[[.425,.294,.257,0,0,verdigris,.008],[.452,.308,.264,0,0,gold,.008],
  [.498,.298,.265],[.516,.291,.266,0,0,brass],[.62,.269,.239],[.724,.187,.182],[.788,.087,.099],[.803,0,0]],28);
 for(let i=0;i<12;i++){
  const s=sin(TAU*i/12),c=cos(TAU*i/12);
  tube(i%2?copper:gold,[[.307*s,.49,.262*c,.011],[.277*s,.616,.246*c,.016],[.181*s,.751,.177*c,.012],[0,.807,0,.009]],6,8);
 }
 orb(gold,0,.797,0,.093,.053,.093,14);
 loft(gold,[[.801,.041,.041],[.874,.08,.08],[.926,.044,.044],[1,.001,.001]],10);
 for(let i=-2;i<=2;i++){
  const x=i*.118,y=.482-abs(i)*.035,z=.272-abs(i)**2*.026,h=i===0?.426:.27;
  const path=[[x,y,z,.04],[x*1.14,y+.11,z+.011,.097],[x*1.24,y+.19,z-.006,.067],[x*1.42,y+h,z-.043,.001]];
  tube(gold,path,7,10,.29);
  tube(verdigris,path.map(([a,b,c,r])=>[a,b-.013,c+.02,r*.71]),7,10,.28);
  orb(brass,x*1.16,y+.089,z+.043,.044,.057,.016,9);
  orb(i===0?ember:jade,x*1.16,y+.089,z+.053,.032,.043,.021,9)
 }
 orb(gold,0,.438,.273,.049,.081,.031);orb(ember,0,.438,.303,.019,.039,.009)
}
// Shrine seal: a low-relief lotus with an inlaid sun and repousse rings.
function lotus(d,x,y,z,r){
 const {orb,tube,ring}=d;
 orb(iron,x,y,z,r,r,r*.264,18);
 ring(gold,x,y,z+r*.135,r*.96,r*.96,r*.059,30);
 ring(copper,x,y,z+r*.199,r*.851,r*.851,r*.028,28);
 for(let i=0;i<12;i++){
  const a=TAU*i/12,s=sin(a),c=cos(a);
  const radii=[[.12,.31,.041],[.42,.346,.119],[.662,.312,.077],[.84,.215,.001]];
  tube(i%2?gold:verdigris,radii.map(([q,t,k])=>[x+r*q*s,y+r*q*c,z+r*t,r*k]),6,6,.46);
  orb(brass,x+s*r*.907,y+c*r*.907,z+r*.174,r*.031,r*.031,r*.031,6)
 }
 orb(gold,x,y,z+.348*r,.277*r,.277*r,.127*r);
 orb(ember,x,y,z+.4*r,.173*r,.173*r,.096*r)
}
// Overlap every course of scales and scallop the exposed lip.
function scales(d,y,w,r,h,count,offset=0,origin=0){
 const b=TAU/count;
 for(let i=0;i<count;i++){
  const spot=(x,v,out=0)=>{
   const a=b*(i+x+offset),rise=.141*abs(2*x-1);
   return [origin+sin(a)*(w-v*.017+out),y+h*(v+rise)-.029*cos(a)**2,cos(a)*(r-v*.019+out)]
  };
  for(const x of [0,.5]){
   const a=x+.015,c=x+.484;
   d.patch(i%3?iron:verdigris,spot(a,0),spot(c,0),spot(c,1),spot(a,1),x?.77:.99);
   d.patch(i%4?copper:gold,spot(a,0,.004),spot(c,0,.004),spot(c,.107,.004),spot(a,.107,.004));
   d.patch(rope,spot(a+.08,.18,.009),spot(a+.189,.18,.009),spot(c-.08,.76,.009),spot(c-.189,.76,.009))
  }
 }
}
function cuirass(d){
 const {loft,orb,ring,tube}=d;
 loft(ash,[[-.056,.36,.296],[.155,.4,.32],[.455,.503,.32],[.741,.619,.34],[.94,.559,.293],[1.016,.33,.238],[1.107,.162,.173]],28,.021);
 loft(iron,[[.064,.394,.328],[.216,.444,.333],[.46,.535,.355],[.61,.548,.338]],22);
 for(let j=0;j<4;j++)scales(d,.111+j*.116,.431+j*.045,.354+j*.008,.14,25,.5*(j%2));
 loft(verdigris,[[.469,.49,.349],[.508,.561,.389,0,0,gold],[.673,.591,.39],[.846,.634,.343],[.944,.56,.307],[.988,.415,.241]],26);
 loft(clay,[[.867,.4,.31],[.925,.463,.336],[1.021,.343,.273],[1.137,.198,.187]],24,.057);
 for(const s of sides){
  orb(granite,.319*s,.762,.161,.32,.237,.271,16);
  tube(copper,[[.101*s,.539,.392,.021],[.358*s,.553,.373,.044],[.493*s,.651,.332,.023],[.626*s,.927,.116,.019]],7,12);
  for(let j=0;j<4;j++){
   const e=j*.039;
   tube(j===2?gold:verdigris,[[.094*s,.687+e,.439,.017],[.284*s,.61+e,.441,.035],[.499*s,.71+e,.378,.04],[.619*s,.894+e,.236,.008]],7,12,.58)
  }
  for(let j=0;j<11;j++){
   const u=j/10;
   orb(j%4===1?brass:smoke,(.037+u*.459)*s,.562+.394*u*u,.401+.064*sin(u*PI)-.15*u**6,.054,.054,.054,8);
  }
  tube(gold,[[.035*s,.803,.36,.021],[.239*s,.867,.322,.049],[.349*s,.973,.238,.042],[.43*s,1.023,.131,.013]],8,10)
 }
 lotus(d,0,.648,.421,.273);lotus(d,0,.368,.404,.104);
 // Broken bronze dharma wheel, worn over the shoulder blades.
 for(const s of sides){
  const a=.136*s,b=(2.28+s*.045)*s;
  ring(verdigris,0,1.31,-.35,.734,.734,.052,30,a,b);
  ring(brass,0,1.31,-.333,.77,.77,.011,30,a,b);
  ring(gold,0,1.31,-.332,.692,.692,.014,30,a,b);
  for(let j=0;j<11;j++){
   const q=s*(.19+j*.197),u=sin(q),v=cos(q),r=j%3===0?.904:.837;
   tube(copper,[[.67*u,1.31+.67*v,-.349,.019],[.753*u,1.31+.753*v,-.349,.056],[r*u,1.31+r*v,-.361,.001]],6,4,.45);
   orb(j%3?gold:ember,.734*u,1.31+.734*v,-.297,.016,.016,.019,6);
  }
 }
}

function armor(make,pelvis,s){
 let d=make(pelvis,'breast of thigh');
 d.loft(ash,[[-.88,.135,.172],[-.67,.171,.21],[-.26,.216,.252],[-.041,.204,.214],[.09,.163,.166]]);
 d.loft(clay,[[-.726,.248,.256,0,-.016,clay,.057],[-.692,.254,.253,0,-.011,gold,.055],[-.31,.23,.23],[0,.207,.216]],20,.082);
 for(let i=0;i<4;i++)scales(d,-.519+.128*i,.253-.014*i,.291-.013*i,.145,14,i%2*.44,s*.031);
 const thigh=d.build();
 d=make(pelvis,'granite sabaton');
 d.loft(granite,[[-.787,.142,.148],[-.71,.123,.134],[-.42,.151,.169,0,-.04],[-.215,.188,.216,0,-.016],[-.036,.164,.18],[.102,.148,.143],[.192,.001,.001]],16);
 for(let i=0;i<4;i++){
  const y=-.68+i*.155,w=.158+.015*i;
  d.loft(i%2?copper:verdigris,[[y,w,w],[y+.033,w+.012,w+.012],[y+.052,w-.003,w+.004,0,0,gold]],14)
 }
 d.orb(verdigris,0,-.317,.156,.112,.314,.074);
 d.tube(gold,[[0,-.648,.163,.012],[0,-.245,.228,.025],[0,-.018,.205,.01]]);
 lotus(d,0,-.016,.199,.168);
 const shin=d.build();
 d=make(pelvis,'boot');
 d.loft(smoke,[[-.16,.01,.013,0,.117],[-.16,.176,.293,0,.117],[-.128,.187,.302,0,.117],
  [-.102,.183,.298,0,.119,copper],[-.057,.177,.288,0,.139,granite],[.016,.155,.221,0,.049],[.103,.142,.151],[.136,.041,.04]],18);
 d.tube(verdigris,[[-.154,-.062,.225,.034],[0,.023,.203,.056],[.154,-.062,.225,.034]],7,10);
 d.tube(gold,[[0,.008,.188,.019],[0,.002,.302,.032],[0,-.039,.394,.024],[0,.058,.478,.001]],6,8);
 const foot=d.build();
 d=make(pelvis,'upper arm');
 d.loft(granite,[[-.688,.107,.124],[-.591,.158,.174],[-.378,.197,.181],[-.201,.18,.169],[.062,.205,.21],[.22,.001,.001]],16);
 const arm=d.build();
 d=make(pelvis,'lion pauldron');
 d.orb(ash,.061*s,.021,0,.348,.318,.342,18);
 d.orb(smoke,.076*s,-.193,0,.28,.221,.27,14);
 for(let j=0;j<3;j++){
  const w=.303+.044*j,y=-.37+.13*j;
  d.loft(j===1?verdigris:iron,[[y+.029,.003,.003,.074*s],[y,w-.037,w-.038,.074*s],[y+.018,w,w-.02,.078*s,0,gold],
   [y+.039,w-.002,w-.013,.074*s,0,copper],[y+.124,w*.833,w*.846,.061*s],[y+.19,w*.486,w*.487,.05*s]],18);
  for(let i=0;i<11;i++){
   const a=TAU*i/11;
   d.orb(brass,s*.074+sin(a)*(w-.022),y+.058,cos(a)*(w-.037),.013,.013,.014,6)
  }
 }
 for(let j=-2;j<3;j++){
  const z=j*.117,h=abs(j)*.083;
  const path=[[s*.023,.169,z*.53,.078],[s*.218,.238-h*.53,z,.104],[s*.423,.376-h,z*1.13,.067],[s*.496,.622-h,z*1.045-.053,.003]];
  d.tube(j%2?verdigris:ash,path,9,10,.68);
  d.tube(j%2?gold:copper,path.map(([x,y,z,r])=>[x,y+r*.773,z+r*.22,.23*r]),6,10);
 }
 lotus(d,s*.094,.009,.322,.151);
 const guard=d.build();
 d=make(pelvis,'carved vambrace');
 d.loft(granite,[[-.61,.112,.132],[-.47,.133,.128],[-.226,.184,.186],[-.1,.183,.191],[.075,.136,.149],[.145,.001,.001]],16);
 d.loft(verdigris,[[-.539,.131,.132],[-.512,.162,.162,0,0,gold],[-.48,.157,.157],
  [-.201,.207,.21],[-.16,.229,.228,0,0,copper],[-.133,.224,.223,0,0,gold],[-.102,.161,.165]],14);
 for(let j=0;j<12;j++){
  const a=TAU*j/12,u=sin(a),v=cos(a);
  d.tube(j%2?copper:granite,[[u*.149,-.492,v*.15,.016],[u*.183,-.367,v*.181,.025],[u*.211,-.181,v*.214,.006]],6,4)
 }
 const fore=d.build();
 d=make(pelvis,'gauntlet');
 d.orb(ash,.038*s,.011,.002,.092,.141,.129,12);
 for(let j=0;j<4;j++){
  const y=.084-.054*j;
  d.tube(j===1?ash:granite,[[s*.065,y,-.045,.034],[s*.009,y,-.089,.034],[-s*.061,y,-.069,.032],[-s*.082,y,-.01,.031],[-s*.043,y,.035,.019]],7,8);
 }
 d.tube(granite,[[s*.076,-.081,.043,.05],[s*.041,-.038,.092,.044],[-s*.037,.024,.068,.041],[-s*.069,.059,.035,.018]],8,8);
 d.orb(copper,.129*s,0,0,.023,.091,.07,9);
 const fist=d.build();
 return {s,thigh,shin,foot,arm,fore,fist,guard}
}
function glaive(d){
 // Broad crescent blade with a dark fuller and a sharpened silver bevel.
 const {loft,ring,orb,tube,patch}=d;
 loft(ink,[[-.791,.008,.008],[-.672,.069,.065,0,0,gold],[-.648,.059,.059,0,0,copper],
  [.776,.044,.044],[.802,.082,.079,0,0,gold],[.896,.063,.064,0,0,jade],[.937,.15,.098,0,0,gold]],14);
 for(let i=0;i<32;i++){
  const y=-.59+i*.04,r=.056-y*.008;
  loft(i%6===0?gold:clay,[[y,r,r,0,0,clay,.019],[y+.013,r+.006,r+.006,0,0,undefined,.019],[y+.022,r,r,0,0,undefined,.019]],12)
 }
 for(const s of sides){
  tube(verdigris,[[0,.845,0,.078],[.164*s,.896,0,.091],[.278*s,.983,0,.05],[.326*s,1.168,0,.002]],8,9,.62);
  tube(gold,[[0,.866,.063*s,.056],[.134*s,.911,.063*s,.047],[.218*s,.972,.044*s,.037],[.349*s,1.002,.011*s,.004]],8,8)
  orb(gold,0,.978,.051*s,.145,.172,.071);orb(ember,0,1.008,.111*s,.043,.067,.018)
 }
 const profile=(t,u,s)=>{
  const w=.164+.109*ease(t/.59),end=ease((t-.63)/.37),back=.005-.287*t*t*t;
  return [back+w*(u-end*(1+u)),.937+1.557*t,s*.058*(1-u*u)*(1-.99*end)]
 };
 for(const s of sides)for(let j=0;j<27;j++){
  const u=j/27,v=(j+1)/27;
  for(const [a,b,c] of [[-1,-.879,brass],[-.879,-.483,verdigris],[-.483,-.43,gold],[-.43,.19,iron],[.19,.26,copper],[.26,.651,granite],[.651,.916,edge],[.916,1,ivory]]){
   patch(c,profile(u,a,s),profile(u,b,s),profile(v,b,s),profile(v,a,s));
  }
  if(j>=4&&j<20){
   const q=t=>[...profile(t,-.147+.145*sin(t*37),s)];
   const a=q(u),b=q(v);a[2]+=.003*s;b[2]+=.003*s;
   tube(gold,[[...a,.009],[...b,.008]],5)
  }
 }
 for(let j=0;j<3;j++){
  const [x,y]=profile(.21+.179*j,-1,1);
  ring(gold,x-.045,y,0,.071,.091,.013,18)
 }
 const blade=d.build();
 return {blade,tip:joint(blade,'edge',...profile(1,0,1)),base:joint(blade,'heel',0,.894,0)}
}

// Solve the bent joint in its pole plane, then orient the two rigid stone links.
function reach(a,b,start,end,pole,U,L){
 const axis=end.clone().sub(start),d=max(.0001,axis.length());axis.divideScalar(d);
 const m=min(U+L-.001,max(abs(U-L)+.001,d)),along=(U*U-L*L+m*m)/(2*m);
 pole.addScaledVector(axis,-axis.dot(pole)).normalize();
 const joint=start.clone().addScaledVector(axis,along*d/m).addScaledVector(pole,sqrt(max(0,U*U-along*along)));
 function align(node,p,q,n){
  const dir=q.clone().sub(p);node.position.copy(p);node.scale.y=dir.length()/n;
  node.quaternion.setFromUnitVectors(down,dir.normalize())
 }
 align(a,start,joint,U);align(b,joint,end,L);
}
function sample(keys,t){
 let k=0;while(k<keys.length-2&&keys[k+1][0]<t)k++;
 const a=keys[k],b=keys[k+1],p=keys[max(0,k-1)],q=keys[min(keys.length-1,k+2)];
 const h=b[0]-a[0],u=sat((t-a[0])/h);
 return a.slice(1).map((x,j)=>{
  const i=j+1;
  const from=k?(b[i]-p[i])/(b[0]-p[0]):0,to=k<keys.length-2?(q[i]-a[i])/(q[0]-a[0]):0;
  return mix(x,b[i],ease(u))+h*u*(1-u)*(from*(1-u)-to*u)
 })
}
function guardian(){
 const root=joint(null,'镇关石将'),pelvis=joint(root,'pelvis'),heat={value:0},surface=guardianSurface(heat);
 const make=(parent,name)=>sculpt(parent,name,surface);
 let d=make(pelvis,'sash');
 d.loft(clay,[[-.276,.415,.29],[-.13,.417,.33],[.045,.413,.347],[.198,.4,.324]],26,.061);
 d.loft(iron,[[-.047,.411,.336],[-.027,.429,.359,0,0,gold],[.153,.422,.363],[.173,.398,.344,0,0,gold]],24);
 for(let j=0;j<16;j++){
  const a=TAU*j/16;d.orb(copper,sin(a)*.427,.057,cos(a)*.362,.049,.076,.046,8)
 }
 lotus(d,0,.045,.368,.158);d.build();
 d=make(pelvis,'cuirass');cuirass(d);
 const torso=d.build();
 d=make(torso,'mask');guardianHead(d);
 const head=d.build();head.position.set(0,1.066,.113);
 const limbs=sides.map(s=>armor(make,pelvis,s));
 const {blade,tip,base}=glaive(make(pelvis,'crescent blade'));
 let phase=0,last='',from,previous,stamp=0,bias=0;
 function pose(state='idle',t=0,time=0,dt=.016,runAngle=0){
  t=sat(t);dt=min(.1,max(0,dt));
  const run=state==='run'?1:0;
  bias=mix(bias,run,dt?1-exp(-dt*18):1);
  phase+=dt*6.83*(.31+.69*bias);
  const swing=sin(phase)*bias,breath=sin(time*1.65),stride=cos(phase*2)*bias,hit=state==='heavy'?.65:.58;
  const dying=state==='death',attack=state==='attack'||state==='heavy';
  const fall=dying?ease((t-.14)/.8):0;
  heat.value=dying?1-2*ease(t/.79):(root.userData.enraged?.83:0)+(attack?.19+1.58*ease(t/.45)*ease((.83-t)/.18):.18+.071*breath);
  // Phase, hip height, spine pitch/yaw, roll, rear grip xyz, blade yaw/elevation/roll, hip travel.
  const idle=[0,1.616+breath*.018-.05*bias-.046*stride,.135+.137*bias+.015*breath,.174-.152*swing,.043*swing,
    -.779+.102*swing,.356+.038*breath+.139*swing,.472+.157*swing,-.506-.129*swing,.073+.063*breath+.084*swing,1.304,0];
  const finish=[1,...idle.slice(1)];
  let keys=[idle,finish];
  if(state==='attack')keys=[idle,
   [.28,1.492,.194,-.529,-.064,-1.205,.843,.071,-1.773,.432,-.212,-.112],
   [.42,1.428,.238,-.761,-.108,-1.341,.833,-.271,-2.16,.282,-.08,-.154],
   [.525,1.446,.296,-.154,.028,-1.116,.436,.695,-1.122,.079,-.042,.012],
   [.58,1.408,.322,.441,.112,-.124,.339,1.033,.266,-.098,.082,.202],
   [.665,1.441,.301,1.127,.149,.782,.363,.796,1.598,-.237,.229,.211],
   [.758,1.467,.256,1.172,.081,.799,.541,.72,1.841,-.297,.338,.143],finish];
  else if(state==='heavy')keys=[idle,
   [.23,1.428,.201,-.41,-.12,-.841,.932,.477,-.942,1.057,1.331,-.107],
   [.427,1.665,-.184,-.294,-.113,-.372,1.682,.321,-.137,2.381,1.466,-.186],
   [.548,1.667,-.223,-.322,-.041,-.376,1.734,.335,-.096,2.503,1.623,-.138],
   [.609,1.586,.133,.057,.036,-.281,1.202,.966,-.073,1.145,1.517,.088],
   [.65,1.316,.602,.362,.093,-.108,.377,1.129,.061,-.21,1.497,.306],
   [.718,1.181,.703,.434,.106,-.076,.103,.98,.076,-.589,1.547,.316],
   [.812,1.253,.654,.372,.085,-.104,.102,1.038,.094,-.551,1.554,.296],finish];
  else if(state==='guard')keys=[idle,[.17,1.418,.34,-.191,0,-.494,.367,.86,1.37,.64,.54,0],
    [.81,1.416,.302,-.201,.012,-.523,.372,.841,1.286,.636,.46,0],finish];
  else if(state==='hurt')keys=[idle,[.176,1.542,-.194,-.263,.219,-1.062,.777,-.084,-.893,.351,.638,-.181],
    [.412,1.386,-.132,-.321,.112,-1.058,.425,.273,-1.218,.133,.771,-.219],finish];
  else if(state==='dodge')keys=[idle,[.371,1.223,.577,-.314,.31,-.754,.236,.55,-.947,.096,.52,-.128],finish];
  else if(dying)keys=[idle,[.172,1.641,-.302,-.083,-.139,-1.16,.671,.109,-1.269,.263,.748,-.163],
   [.491,.952,.346,.003,.127,-.875,.193,.474,-1.476,-.29,.933,-.131],
   [.734,.757,.499,.01,.174,-.879,-.092,.321,-1.812,-.184,1.115,-.111],
   [1,.422,1.325,-.028,.103,-1.086,-.124,.188,-1.694,-.009,.489,-.025]];
  const values=sample(keys,t);
  if(last!==state){from=previous;last=state;stamp=time}
  if(from){
   const blend=ease(max((time-stamp)/.122,(state==='idle'||run)?0:t/.164));
   values.forEach((a,i)=>values[i]=mix(from[i],a,blend));if(blend>=1)from=null
  }
  previous=values;
  const [h,lean,turn,roll,x,y,z,yaw,elev,twist,push]=values;
  const ox=.059*swing+(state==='dodge'?.146*sin(t*PI):0);
  pelvis.position.set(ox,h,push);
  torso.rotation.set(lean,turn,roll,'YXZ');
  head.rotation.set(.133-.61*lean+.049*breath+.59*fall,-turn*.746,-roll*.518,'YXZ');
  blade.position.set(x,y,z);
  const bend=tip.position.x*sin(twist),length=Math.hypot(tip.position.y,bend);
  const floorAngle=Math.asin(max(-1,min(1,(.014-h-y)/length)))-atan2(bend,tip.position.y);
  blade.rotation.set(PI/2-max(elev,floorAngle),yaw,0,'YXZ');blade.rotateY(twist);
  const axis=up.clone().applyQuaternion(blade.quaternion);
  const point=s=>V(s*.618,.838,0).applyQuaternion(torso.quaternion);
  const lead=point(-1),l=lead.distanceTo(blade.position);
  if(l>1.257)blade.position.lerp(lead,(1-1.257/l)*(1-fall));
  for(const {s,thigh,shin,foot,arm,fore,fist,guard} of limbs){
   const p=phase+(s===1?0:PI),step=bias*sin(p)*.447;
   const lunge=attack?ease((t-hit+.2)/.164)*ease((1-t)/.27):0;
   const lift=max(0,cos(p))**2*bias*.261+(s===1?.109*sin(PI*lunge):0);
   const ankle=V(s*(.377-.084*bias+.176*lunge)-ox+step*sin(runAngle),
    .16-h+lift,s*.318*(1-bias)+step*cos(runAngle)-push+(s>0?.316*lunge:0));
   ankle.z=mix(ankle.z,-.962+s*.143,fall);
   // Rise onto the forward toe in the overhead wind-up instead of
   // lengthening the stone segments to reach the ground.
   const heel=max(0,-ankle.y-sqrt(max(0,1.591**2-(ankle.x-s*.226)**2-ankle.z**2)));
   ankle.y+=heel;
   reach(thigh,shin,V(s*.226,0,0),ankle,V(.35*s,1.01*fall,1),.808,.784);
   foot.position.copy(ankle);foot.rotation.set(lift*.97+heel*2.41,s*.326-.131*lunge,0);
   const shoulder=point(s);
   const brace=state==='heavy'?ease(t/.25)*ease((1-t)/.184):state==='guard'?ease(t/.15)*ease((1-t)/.18):0;
   const grip=s===-1?blade.position.clone():V(.862-.136*swing,.267+.128*swing,.469-.274*swing);
   if(s===1){
    grip.x+=attack?.325*sin(PI*t):0;grip.y-=.278*fall;
    grip.lerp(blade.position.clone().addScaledVector(axis,.41),brace)
   }
   const reachDist=grip.distanceTo(shoulder);
   if(reachDist>1.26)grip.lerp(shoulder,(1-1.26/reachDist)*(1-fall));
   reach(arm,fore,shoulder,grip,V(s*.776,-.922+.811*fall,-.821),.635,.637);
   // Suspend the guard from the collar. The upper arm is free to rise under
   // its plates without turning the ornamental horn through the helmet.
   guard.position.copy(shoulder);
   guard.quaternion.copy(torso.quaternion);
   const elbow=fore.position.clone().sub(shoulder).applyQuaternion(torso.quaternion.clone().invert());
   guard.rotateZ(s*(.021+.084*brace)+.419*elbow.x);
   guard.rotateX(-.071-.29*elbow.z-.033*brace);
   fist.position.copy(grip);fist.quaternion.copy(s<0?blade.quaternion:fore.quaternion);
   if(s>0&&brace>0)fist.quaternion.slerp(blade.quaternion,brace)
  }
 }
 pose();return {root,pose,tip,base};
}

// Embroidered travel cloak. Successive rows retain their arc length as the
// actor turns; the hem lifts under acceleration, with a ragged low edge.
function cloak(actor){
 const chest=actor.root.getObjectByName('coat'),hips=actor.root.getObjectByName('pelvis');
 const rows=31,cols=45,n=rows*cols,rnd=seeded(18321);
 const g=new T.BufferGeometry(),pos=new T.Float32BufferAttribute(new Float32Array(3*n),3);
 const colors=[],index=[],uv=[],edgeDrop=Array.from({length:cols},()=>rnd()**4*.094);
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const k=j*cols+i,u=i/(cols-1),v=j/(rows-1),fray=abs(2*u-1);
  uv.push(u,v);
  const c=new T.Color(i===1||i===cols-2||j===rows-2?0xa9834c:fray>.861||v>.871?0x502726:0x18313e);
  c.multiplyScalar(.75+rnd()*.36);colors.push(...c.toArray());
  if(i>0&&j>0)index.push(k-cols-1,k-1,k,k-cols-1,k,k-cols)
 }
 g.setAttribute('position',pos);g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);
 const mat=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.91});
 mat.onBeforeCompile=shader=>{
  shader.uniforms.age={value:minerals()};
  shader.vertexShader='varying vec2 weave;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nweave=uv;');
  shader.fragmentShader='varying vec2 weave; uniform sampler2D age;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    vec4 wool=texture2D(age,weave*vec2(1.79,2.03));
    vec2 q=(weave-vec2(.5,.458))*vec2(1.,1.371);
    float a=atan(q.x,q.y);
    float r=length(q);
    float line=abs(r-.151-.047*cos(a*8.));
    float crest=1.-smoothstep(.002,.009,min(line,abs(r-.217)));
    vec2 seam=fract(weave*vec2(12.,17.))-.5;
    float hem=step(.39,abs(weave.x-.5))+step(.897,weave.y);
    float knots=(1.-smoothstep(.015,.073,abs(dot(abs(seam),vec2(1.))-.34)))*hem;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.337,.201,.083),clamp(crest+knots,0.,1.)*smoothstep(.25,.67,wool.r));
    diffuseColor.rgb*=.52+.69*wool.b+.43*wool.r;
   `)
 };
 const m=new T.Mesh(g,mat);m.castShadow=m.receiveShadow=true;m.frustumCulled=false;hips.add(m);
 let sx=.02,sz=.21,prev=0;
 return (time,dt,run,state,t)=>{
  const tilt=actor.root.rotation.y+chest.rotation.y;
  const omega=dt>0?atan2(sin(tilt-prev),cos(tilt-prev))/dt:0;prev=tilt;
  const sweep=state==='dodge'||state==='attack'||state==='heavy'?sin(PI*t):0;
  const drag=dt>0?1-exp(-dt*7):1;
  sx=mix(sx,.194*cos(time*2.94)+.227*sin(tilt)+.496*Math.tanh(omega*.062),drag);
  sz=mix(sz,.25+.084*sin(time*2.39)+run*.92+.52*sweep,drag);
  const vertical=up.clone().applyQuaternion(hips.quaternion.clone().invert());
  const anchor=V(0,.413,-.173).applyQuaternion(chest.quaternion).add(chest.position);
  let x=anchor.x,y=anchor.y,z=anchor.z;
  for(let j=0;j<rows;j++){
   const v=j/(rows-1),a=time*4.8-v*7.76;
   if(j>0){
    const dx=.145*sin(a*1.17)*v+sx*v;
    const dy=-1+.34*run+.169*sweep+.084*sin(a);
    const dz=-sz-.138*v*cos(a)-.43*(1-ease(v/.3));
    const h=1.263/(rows-1)/sqrt(dx*dx+dy*dy+dz*dz);
    x+=h*dx;y+=h*dy;z+=h*dz;
   }
   for(let i=0;i<cols;i++){
    const u=2*i/(cols-1)-1,w=u*(.227+v*.233);
    const alpha=chest.rotation.y*(1-.68*v);
    const wave=.023*sin(u*16+v+sin(a+u*4)*v)+.012*cos(31*u+.37*sin(a))+u*u*.076;
    const px=x+w*cos(alpha)+wave*sin(alpha),pz=z-w*sin(alpha)+wave*cos(alpha)-.08*v*v;
    const py=y+v*v*(.044*sin(a+u*4)+.083*u*u)+v**6*edgeDrop[i];
    const gap=max(0,.012-hips.position.y-vertical.x*px-vertical.y*py-vertical.z*pz);
    pos.setXYZ(j*cols+i,px+vertical.x*gap,py+vertical.y*gap,pz+vertical.z*gap);
   }
  }
  pos.needsUpdate=true;g.computeVertexNormals()
 }
}
function lancer(){
 const actor=window.makeActor('lin'),cloth=cloak(actor);
 const {root,tip,base}=actor;
 root.name='林冲';root.scale.setScalar(.989);
 const pivot=root.getObjectByName('turn'),head=root.getObjectByName('head'),tassel=root.getObjectByName('red horsehair');
 let phase=0,last='',cycle=-1,amount=0,previousT=0;
 function pose(state='idle',t=0,time=0,dt=.016,runAngle=0){
  t=sat(t);dt=max(0,min(.1,dt));
  if(state==='attack'&&(state!==last||t+.3<previousT))cycle=(cycle+1)%3;
  last=state;previousT=t;
  const remap=(hit,dst)=>t<hit?t/hit*dst:dst+(t-hit)*(1-dst)/(1-hit);
  const a=state==='run'?'idle':state==='attack'?'light':state==='death'?'dead':state;
  const frame=state==='attack'?remap(.58,.44):state==='heavy'?remap(.65,.56):t;
  amount=mix(amount,state==='run'?1:0,dt?1-exp(-dt*23):1);
  phase+=dt*(4.93+8.7*amount);
  actor.pose({action:a,t:frame,time,run:amount,phase,side:sin(runAngle)<0?-1:1,runAngle,combo:max(0,cycle),dt});
  // Keep the rolled heel and bamboo brim resting on the flagstones when falling.
  const landing=state==='death'?ease((t-.636)/.183):0;
  pivot.position.y=state==='death'?.206*ease((t-.083)/.327)*ease((.725-t)/.309)+.113*landing:0;
  head.rotation.x+=.527*landing;
  if(state==='heavy'){
   const brush=ease((t-.66)/.069)*ease((.88-t)/.095);
   tip.parent.position.y+=.035*brush;
   tassel.scale.y=1-.26*brush
  }else tassel.scale.y=1;
  cloth(time,dt,amount,state,t);
 }
 pose();return {root,tip,base,pose}
}
window.ForgeActor=kind=>kind==='warden'?guardian():lancer();
})();
