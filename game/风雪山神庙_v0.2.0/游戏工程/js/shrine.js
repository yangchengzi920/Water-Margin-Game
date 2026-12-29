// Interior of the ruined shrine. All structures are dimensioned in metres and built locally.
(function(){
'use strict';
window.makeShrine=function(scene){
  const T=THREE, pi=Math.PI, tau=2*pi, sin=Math.sin, cos=Math.cos;
  let seed=4426732;
  function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const range=(a,b)=>a+rnd()*(b-a), pick=(...a)=>a[(rnd()*a.length)|0];
  const wood=0x4a3028,wood2=0x79513b,old=0x302529,ash=0x352c2d,
    iron=0x252635,brass=0xc18d50,gold=0xf4c685,red=0x973025,rust=0x721d19,
    verm=0xc53823,stone=0x645e5f,slate=0x404653,snow=0xdee9f3,ice=0xb7ccdb;
  const litMat=new T.MeshLambertMaterial({side:T.DoubleSide}),
    unlit=new T.MeshBasicMaterial({side:T.DoubleSide}),
    outside=new T.MeshBasicMaterial({side:T.DoubleSide}),
    colliders=[],lights=[],batches=new Map(),curtains=[],lum=[];
  let frame=new T.Matrix4();
  function local(x,y,z,angle,build){
    const old=frame; frame=frame.clone().multiply(new T.Matrix4().makeRotationY(angle).setPosition(x,y,z));
    build(); frame=old;
  }
  const v=(x,y,z)=>new T.Vector3(x,y,z);
  function tint(col,mul){return new T.Color(col).multiplyScalar(mul)}
  function put(key,geo,x,y,z,w,h,d,col,rx=0,ry=0,rz=0,mat=litMat,shadow=true){
    if(!w||!h||!d)return;
    key=key+(mat===litMat?'':mat===outside?'-win':'-lit')+(shadow?'':'-ns');
    if(!batches.has(key))batches.set(key,{geo:geo(),mat,shadow,parts:[]});
    const q=rx?.isQuaternion?rx:new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ'));
    const m=new T.Matrix4().compose(v(x,y,z),q,v(w,h,d)).premultiply(frame);
    batches.get(key).parts.push([m,new T.Color(col)]);
  }
  const boxGeo=()=>new T.BoxGeometry(1,1,1);
  function box(x,y,z,w,h,d,col,rx,ry,rz,mat,shadow){put('b',boxGeo,x,y,z,w,h,d,col,rx,ry,rz,mat,shadow)}
  function cyl(x,y,z,r,h,c,n=10,f=1,rx=0,ry=0,rz=0,mat,shadow){
    put('c'+n+'-'+f,()=>new T.CylinderGeometry(f,1,1,n),x,y,z,r,h,r,c,rx,ry,rz,mat,shadow);
  }
  const stoneGeo=()=>new T.DodecahedronGeometry(1,0),roundGeo=()=>new T.SphereGeometry(1,12,8);
  function lump(x,y,z,w,h,d,col,angle=0,rx=0,rz=0,shadow=true){
    put('s',stoneGeo,x,y,z,w,h,d,col,rx,angle,rz,litMat,shadow);
  }
  function orb(x,y,z,w,h,d,col,mat){
    put('o',roundGeo,x,y,z,w,h,d,col,0,0,0,mat,false);
  }
  const up=v(0,1,0);
  function beam(a,b,r,col,d=0,shadow=true){
    let diff=v(...b).sub(v(...a)),len=diff.length();if(!len)return;
    let q=new T.Quaternion().setFromUnitVectors(up,diff.normalize());
    let x=(a[0]+b[0])*.5,y=(a[1]+b[1])*.5,z=(a[2]+b[2])*.5;
    if(d)box(x,y,z,r,len,d,col,q,0,0,litMat,shadow);
    else cyl(x,y,z,r,len,col,6,1,q,0,0,litMat,shadow);
  }
  // Shared triangle streams for the hip roofs, snowy eaves, branches and winter grass.
  const streams=[{xyz:[],rgb:[]},{xyz:[],rgb:[]}];
  function tri(a,b,c,color,casts=true){
    const dest=streams[casts?0:1],cc=new T.Color(color);
    for(const p of [a,b,c]){
      const pt=v(...p).applyMatrix4(frame);
      dest.xyz.push(pt.x,pt.y,pt.z); dest.rgb.push(cc.r,cc.g,cc.b);
    }
  }
  function quad(a,b,c,d,color,casts=true){tri(a,b,c,color,casts);tri(a,c,d,color,casts)}
  function canvas(w,h){
    const el=document.createElement('canvas');el.width=w;el.height=h;return el.getContext('2d');
  }
  function texture(ctx){
    let map=new T.CanvasTexture(ctx.canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
  }
  function radial(c,x,y,r,center,middle){
    const grad=c.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,center);grad.addColorStop(.42,middle);grad.addColorStop(1,'rgba(0,0,0,0)');
    c.fillStyle=grad;c.fillRect(x-r,y-r,r*2,r*2);
  }

  scene.background=new T.Color(0x172636);
  scene.fog=new T.FogExp2(0x251f21,.029);
  const dark=0x211c1d,cloth=0x8e2017,bronze=0x976939,clay=0xc28750;
  function god(x,z,s,king){
    local(x,0,z,0,()=>{
      frame.scale(v(s,s,s));
      const coat=king?0xa34424:0x3e665e,face=king?0xd39957:0xb17b49;
      cyl(0,.92,0,1.01,.27,bronze,10,.81);
      cyl(0,1.05,0,.84,.14,brass,10,1.08);
      cyl(0,1.18,0,.89,.23,cloth,10,.77);
      if(king){
        cyl(0,2.98,-.66,1.37,.085,0x764420,28,1,pi/2);
        cyl(0,2.98,-.59,1.27,.067,0xbd874c,28,1,pi/2);
        cyl(0,2.98,-.53,1.2,.057,0x70441f,28,1,pi/2);
        for(let j=0;j<40;j++){
          const a=j*pi/20;
          box(1.043*sin(a),2.98+1.043*cos(a),-.46,.036,.283,.04,brass,0,0,-a);
          lump(1.299*sin(a),2.98+1.299*cos(a),-.58,.044,.044,.045,gold);
        }
      }
      cyl(0,1.59,0,.76,.72,coat,10,.7);
      cyl(0,2.176,0,.55,.66,coat,10,1.18);
      cyl(0,1.93,0,.57,.2,bronze,10);cyl(0,2,0,.612,.07,brass,10);
      for(let i=-6;i<=6;i++)box(.528*sin(i*.224),1.957,.542*cos(i*.224),.085,.088,.066,gold,0,i*.224);
      for(let i=-4;i<=4;i++){
        const xx=i*.083;
        beam([xx,.919,.66],[xx*.73,1.88,.56],.056,i%2?rust:coat);
      }
      for(let k of [-1,1]){
        orb(k*.526,1.42,.304,.368,.435,.425,coat);
        orb(k*.51,1.082,.617,.194,.147,.255,old);
        beam([k*.12,1.21,.68],[k*.326,1.87,.395],.041,brass);
        beam([k*.33,2.61,.32],[-k*.287,2.06,.56],.091,bronze);
        orb(.61*k,2.33,.074,.336,.353,.414,bronze);
        orb(.654*k,2.396,.102,.302,.306,.363,brass);
        orb(k*.648,2.439,.417,.111,.103,.098,coat);
        beam([k*.681,2.37,.19],[k*.763,1.779,.369],.268,coat);
        beam([k*.773,1.788,.364],[k*.353,2.08,.708],.253,coat);
        beam([k*.371,2.06,.69],[k*.307,2.111,.739],.261,brass);
        orb(k*.18,2.108,.715,.18,.128,.13,face);
        for(let j=0;j<4;j++)orb(k*(.086+j*.043),2.137,.789,.037,.082,.055,face);
        for(let j=0;j<3;j++)beam([k*(.598+j*.08),1.81,.54],[k*(.56+j*.08),1.33,.513],.043,j===1?bronze:cloth);
      }
      box(0,2.375,.742,.174,.63,.055,0xe7c688,-.151);
      box(0,2.616,.747,.151,.044,.055,bronze,-.151);
      cyl(0,2.59,0,.31,.37,face);
      orb(0,2.963,0,.389,.479,.371,face);
      orb(0,3.021,-.142,.413,.496,.318,dark);
      orb(0,2.911,.347,.076,.162,.089,face);orb(0,2.841,.388,.087,.066,.078,face);
      orb(0,2.72,.309,.159,.046,.068,0x883b25);
      orb(0,2.537,.223,.235,.231,.173,old);
      for(let j=-3;j<=3;j++){
        let r=j*.048;
        beam([r,2.66,.355],[r*1.22,2.38,.42],.058,j%2?0x312423:old);
        beam([r*1.22,2.38,.42],[r*1.4,2.105+Math.abs(j)*.055,.581],.037,old);
      }
      for(let k of [-1,1]){
        orb(.38*k,2.962,-.001,.072,.163,.109,face);
        orb(.397*k,2.818,.058,.034,.071,.041,brass);
        beam([.068*k,2.99,.356],[.23*k,3.009,.298],.015,dark);
        beam([.036*k,3.051,.385],[.251*k,3.105,.301],.032,dark);
        beam([.032*k,2.771,.398],[.209*k,2.716,.359],.04,old);
        beam([.211*k,2.717,.356],[.246*k,2.546,.329],.028,dark);
        beam([.296*k,3.184,.227],[.336*k,2.711,.172],.046,old);
      }
      cyl(0,3.291,0,.44,.162,dark,14,1.055);
      cyl(0,3.246,0,.447,.047,brass,14);
      cyl(0,3.477,-.034,.373,.291,king?dark:bronze,12,.701);
      orb(0,3.328,.465,.073,.082,.028,brass);
      if(king){
        box(0,3.635,0,.881,.088,.866,old,.033);
        box(0,3.676,0,.922,.032,.893,bronze,.033);
        for(let k of [-1,1]){
          beam([.37*k,3.286,0],[.713*k,3.389,-.055],.041,dark);
          orb(.793*k,3.41,-.06,.18,.083,.079,dark);
        }
        for(let j=-4;j<=4;j++){
          const xx=j*.084;
          beam([xx,3.616,.436],[xx,3.239,.465],.008,brass);
          for(let i=0;i<5;i++)orb(xx,3.557-.08*i,.466,.018,.027,.017,i%2?0xe0c282:0x628476);
        }
      }else cyl(0,3.664,0,.094,.217,brass,7,0);
    });
  }
  box(0,.341,-4.78,8.87,.684,1.93,slate);
  box(0,.725,-4.78,8.91,.122,2.018,stone);
  box(0,.643,-3.807,8.79,.062,.049,bronze);
  god(0,-4.96,1.075,true);
  for(let s of [-1,1]){
    box(s*2.35,.835,-4.66,1.66,.27,1.54,wood);
    local(s*2.35,.238,-4.65,-.27*s,()=>god(0,0,.748,false));
  }
  // The altar table is dark lacquer with flaked bronze inlays.
  box(0,1.019,-3.873,4.04,.124,.733,wood);
  box(0,1.044,-3.493,4.024,.034,.024,bronze);
  box(0,.859,-3.584,3.768,.23,.068,rust);
  for(let s of [-1,1]){
    box(1.808*s,.488,-3.588,.141,.964,.149,wood);
    beam([1.806*s,.51,-3.574],[1.42*s,.972,-3.574],.048,wood);
  }
  for(let j=-7;j<=7;j++)box(j*.213,.852,-3.534,.078,.078,.014,j%2?bronze:brass,0,0,.785);
  cyl(0,1.147,-3.819,.235,.122,bronze,12,.86);
  orb(0,1.329,-3.819,.374,.219,.253,bronze);
  cyl(0,1.498,-3.819,.282,.061,brass,12,.92);
  cyl(0,1.54,-3.819,.198,.018,stone,12);
  for(let i=-1;i<=1;i++){
    let xx=.079*i;
    cyl(xx,1.779,-3.813,.008,.52,0x9e5632,6,1,0,0,-xx);
    orb(xx*1.19,2.04,-3.813,.011,.012,.012,0xff4716,unlit);
  }
  for(let s of [-1,1]){
    orb(.364*s,1.42,-3.819,.061,.139,.057,brass);
    cyl(.691*s,1.116,-3.798,.202,.058,0xa09177,10,1.1);
    for(let i=0;i<3;i++)orb(.691*s+.076*cos(i*2),1.197,-3.798+.079*sin(i*2),.083,.088,.091,0xa8431a);
  }
  // Dusty sandstone floor with wax, snow and scattered straw.
  const floor=canvas(1430,1650);floor.fillStyle='#312826';floor.fillRect(0,0,1430,1650);
  for(let i=-1;i<12;i++)for(let j=0;j<18;j++){
    const x=i*135+j%2*63,y=j*96;
    floor.fillStyle=pick('#71675d','#645e59','#665d54','#5f5653','#696463');
    floor.fillRect(x+2,y+2,132,93);
    floor.fillStyle='#423b3b';floor.fillRect(x+1,y+2,133,1);
  }
  for(let i=0;i<19500;i++){
    floor.fillStyle=pick('#35261e19','#30231a28','#eee9cb10','#ffeacf21');
    floor.fillRect(range(-100,1430),range(0,1650),range(.1,i<9900?27:3),range(1,i<9900?4:3));
  }
  for(let x of [0,1430])for(let y of [0,710,1650])radial(floor,x,y,624,'#190e0dcc','#1b110b88');
  for(let i=0;i<980;i++){
    const x=range(0,1430),y=range(44,1610);
    if(x>255&&x<1210&&y>477&&y<1440&&rnd()>.15)continue;
    floor.save();floor.translate(x,y);floor.rotate(rnd()*pi);floor.fillStyle=pick('#956136','#b78547','#291d11','#9d8056');
    floor.fillRect(0,0,range(5,42),range(.64,2));floor.restore();
  }
  radial(floor,710,264,458,'#372311bf','#46231433');
  const fl=new T.Mesh(new T.PlaneGeometry(9.8,11.4),new T.MeshStandardMaterial({map:texture(floor),roughness:.92}));
  fl.rotation.x=-pi/2;fl.position.z=-.55;fl.receiveShadow=true;scene.add(fl);
  // A snow-flecked, striated boulder has been dragged beside the doors.
  lump(-1.87,.314,3.714,.716,.566,.482,stone,.14,.055,.086);
  for(let j=0;j<6;j++)lump(-1.88,.14+j*.119,3.76,.76-j*.036,.131,.523-j*.009,j%2?0x565154:0x79726a,.12,.043,.106);
  lump(-1.906,.804,3.747,.447,.109,.362,ice,.155,.027,.121);
  for(let i=0;i<64;i++){
    const x=range(-4.38,4.38),z=range(4.08,4.39);
    lump(x,.005,z,range(.13,.46),range(.051,.134),range(.11,.37),pick(snow,ice),range(0,pi),0,0,false);
  }
  // A slit of light between the planked doors changes as the depot ignites.
  const cold=new T.Color(0x80baff),hot=new T.Color(0xff6923);
  const rim=new T.MeshBasicMaterial({color:cold});
  const dp=new T.Mesh(new T.BoxGeometry(3.7,3.449,.055),rim);
  dp.position.set(0,1.685,4.602);scene.add(dp);
  box(0,2.837,-5.84,9.27,5.72,.266,0x533426);
  box(0,4.582,4.505,9.4,2.16,.18,0x614f43);
  box(0,3.584,4.34,9.4,.303,.344,wood);
  box(0,3.336,4.303,4.34,.137,.224,old);
  for(let s of [-1,1]){
    for(let i=0;i<7;i++){
      const x=s*(.149+i*.24);
      box(x,1.74,4.42,.238,3.312,.178,tint(wood2,range(.58,.98)));
      for(let j=0;j<17;j++)box(x+range(-.11,.11),range(.44,3.06),4.323,range(.003,.014),range(.044,.623),.008,tint(wood,range(.93,1.99)));
    }
    for(let h of [.239,.969,2.48,3.201]){
      box(.867*s,h,4.258,1.641,.117,.126,wood);
      for(let j=0;j<7;j++)orb(s*(.17+j*.231),h,4.186,.026,.026,.022,iron);
    }
    box(.079*s,1.764,4.271,.099,3.347,.078,old);
    cyl(.316*s,1.749,4.207,.136,.041,bronze,12,1,pi/2);
    orb(.316*s,1.749,4.161,.059,.063,.057,brass);
    for(let j=0;j<12;j++){
      const a=j*pi/6,b=a+pi/6;
      beam([.316*s+.088*sin(a),1.658+.093*cos(a),4.12],[.316*s+.088*sin(b),1.658+.093*cos(b),4.12],.015,brass);
    }
    box(1.79*s,1.746,4.328,.187,3.477,.216,wood2);
    box(3.254*s,1.745,4.522,2.82,3.55,.209,0x6e5b4c);
    box(3.245*s,.558,4.34,2.75,1.119,.189,wood);
    for(let x=2;x<4.43;x+=.193)box(x*s,.57,4.202,.041,1.13,.043,wood2);
    box(3.128*s,2.286,4.313,1.775,1.567,.081,0xffffff,0,0,0,outside);
    for(let i=-5;i<=5;i++)box(3.128*s+i*.177,2.285,4.223,i%5?.045:.102,1.662,.104,old);
    for(let i=-2;i<3;i++)box(3.128*s,2.285+i*.389,4.201,1.899,i%2?.051:.091,.096,wood);
    for(let z of [-2.65,.91,3.86]){
      cyl(s*4.02,2.54,z,.208,5.14,rust,12);cyl(s*4.02,.168,z,.325,.33,stone);
      cyl(s*4.02,.399,z,.257,.111,bronze);
      for(let j=0;j<3;j++)box(s*4.02,4.407+j*.178,z,.564+j*.282,.163,.542+j*.31,j%2?wood:rust);
    }
    box(4.591*s,2.611,-.62,.214,5.27,10.27,0x625042);
    box(4.376*s,.513,-.62,.113,1.04,10.21,old);
    box(4.384*s,1.076,-.62,.172,.083,10.215,wood2);
    for(let z of [-.86,2.45]){
      box(4.41*s,2.596,z,.069,2.36,2.723,0x7291af,0,0,0,unlit);
      for(let i=-7;i<=7;i++)box(4.331*s,2.596,z+i*.19,.085,2.447,i===7||i===-7?.136:.054,wood);
      for(let i=-3;i<=3;i++)box(4.33*s,2.596+i*.393,z,.125,.082,2.769,old);
    }
  }
  for(let z of [-4.01,-2.65,.91,3.86])box(0,5.019,z,9.32,.352,.34,wood);
  for(let i=-12;i<12;i++){
    const x=i*.395;
    if(i>=-7&&i<=-4){
      box(x,5.282,2.496,.378,.241,4.836,old);
      box(x,5.306,-4.594,.378,.213,range(1.982,3.39),wood,.116);
    }else box(x,5.306,-.377,.384,.234,11.182,pick(wood,ash,old));
  }
  beam([-3.32,4.91,-2.65],[-1,4.163,-.98],.167,wood2,.125);
  beam([-3.55,4.91,-2.2],[-2.169,3.87,-1.144],.129,old,.135);
  box(-1.993,5.56,-1.39,2.78,.166,3.455,0x9dcaf3,0,0,0,unlit);
  function drape(x,y,z,width,len){
    for(let i=0;i<12;i++){
      const xx=x+(i-5.5)*width/12,h=len*(.98+.024*cos(i*3)+.018*sin(i));
      const zz=z+.042*sin(i*1.69);
      box(xx,y-h/2,zz,width/12+.013,h,.046,tint(cloth,.58+.42*sin(i*1.69+.88)+.24),0,.185*sin(i*1.69));
      box(xx,y-h+.126,zz+.023,width/12+.015,.034,.046,bronze);
    }
  }
  for(let s of [-1,1]){
    drape(3.379*s,5,-3.915,1.269,3.935);drape(1.566*s,5,-4.168,.317,2.326);
    for(let j=0;j<22;j++){
      let u=j/21;
      const x=s*(.012+u*3.69),y=4.918-.635*sin(u*pi);
      box(x,y,-3.997+.062*sin(j*1.81),.195,.481,.128,tint(cloth,.9+.27*sin(j*1.81)),0,0,-s*.41*cos(u*pi));
      box(x,y-.22,-3.912+.062*sin(j*1.81),.198,.031,.041,brass,0,0,-s*.411*cos(u*pi));
    }
    for(let j=0;j<28;j++){
      const x=range(3.51,4.17)*s,z=range(-3.02,.34);
      lump(x,.01,z,range(.092,.299),range(.039,.071),range(.085,.28),pick(snow,ice),range(0,pi));
    }
    for(let j=0;j<5;j++){
      box(s*range(3.78,4.17),.11+j*.1,-1.891+range(-.41,.41),.148,.12,range(.634,1.992),wood,.11,range(-.48,.48),-.09);
    }
  }
  const puff=canvas(128,128);radial(puff,64,64,64,'rgba(255,255,255,1)','rgba(239,237,221,.274)');
  const glowTex=texture(puff),flames=[],smoke=[];
  function sprite(x,y,z,d,c,op,dir=T.AdditiveBlending){
    const sp=new T.Sprite(new T.SpriteMaterial({map:glowTex,color:c,transparent:true,depthWrite:false,blending:dir,opacity:op}));
    sp.position.set(x,y,z);sp.scale.setScalar(d);scene.add(sp);return sp;
  }
  for(let s of [-1,1])for(let i=0;i<4;i++){
    const x=s*(1.047+i*.226),z=-3.788+sin(i*2.1)*.098,r=.047,y=1.39+range(.013,.23);
    cyl(x,1.107,z,.092,.041,brass,8);
    cyl(x,1.174,z,.029,.131,bronze,8);
    cyl(x,1.234,z,.086,.069,brass,8,1.22);
    cyl(x,(y+1.249)/2,z,r,y-1.249,verm,9,.956);
    cyl(x,y+.043,z,.034,.112,0xffde7d,7,0,0,0,0,unlit);
    orb(x,y+.023,z,.027,.044,.027,0xfffadc,unlit);
    flames.push(sprite(x,y+.06,z,.813,0xff8124,.383));
  }
  for(let i=0;i<18;i++)smoke.push(sprite(0,2.1,-3.81,.16,0xbad3e9,.17));
  const sky=new T.HemisphereLight(0xabcdf7,0x765956,1.183);scene.add(sky);
  const side=new T.DirectionalLight(0x9bcaff,1.173);
  side.position.set(-2.311,5.33,1.75);scene.add(side);
  function point(x,y,z,color,n,r){
    const light=new T.PointLight(color,n,r,2);light.position.set(x,y,z);scene.add(light);return light;
  }
  const l=point(-1.262,1.79,-3.243,0xff8922,8.4,5.96),r=point(1.298,1.79,-3.232,0xff9929,8.3,5.96);
  point(-1.608,3.02,-1.86,0x91cbff,12,6.6);
  const door=point(0,1.96,3.534,0x99cfff,3.6,6.46);
  const doorAura=sprite(0,1.771,4.102,1.7,0x9dd3ff,.41);doorAura.scale.set(1.22,4.98,1);
  const shaft=(x,bx,w,height,depth,zz,col,opacity)=>{
    const b=new T.CylinderGeometry(w*.41,w,1,18,1,true);
    const p=b.attributes.position;
    for(let i=0;i<p.count;i++){
      const k=p.getY(i)+.5;
      p.setXYZ(i,p.getX(i)+k*x+(1-k)*bx,k*height,p.getZ(i)*depth+zz);
    }
    const m=new T.Mesh(b,new T.MeshBasicMaterial({color:col,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    scene.add(m);return m;
  };
  shaft(-2.123,-.398,1.36,5.373,1.072,-1.39,0x8acbff,.052);
  shaft(-2.136,-.59,.897,5.373,.873,-1.492,0x8acbff,.061);
  shaft(-1.953,-.349,.23,5.373,1.1,-1.14,0xa2d0ff,.059);
  const stripe=new T.Mesh(new T.PlaneGeometry(.31,3.81),new T.MeshBasicMaterial({transparent:true,opacity:.334,color:0x90caff,depthWrite:false,blending:T.AdditiveBlending}));
  stripe.rotation.x=-pi/2;stripe.rotation.z=-.185;stripe.position.set(.351,.007,2.384);scene.add(stripe);
  const flakes=[],mist=[];
  for(let i=0;i<158;i++){
    const t=rnd()*5.322,px=-2.142+t*.286+range(-1.16,1.176),zz=range(-2.59,-.71);
    flakes.push(px,t,zz);mist.push([px,t,zz,range(.17,.91)]);
  }
  const dots=new T.BufferGeometry();
  dots.setAttribute('position',new T.Float32BufferAttribute(flakes,3));
  scene.add(new T.Points(dots,new T.PointsMaterial({size:.026,color:0xc3dbef,transparent:true,opacity:.75,depthWrite:false})));
  for(const {geo,mat,parts,shadow} of batches.values()){
    const mesh=new T.InstancedMesh(geo,mat,parts.length);
    parts.forEach(([m,col],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,col)});
    mesh.castShadow=shadow&&mat===litMat;mesh.receiveShadow=mat===litMat;
    scene.add(mesh);
  }
  batches.clear();
  const winterWindow=new T.Color(0x6b8097),fireWindow=new T.Color(0xde6930);
  outside.color.copy(winterWindow);
  return {update(t,fire=0,dt){
    const f=fire*(.907+.062*sin(t*13)+.031*cos(t*28.3));
    door.intensity=2.423+f*18;door.color.copy(cold).lerp(hot,fire);
    outside.color.copy(winterWindow).lerp(fireWindow,f);
    rim.color.copy(cold).lerp(hot,fire);stripe.material.color.copy(rim.color);
    stripe.material.opacity=.23+.421*f;
    doorAura.material.color.copy(rim.color);doorAura.material.opacity=.19+f*.451;
    l.intensity=7.94+.62*sin(t*16.5)+.41*cos(t*21.43);
    r.intensity=8.4+.7*sin(t*16)+.56*cos(t*23.91);
    flames.forEach((fl,i)=>{fl.material.opacity=.45+.09*cos(t*17+i*2)+.05*cos(t*26+i*1.241)});
    smoke.forEach((sp,i)=>{
      const k=(i/smoke.length+t*.297)%1;
      sp.position.set(.048*sin(t*1.593+5*k)+k*.363*sin(6*k-t*2.1),2.059+k*1.267,-3.811+.088*cos(t+11*k));
      sp.scale.set(.066+k*.379,.121+k*.497,1);
      sp.material.opacity=.157*(1-k);
    });
    const p=dots.attributes.position;
    mist.forEach(([x,h,z,k],i)=>{
      const y=(h+5.33-(t*k)%5.33)%5.33;
      p.setXYZ(i,x+.23*sin(k*t+z),y,z+.123*sin(t*.87+k));
    });p.needsUpdate=true;
  }};
};
})();
