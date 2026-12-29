// Cangzhou in winter. All structures are dimensioned in metres and built locally.
(function(){
'use strict';
window.makeWorld=function(scene){
  const T=THREE, pi=Math.PI, tau=2*pi, sin=Math.sin, cos=Math.cos;
  let seed=4426732;
  function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const range=(a,b)=>a+rnd()*(b-a), pick=(...a)=>a[(rnd()*a.length)|0];
  const wood=0x4a3028,wood2=0x79513b,old=0x302529,ash=0x352c2d,
    iron=0x252635,brass=0xc18d50,gold=0xf4c685,red=0x973025,rust=0x721d19,
    verm=0xc53823,stone=0x645e5f,slate=0x404653,snow=0xdee9f3,ice=0xb7ccdb;
  const litMat=new T.MeshLambertMaterial({side:T.DoubleSide}),
    unlit=new T.MeshBasicMaterial({side:T.DoubleSide}),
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
    key=key+(mat===litMat?'':'-lit')+(shadow?'':'-ns');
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
  // The road is painted from a seeded field of crushed snow, ruts, slate and debris.
  const unit=32,W=64,H=80,g=canvas(W*unit,H*unit);
  g.scale(unit,unit);g.translate(W/2,30);
  g.fillStyle='#cfdeeb';g.fillRect(-32,-30,W,H);
  function ellipse(x,z,w,h,col,a=0){
    g.fillStyle=col;g.beginPath();g.ellipse(x,z,w,h,a,0,tau);g.fill();
  }
  function ao(x,z,r){radial(g,x,z,r,'rgba(22,29,39,.82)','rgba(31,40,55,.44)')}
  for(let i=0;i<1100;i++)ellipse(range(-24,24),range(-22,43),range(.15,3),range(.05,1.1),pick('#5972910a','#51658510','#ffffff14'),range(-.6,.1));
  const sway=z=>.8*sin(z*.25)+.38*sin(z*.57),dy=z=>Math.abs(z-1);
  // Old rectangular paving disappears into fresh snow.
  for(let row=-20;row<21;row++){
    for(let ix=-10;ix<=10;ix++){
      const x=(ix+(row%2)*.5)*1.24,z=row*.65;
      if(Math.hypot(x,z)>12.9||rnd()<.18)continue;
      const w=range(.57,.61),h=range(.285,.318);
      g.save();g.translate(x,z);g.rotate(range(-.03,.03));
      g.globalAlpha=range(.09,.42);
      g.beginPath();g.moveTo(-w+.04,-h);g.lineTo(w-.02,-h);g.lineTo(w,h-.05);
      g.lineTo(w-.05,h);g.lineTo(-w,h-.015);g.lineTo(-w,-h+.05);g.closePath();
      g.lineWidth=.035;g.strokeStyle='#495367';g.stroke();
      g.fillStyle=pick('#808896','#5e6871','#737c88','#b4bdc6');g.fill();
      g.restore();
    }
  }
  for(let i=0;i<8500;i++){
    const z=range(-12,44),road=z>10, x=road?sway(z)+(rnd()+rnd()-1)*4.7:range(-12,12);
    if(!road&&Math.hypot(x,z)>11)continue;
    let dark=rnd()<(road?.64:.3);
    ellipse(x,z,range(.05,1.2),range(.02,.38),dark?pick('#625b5610','#38425715','#46527116'):'#ffffff18',range(-.3,.5));
  }
  for(let i=0;i<6000;i++){
    let z=range(10,43),x=sway(z)+pick(-1.18,1.18)+range(-.21,.21);
    ellipse(x,z,range(.01,.09),range(.02,.28),pick('#2c282610','#705d5715','#37322810'),-.2*cos(z*.25)-.2*cos(z*.57));
  }
  for(let k=0;k<4;k++)for(let i=0;i<62;i++){
    let z=40-.54*i+range(-.1,.1),x=(k-1)*1.12-.55+sway(z+k*3)+(i%2?.15:-.15)+range(-.07,.07);
    ellipse(x,z,.075,.155,'#42435744',range(-.4,.4));ellipse(x,z+.018,.06,.12,'#c8dae666',range(-.3,.3));
  }
  for(let i=0;i<23000;i++){
    let z=range(-15,43),x=range(-16,16);if(z>12&&rnd()<.5)x=sway(z)+range(-3,3);
    const hay=x<-4&&z>17;
    ellipse(x,z,range(.007,hay?.2:.066),range(.006,.03),hay?pick('#62422d99','#b5874e94'):pick('#2b2d3542','#473d3792','#ffffffb2','#1c273050'),rnd()*pi);
  }
  // Cracked stone and dry pine twigs.
  for(let i=0;i<190;i++){
    let z=range(-12,39),x=z>12?range(-6,6):range(-11,11),a=range(0,tau);
    g.lineWidth=range(.01,.024);g.strokeStyle=pick('#3a312b6e','#1d222e6a','#75514286');
    g.beginPath();g.moveTo(x,z);
    for(let j=0;j<6;j++){
      a+=range(-1.2,1.2);x+=.11*cos(a);z+=.11*sin(a);g.lineTo(x,z);
      if(rnd()<.18){g.lineTo(x+.12*cos(a+.9),z+.12*sin(a+.9));g.moveTo(x,z)}
    }g.stroke();
  }
  function finishGround(){
    g.save();g.resetTransform();g.globalCompositeOperation='overlay';
    for(const [d,alpha] of [[64,.58],[23,.32],[7,.24],[2,.28],[1,.14]]){
      const nt=canvas(Math.ceil(W*unit/d),Math.ceil(H*unit/d));
      const noise=nt.createImageData(nt.canvas.width,nt.canvas.height);
      for(let i=0;i<noise.data.length;i+=4){
        let m=rnd()*255;noise.data[i]=noise.data[i+1]=noise.data[i+2]=m;noise.data[i+3]=255;
      }
      nt.putImageData(noise,0,0);g.globalAlpha=alpha;
      g.drawImage(nt.canvas,0,0,W*unit,H*unit);
    }
    g.restore();
    const map=texture(g);
    const mat=new T.MeshStandardMaterial({map,roughness:.92,metalness:0,bumpMap:map,bumpScale:.043});
    const ground=new T.Mesh(new T.PlaneGeometry(W,H),mat);
    ground.rotation.x=-pi/2;ground.position.z=10;ground.receiveShadow=true;scene.add(ground);
    box(0,-.14,0,200,.22,200,ice,0,0,0,litMat,false);
  }
  // Lantern halos are additive quads sorted by depth, one shared draw call.
  const bloom=canvas(128,128);
  radial(bloom,64,64,64,'rgba(255,206,127,1)','rgba(255,93,20,.24)');
  function glow(x,y,z,r,strength){
    const pos=v(x,y,z).applyMatrix4(frame);lum.push({pos,r,strength});
    g.save();g.globalCompositeOperation='overlay';
    radial(g,pos.x,pos.z,r*1.6,'rgba(255,159,47,.91)','rgba(255,110,34,.46)');g.restore();
  }
  function point(x,y,z,p,r){
    const light=new T.PointLight(0xff9b42,p,r,2);light.position.set(x,y,z).applyMatrix4(frame);scene.add(light);lights.push(light);
  }
  function lantern(x,y,z,r=.28){
    cyl(x,y+r*1.87,z,.016,r*1.45,old,5);
    orb(x,y,z,r,r*1.24,r,0xff792c,unlit);
    orb(x,y,z,r*1.018,r*.8,r*1.018,0xffad52,unlit);
    for(let i=0;i<8;i++){
      const dx=sin(i*pi/4)*r,dz=cos(i*pi/4)*r;
      beam([x+dx*.62,y-r,z+dz*.62],[x+dx*1.04,y,z+dz*1.04],.009,red);
      beam([x+dx*.62,y+r,z+dz*.62],[x+dx*1.04,y,z+dz*1.04],.009,red);
    }
    for(let j of [-1,1]){
      cyl(x,y+r*j*1.15,z,r*.58,.08,ash);
      cyl(x,y+r*j*1.02,z,r*.65,.045,brass);
      cyl(x,y+r*j*.75,z,r*.88,.025,rust);
    }
    cyl(x,y-r*1.96,z,r*.095,r*1.42,verm,6,1.9);
    glow(x,y,z,r*9.4,.77);
  }
  const signs=new Map();
  function sign(x,y,z,w,h,label,bg='#262022',fg='#ffd385',cloth=false){
    const key=label+bg+fg+cloth;
    if(!signs.has(key)){
      const cw=w>h?768:240,ch=Math.round(cw*h/w),ctx=canvas(cw,ch);
      ctx.fillStyle=bg;ctx.fillRect(0,0,cw,ch);
      for(let i=0;i<2400;i++){
        ctx.fillStyle=pick('#ffffff13','#00000028','#ffe9ac11');
        ctx.fillRect(rnd()*cw,rnd()*ch,range(2,.17*cw),range(.6,3));
      }
      ctx.strokeStyle=fg;ctx.lineWidth=4;ctx.strokeRect(9,9,cw-18,ch-18);
      ctx.lineWidth=1.5;ctx.strokeRect(17,17,cw-34,ch-34);
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=fg;
      const f=Math.floor(Math.min(cw/(w>h?label.length:1),ch/(w>h?1:label.length))*.89);
      ctx.font='bold '+f+'px "STXingkai","STKaiti","KaiTi",serif';
      ctx.shadowColor='#13090377';ctx.shadowOffsetX=2;ctx.shadowOffsetY=4;
      for(let i=0;i<label.length;i++){
        const a=(i+.5)/label.length*.86+.07;
        ctx.fillText(label[i],cw*(w>h?a:.5),ch*(w>h?.51:a)+.04*f);
      }
      if(cloth){
        ctx.globalCompositeOperation='destination-out';ctx.fillStyle='#000';
        for(let i=0;i<35;i++){
          const u=rnd()*cw;ctx.beginPath();ctx.moveTo(u,ch);ctx.lineTo(u+6,ch-range(1,62));ctx.lineTo(u+range(2,13),ch);ctx.fill();
        }
      }
      signs.set(key,new T.MeshBasicMaterial({map:texture(ctx),alphaTest:.3,side:T.DoubleSide,fog:true}));
    }
    const geo=new T.PlaneGeometry(w,h,cloth?5:1,cloth?15:1);
    const mesh=new T.Mesh(geo,signs.get(key));mesh.position.set(x,y,z);mesh.applyMatrix4(frame);scene.add(mesh);
    if(cloth){curtains.push({geo,phase:rnd()*tau,original:geo.attributes.position.array.slice()})}
  }
  function banner(x,z,a,txt,small=false){
    local(x,0,z,a,()=>{
      const h=small?3.5:5.4;
      cyl(0,h/2,0,.067,h,wood2,8);
      for(let j of [.32,.39,h-.22,h-.5])cyl(0,j,0,.079,.065,ash,8);
      cyl(0,h+.14,0,.09,.32,brass,6,0);
      box(.56,h-.34,0,1.54,.077,.08,wood);
      sign(.66,h-(small?1.29:1.77),.04,1.02,small?1.75:2.76,txt,small?'#ddbb83':'#8c211b',small?'#241d1b':'#d59756',true);
      cyl(0,.2,0,.265,.4,slate,6,.78);
      cyl(0,.409,0,.216,.046,snow,6,.94);
    });ao(x,z,.78);
  }
  function roof(y,w,d,h,accent=rust,thick=1){
    // Swept hipped roof. The top collapses to a single ridge, while the corners kick upward.
    const ridge=Math.max(.18,w-d*.72),w2=w*.5,d2=d*.5,kick=Math.min(.95,.127*d);
    for(let face=0;face<4;face++){
      const side=face%2,sg=face<2?1:-1;
      const point=(u,t,dy=0)=>{
        const sideX=ridge/2+(w2-ridge/2)*t;
        const x=(side?sideX:sideX*u)*sg,z=d2*t*(side?u:1)*sg;
        return [x,y+dy+h*Math.pow(1-t,1.61)+kick*Math.pow(Math.abs(u),4)*Math.pow(t,2.5),z];
      };
      const segments=Math.ceil((side?d:w)/.34),steps=7;
      for(let i=0;i<segments;i++){
        const u=i/segments*2-1,b=(i+1)/segments*2-1;
        for(let j=0;j<steps;j++){
          const t=j/steps,n=(j+1)/steps;
          const layer=range(.94,1.04);
          quad(point(u,t,.075),point(b,t,.075),point(b,n,.075),point(u,n,.075),tint(snow,layer));
          quad(point(u,t,-.12),point(b,t,-.12),point(b,n,-.12),point(u,n,-.12),i%3?ash:wood);
          if((!side||j>3)&&i%2===0)beam(point(u,t,.068),point(u,n,.068),.039,ice,0,false);
        }
        const p=point(u,1),q=point(b,1);
        beam(p,q,.12*thick,slate);
        beam(point(u,1,.094),point(b,1,.094),.071*thick,snow);
        beam(point(u,.981,-.19),point(b,.981,-.19),.16*thick,accent,.15);
        beam(point(u,.969,-.33),point(b,.969,-.33),.115*thick,wood,.105);
        if(i%2===0)beam(point(u,1,-.19),point(u,.88,-.27),.086,brass,.085);
        cyl(p[0],p[1]-.03,p[2],.11*thick,.112,iron,8,.87,side?0:pi/2,0,side?pi/2:0);
      }
      for(let j=0;j<steps;j++){
        const t=j/steps,n=(j+1)/steps;
        beam(point(-1,t,.18),point(-1,n,.18),.144,iron);
        beam(point(-1,t,.29),point(-1,n,.29),.091,ice);
      }
      const a=point(-1,1,.17),sx=Math.sign(a[0]),sz=Math.sign(a[2]);
      const q=[a[0]+sx*.29,a[1]+.19,a[2]+sz*.3];
      beam(a,q,.134,iron);beam(q,[q[0]+sx*.135,q[1]+.38,q[2]+sz*.14],.086,iron);
      if(thick>.8){
        cyl(a[0],a[1]-.65,a[2],.011,.82,iron,5);
        cyl(a[0],a[1]-1.12,a[2],.15,.22,brass,8,.48);
        box(a[0],a[1]-1.44,a[2],.058,.45,.017,red);
      }
    }
    box(0,y+h+.15,0,ridge+.48,.4,.36,slate);box(0,y+h+.365,0,ridge+.55,.122,.424,snow);
    for(let s of [-1,1]){
      const x=s*(ridge*.5+.1);
      beam([x,y+h+.18,0],[x+s*.34,y+h+.6,0],.21,iron);
      beam([x+s*.34,y+h+.6,0],[x+s*.25,y+h+1,0],.135,iron);
      lump(x+s*.25,y+h+.95,0,.16,.09,.17,ice);
      if(thick>.8)for(let i=0;i<4;i++){
        const px=x-s*(.35+i*.42);cyl(px,y+h+.51,0,.088,.23,slate,6,.55);
        orb(px,y+h+.64,0,.081,.092,.083,ice);
      }
    }
  }
  function stairs(width,z,steps){
    for(let i=0;i<steps;i++){
      const y=.17*(steps-i),zz=z+i*.42;
      box(0,y/2-.015,zz,width,y,.45,i%2?stone:slate);
      for(let j=0;j<10;j++){
        let x=(j-4.5)*width/10;
        box(x,y+.005,zz,width/10-.018,range(.027,.046),.43,tint(Math.abs(x)>width*.31?snow:0x98a2b0,range(.82,1)));
      }
      for(let s of [-1,1]){
        box(s*(width*.5+.18),y/2+.1,zz,.36,y+.2,.446,slate);
        box(s*(width*.5+.18),y+.23,zz,.376,.069,.453,snow);
        if(i===0||i===steps-1){
          const x=s*(width*.5+.18);
          box(x,y+.52,zz,.29,.98,.29,stone);
          box(x,y+1,zz,.38,.095,.38,slate);
          lump(x,y+1.22,zz,.21,.24,.21,stone);lump(x,y+1.38,zz,.22,.098,.22,snow);
        }
      }
    }
  }
  function hall(w,d,temple){
    const floor=temple?1.02:.51,h=temple?4.65:3.4,front=d*.5,top=floor+h, color=temple?rust:wood;
    box(0,floor*.5,0,w+2.1,floor,d+2.34,slate);
    box(0,floor-.07,0,w+2.18,.16,d+2.43,stone);
    box(0,floor+.02,0,w+2.18,.057,d+2.45,snow);
    stairs(temple?6:3.2,front+1.4,temple?6:3);
    box(0,floor+h*.5,0,w,h,d,old);
    for(let j=0;j<5;j++)box(0,top-.17-j*.31,front+.07,w,.3,.19,j%2?wood:old);
    const bay=w/5;
    for(let s of [-1,1]){
      for(let k=0;k<2;k++){
        const x=(1+k)*bay*s;
        box(x,floor+h*.48,front+.12,bay-.26,h*.54,.09,0x482b22);
        box(x,floor+h*.48,front+.2,bay-.43,h*.48,.062,temple?(k?0xa14d2b:0xd67437):0xf29a4e,0,0,0,unlit);
        for(let i=-4;i<=4;i++)box(x+i*(bay-.42)/8,floor+h*.48,front+.247,.042,h*.49,.04,ash);
        for(let i=-2;i<=2;i++)box(x,floor+h*.48+i*.107*h,front+.251,bay-.36,.044,.04,ash);
        for(let i of [-1,1])box(x,floor+h*(.48+i*.25),front+.23,bay-.33,.115,.13,wood);
        if(!k)glow(x,floor+h*.49,front+.52,2.7,.33);
      }
      for(let i=0;i<3;i++){
        const x=(i+.5)*bay*s,z=front+.65;
        box(x,floor+h*.5,front+.22,.21,h,.24,color);
        cyl(x,floor+h*.465,z,.166,h*.93,color,12);
        for(let j of [.1,.28,h-.93,h-.75]){
          cyl(x,floor+j,z,j<.31?.235:.186,j<.31?.2:.073,j<.31?stone:brass);
        }
        for(let j=0;j<4;j++){
          box(x,top-.73+j*.17,z,.5+.29*j,.14,.44+.16*j,j%2?wood:color);
          box(x,top-.7+j*.17,z+.28+j*.079,.15+.114*j,.07,.057,brass);
        }
        if(temple&&i===0)sign(x,floor+h*.46,z+.175,.291,2.84,s===1?'一方水土一方神':'半壁江山半壁雪','#7d1c16','#eccc85');
        if(i===1||i===0)lantern(x,top-1.38,z+.55,temple?.329:.25);
      }
      for(let j=0;j<10;j++){
        box(s*w*.501,floor+.18+j*.094*h,0,.116,h*.091,d,wood);
      }
      local(s*.25*bay,floor,front+.23,temple?(s===1?.16:-.04):0,()=>{
        for(let j=0;j<6;j++)box((j-2.5)*bay/12,h*.385,0,bay/12-.008,h*.77,.125,tint(color,range(.56,1)));
        for(let hv of [.15,.6]){
          box(0,hv*h,.071,bay*.5,.098,.044,old);
          for(let j=-2;j<=2;j++)orb(j*bay*.083,hv*h,.11,.035,.035,.032,brass);
        }
        cyl(-s*.142*bay,.36*h,.114,.114,.06,brass,8,1,pi/2);
      });
    }
    box(0,top-.23,front+.68,w+1,.375,.39,color);
    box(0,top-.12,front+.91,w+1.1,.032,.046,brass);
    if(temple){
      box(0,top-.31,front+1.075,3.36,1.23,.162,brass);
      sign(0,top-.31,front+1.167,3.28,1.17,'廟神山','#1e2023','#ffe29a');
      point(0,top-1.49,front+2.11,26,8);
      box(0,top+1.45,0,w*.67,2.47,d*.57,wood);
      roof(top+.68,w+3.4,d+3.7,1.83,rust);
      roof(top+3.56,w*.71+2.9,d*.76+1.8,2.53,rust,.86);
      for(let i=-4;i<=4;i++){
        box(i*1.01,top+2.95,d*.286,.94,1.21,.13,ash);
        box(i*1.01,top+2.83,d*.286+.09,.085,1.73,.14,red);
      }
    }else roof(top+.44,w+2.7,d+3.2,2.34,wood,.78);
  }
  local(0,0,-19.5,0,()=>hall(13,7.6,true));ao(0,-15,9);
  local(12.54,0,34,-pi/2,()=>hall(8.2,5.5,false));ao(10.5,34,6);
  point(8.25,2.42,33.4,24,7);
  banner(7.65,36.61,-.35,'酒',true);
  banner(-7.82,33.2,.24,'草料場');
  banner(8.14,19.1,-.5,'滄州');
  banner(-10.5,-9.65,.2,'山神');
  banner(9.36,-10.2,-.2,'山神');
  function wall(x,z,w,angle){
    local(x,0,z,angle,()=>{
      box(0,1.26,0,w,2.5,.46,0x9f9791);
      box(0,.28,0,w+.09,.59,.61,slate);
      box(0,2.55,0,w+.33,.21,.7,wood);
      for(let s of [-1,1]){
        box(0,2.738,s*.26,w+.58,.125,.71,iron,s*.38);
        box(0,2.825,s*.26,w+.58,.099,.718,snow,s*.38);
      }
      for(let i=-w*.5+.2;i<=w*.5;i+=3.3){
        box(i,1.3,0,.32,2.58,.51,wood);
        box(i,2.49,0,.49,.22,.66,wood2);
      }
      for(let i=0;i<w*2;i++)box(range(-w*.48,w*.48),range(.5,.77),.24,range(.2,.65),range(.04,.18),.047,stone);
    });
  }
  for(let s of [-1,1]){
    wall(13.91*s,-14.3,12,0);
    wall(15.94*s,-.87,26,-pi/2*s);
    wall(12.74*s,12.83,11.6,pi);
    for(let i=0;i<10;i++)ao(s*15.67,-13+i*2.73,2.87);
  }
  // The old gate is mostly gone. Part of the painted crossbar still stands.
  for(const s of [-1,1]){
    const x=s*6.36;
    ao(x,13,3.1);colliders.push({x,z:13,r:.64});
    box(x,.29,13,1.12,.58,1.15,slate);box(x,.62,13,.88,.18,.95,stone);
    box(x,.73,13,.91,.064,1,snow);cyl(x,3.32,13,.3,5.44,red,10);
    for(let i of [.97,1.11,4.46,4.69,5.61])cyl(x,i,13,.325,.088,iron);
    box(x,5.85,13,1.1,.28,1.04,rust);box(x,6.04,13,1.16,.13,1.14,snow);
    cyl(x,6.35,13,.28,.49,iron,6,.38);cyl(x,6.54,13,.13,.23,snow,6,0);
    beam([x,3.8,13],[x-s*1.41,5.23,13],.21,wood,.216);
    beam([x,3.59,13],[x,1.1,13+s*1.62],.12,wood);
    box(x,4.43,13,2.43,.16,1.05,wood);
    lantern(x-.92*s,3.59,13.41,.313);
    lantern(x+.57*s,3.69,12.62,.27);
    for(let i=0;i<6;i++){
      const px=x+s*(1.08+.33*i),h=range(.76,2.06);
      box(px,h/2,13.35,.23,h,.18,wood2,0,0,range(-.2,.2));
    }
    local(x,0,13,0,()=>{
      for(let i=0;i<12;i++){
        let theta=range(.16,pi-.16),y=range(1.18,4.32);
        box(.302*cos(theta),y,.302*sin(theta),range(.01,.047),range(.12,.45),.02,wood2,0,pi/2-theta);
      }
    });
  }
  box(0,5.19,13,15.39,.44,.36,rust);
  box(0,5.46,13,15.41,.146,.46,snow);
  box(0,4.84,13,13.45,.17,.32,wood);
  for(let i=-14;i<=14;i++)orb(i*.48,5.2,13.194,.039,.044,.024,brass);
  for(let a of [0,pi])local(0,5.1,13,a,()=>{
    box(0,0,.29,2.95,1.03,.16,wood);
    sign(0,0,.38,2.83,.94,'廟神山','#231d19','#deb57c');
  });
  point(-5.26,3.4,14.21,16,6);point(5.26,3.41,14.21,16,6);
  function barn(x,z,r,h){
    ao(x,z,r*1.9);
    local(x,0,z,0,()=>{
      cyl(0,h*.45,0,r,h*.9,0x876140,16);
      for(let i=0;i<40;i++){
        const a=i*pi/20;
        box(sin(a)*r,h*.44,cos(a)*r,r*.154,h*.85,.085,tint(0x96734e,range(.67,1.12)),0,a);
      }
      for(let j of [.06,.31,.61,.76])cyl(0,j*h,0,r+.093,.109,wood,16);
      cyl(0,h*.81,0,r+.45,.21,wood2,16);
      cyl(0,h*.94,0,r+.59,h*.32,0xa4804c,16,.12);
      cyl(0,h*.984,0,r+.61,h*.303,snow,16,.17);
      for(let i=0;i<125;i++){
        const a=i*pi/62.5,b=a+range(.02,.092),rad=range(r+.52,r+.7),hi=range(h*.70,h*.819);
        tri([sin(a)*rad,hi,cos(a)*rad],[sin(a)*(r+.41),h*.88,cos(a)*(r+.41)],[sin(b)*rad,hi+.11,cos(b)*rad],pick(wood2,0xe6bc75,0xa07c4c),false);
      }
      for(let i=0;i<8;i++){
        const a=i*pi/4;
        beam([sin(a)*(r+.66),h*.845,cos(a)*(r+.66)],[0,h*1.16,0],.046,wood2);
      }
      cyl(0,h*1.16,0,.38,.46,wood,8,.86);lump(0,h*1.23,0,.46,.19,.46,snow);
    });
  }
  barn(-10,25,2.02,3.78);barn(-13,31,2.68,3.72);barn(-15,22,2.41,4.59);
  barn(-18.51,29,2.2,3.82);barn(-12,16.98,2.33,3.6);
  function hay(x,z,h=1.27){
    ao(x,z,1.67);
    for(let i=0;i<9;i++){
      const a=i*tau/9,xx=x+.41*sin(a),zz=z+.41*cos(a),hh=h*range(.76,1.03);
      cyl(xx,hh*.5,zz,.29,hh,tint(0xba8844,range(.76,1.11)),7,.65,0,a);
      lump(xx,hh,zz,.23,.123,.19,snow,a);
    }
    for(let i=0;i<128;i++){
      const a=i*tau/128,r=range(.51,.71),hh=h*range(.7,1.22),p=[x+r*sin(a),0,z+r*cos(a)];
      tri(p,[x+r*.71*sin(a),hh,z+r*.72*cos(a)],[x+r*sin(a+.08),h*.4,z+r*cos(a+.08)],pick(wood2,0xd1a14e,0x94602e),false);
    }
    for(let dy of [.39,.57])cyl(x,dy*h,z,.694,.043,wood,14);
  }
  hay(-8.5,30);hay(-9,21);hay(-8.6,26);hay(-8.7,27.74,.87);hay(-10,20,.86);
  function fence(x,z,n,ang){
    local(x,0,z,ang,()=>{
      for(let i=0;i<=n;i++){
        const h=range(.84,1.34),a=range(-.15,.15),xx=i*1.56;
        box(xx,h/2,0,.122,h,.144,tint(wood2,range(.8,1.13)),0,0,a);
        box(xx-h*.5*sin(a),h,0,.152,.056,.167,snow,0,0,a);
        if(i===n)break;
        for(let j of [.32,.68]){
          const rz=rnd()<.18?range(-.43,.43):range(-.056,.056);
          box(xx+.78,j,.12,1.64,.116,.087,wood,0,0,rz);
          box(xx+.78,j+.072,.12,1.64,.045,.104,ice,0,0,rz);
        }
      }
    });
  }
  fence(-7.63,21,5,-pi/2);fence(-7.84,35,6,-pi/2);fence(7.85,30,4,pi/2);
  fence(8.32,21,3,pi*.558);fence(-9.95,11,3,pi);fence(9.74,11,3,0);
  // A cart is abandoned on the side of the highway.
  local(9.35,0,24.68,.44,()=>{
    for(let i=-3;i<=3;i++)box(i*.246,.74,0,.239,.079,2.62,wood2);
    box(0,.79,0,1.64,.044,2.61,ice);box(0,.63,.088,2.37,.15,.16,old);
    for(let s of [-1,1]){
      const x=.998*s;
      for(let j=0;j<12;j++){
        const a=j*pi/6,b=a+pi/6;
        const p=[x,.66+.641*cos(a),.641*sin(a)],q=[x,.66+.641*cos(b),.641*sin(b)];
        beam([x,.66,0],p,.033,wood2);beam(p,q,.081,wood);
      }
      cyl(x,.66,0,.131,.37,wood2,8,1,0,0,pi/2);
      box(.73*s,.34,-2.1,.112,.107,2.3,wood,.27);
      box(.8*s,1.06,0,.083,.49,2.63,wood);
      box(.8*s,1.33,0,.099,.094,2.67,ice);
    }
    for(let i=0;i<12;i++)lump(range(-.38,.38),range(.86,1.25),range(-.81,.81),.43,.29,.51,0x9c8461);
    lump(0,1.39,0,.76,.16,1.21,snow);
  });
  ao(9.32,24.56,3.34);
  for(let j=0;j<6;j++){
    const x=8.1+rnd()*1.14,z=31.84-.63*(j%3);
    orb(x,.29,z,.24,.3,.24,0x492a20);cyl(x,.544,z,.141,.091,red,9);lump(x,.592,z,.143,.034,.145,ice);
    ao(x,z,.53);
  }
  function lanternStone(x,z){
    ao(x,z,2.3);
    box(x,.2,z,1.12,.4,.98,slate);box(x,.43,z,.97,.13,.86,stone);
    cyl(x,.84,z,.273,.78,stone,6,.76);cyl(x,1.27,z,.56,.218,slate,6,.71);
    cyl(x,1.65,z,.357,.64,0xff9243,6,1,0,0,0,unlit);
    for(let i=0;i<6;i++)box(x+.36*sin(i*pi/3),1.64,z+.36*cos(i*pi/3),.083,.7,.083,slate);
    cyl(x,2.08,z,.67,.34,slate,6,.22);cyl(x,2.15,z,.68,.33,snow,6,.28);
    lump(x,2.4,z,.15,.26,.15,slate);lump(x,2.54,z,.159,.109,.159,snow);
    glow(x,1.63,z,2.41,.88);
  }
  for(let s of [-1,1]){
    lanternStone(s*5.13,-11.97);lanternStone(s*12.97,3.86);lanternStone(s*8.94,10.39);
  }
  function boulder(x,z,r,h=r*.94){
    let a=rnd()*pi;
    ao(x,z,r*1.38);
    lump(x,h*.17,z,r,h,r*.86,tint(slate,range(.65,1.13)),a,.16,.12);
    lump(x-.04*r,h*.78,z,r*.93,h*.47,r*.79,ice,a,.13,.12);
  }
  function drift(x,z,r){
    const a=rnd()*pi,y=range(.14,.34)*r;
    lump(x,-.08,z,r,y,r*.76,pick(ice,snow,0xc6d8e7),a,0,0,false);
  }
  function reeds(x,z,r){
    for(let i=0;i<26;i++){
      const ang=rnd()*tau,xx=x+range(-r*.32,r*.32),zz=z+range(-r*.32,r*.32);
      const dx=sin(ang),dz=cos(ang),h=r*range(.29,1.13),f=r*range(.11,.67);
      const c=tint(pick(0x907042,0xe4c593,0x88745b,0xc6a375),range(.66,1)),w=r*range(.01,.027);
      const a=[xx,dz*.002,zz],b=[xx+dz*w,0,zz-dx*w];
      const m=[xx+dx*f*.28,h*.67,zz+dz*f*.28],n=[m[0]+dz*w,m[1],m[2]-dx*w];
      quad(a,b,n,m,c,false);
      tri(m,n,[xx+dx*f,h,zz+dz*f],c,false);
    }
  }
  // Angular boughs with drooping needles and broken white snow on their upper faces.
  function pine(x,z,h,close=false){
    const bend=range(-.09,.09),lean=range(-.06,.064),layers=close?10:8;
    if(close)ao(x,z,h*.23);
    beam([x,0,z],[x+bend*h*.37,h*.44,z+lean*h*.37],h*.024,ash,0,close);
    beam([x+bend*h*.37,h*.44,z+lean*h*.37],[x+bend*h,h,z+lean*h],h*.014,wood,0,close);
    let a=rnd()*tau;
    for(let j=0;j<layers;j++){
      const k=j/layers,level=.21+.74*k;
      const xx=x+h*bend*level,zz=z+h*lean*level,y=level*h;
      for(let n=0;n<(close?6:5);n++){
        a+=2.4;
        const dirX=cos(a),dirZ=sin(a),len=h*(.218-.157*k)*range(.67,1.27),width=len*range(.22,.42);
        const slant=range(-.18,.22),drop=range(.19,.4);
        const color=tint(pick(0x142628,0x293838,0x173633,0x28332c),range(.74,1.19)),white=tint(ice,range(.76,1.10));
        const p=(l,r,t)=>[xx+len*dirX*l-width*dirZ*r,y+len*(t+slant*l),zz+len*dirZ*l+width*dirX*r];
        const b=p(0,0,.025),mid=p(.61,0,.027),end=p(1,0,-drop*.52);
        if(close&&n%3===0)beam(p(0,0,0),p(.57,0,-.025),len*.028,wood);
        for(const s of [-1,1]){
          let prev=b;
          const m=close?5:3;
          for(let i=0;i<m;i++){
            const frac=(i+1)/m;
            const side=s*(sin(frac*pi)*.78+.17),next=p(frac,side,-drop*range(.56,1.04));
            const tip=p(frac+.19,side*1.14,-drop*range(1.11,1.5));
            tri(prev,mid,next,color,close);tri(prev,next,tip,color,close);
            if(i===m-1)tri(next,end,mid,color,close);
            prev=next;
          }
          if(rnd()>.23){
            const v0=p(.06,0,.054),v1=p(.56,s*.74,-drop*.24),v2=p(.94,0,-drop*.31),v3=p(.54,0,.093);
            quad(v0,v1,v2,v3,white,false);
            if(close)tri(v1,p(.79,s*.62,-drop*.55),v2,white,false);
          }
        }
      }
    }
    cyl(x+h*bend,h*.935,z+h*lean,h*.057,h*.155,0x263431,7,0,0,0,0,litMat,false);
    cyl(x+h*bend,h*.97,z+h*lean,h*.04,h*.117,snow,7,0,0,0,0,litMat,false);
  }
  function bare(x,z,h){
    ao(x,z,1.83);
    function fork(pos,len,a,vAng,r,depth){
      const tip=[pos[0]+len*cos(a)*sin(vAng),pos[1]+len*cos(vAng),pos[2]+len*sin(a)*sin(vAng)];
      const q=new T.Quaternion().setFromUnitVectors(up,v(...tip).sub(v(...pos)).normalize());
      const m=v(...tip).add(v(...pos)).multiplyScalar(.5);
      cyl(m.x,m.y,m.z,r,len*1.04,ash,6,.71,q,0,0,litMat,depth>2);
      if(vAng>.39&&depth>1)beam([pos[0],pos[1]+r*.94,pos[2]],[tip[0],tip[1]+r*.66,tip[2]],r*.4,ice,0,false);
      if(!depth)return;
      fork(tip,len*range(.61,.92),a+range(-.69,.68),vAng+range(-.44,.36),r*.67,depth-1);
      fork(tip,len*range(.47,.89),a+range(1.16,4.9),range(.33,1.53),r*.5,depth-1);
      if(depth===4||depth===2)fork(tip,len*range(.47,.73),a+range(-2.32,-1.46),range(.61,1.31),r*.51,depth-1);
    }
    fork([x,0,z],h*.36,rnd()*tau,.22,h*.046,5);
  }
  for(const s of [-1,1]){
    for(let i=0;i<11;i++)pine(s*range(18,28),-19+i*5.7,range(8.2,18.6));
    for(let i=0;i<7;i++)pine(s*(5.1+i*3.1),range(-30,-22),range(8.4,17.5));
    for(let i=0;i<10;i++)pine(s*range(1,26),range(41,51),range(8.2,14.6));
    for(let i=0;i<13;i++){
      const x=s*range(23,34),z=-27+i*6.3,h=range(7.3,17.6);
      lump(x,-.7,z,range(4.2,8),h,6.4,pick(iron,slate,0x3f4855),rnd()*tau,.2,.1,false);
      lump(x,h*.53,z,5,h*.48,5,ice,rnd()*tau,.13,.15,false);
    }
  }
  for(const [x,z,h] of [[-13,-11.7,10.6],[13.3,-9.5,11.7],[-14.2,3,9.4],[14.2,6.9,9.7],[-14,10.9,8.4],
      [10.2,15.7,10.6],[14,22,12.1],[-10.9,37.1,13.2],[10.2,40.5,11.3],[15.8,27,8.8]]){
    pine(x,z,h,true);boulder(x+.52,z+.45,1.21,.75);
  }
  for(const p of [[-9.4,-11.5,8.3],[13.49,-2.9,9.2],[-11.66,8.4,7.3],[9.77,28.53,9.8],[-8.9,16.51,9.36],[-8.75,34.86,8.4]])bare(...p);
  for(let s of [-1,1]){
    for(let i=0;i<43;i++){
      let z=range(-13.8,11.8),x=s*range(13.48,15.96);
      drift(x,z,range(.54,2.16));
      if(i%3===0)boulder(x,z,range(.35,1.62));
    }
    for(let i=0;i<38;i++){
      let z=range(14,43),x=s*range(7.65,10.6);
      if(s===1&&z>30&&z<39)continue;
      drift(x,z,range(.41,1.52));
      if(i%7===0)boulder(x,z,range(.35,1.35),range(.24,.66));
    }
    for(let i=0;i<78;i++){
      const z=range(-13,41),x=s*(z>12?range(6.03,8.64):range(11.51,14.14));
      reeds(x,z,range(.26,1.06));
    }
    for(let i=0;i<28;i++){
      const z=range(-13.8,-12.38),x=s*range(4.27,14.79);
      drift(x,z,range(.57,1.52));reeds(x,z+1.1,range(.29,.77));
    }
    for(let i=0;i<14;i++){
      let x=s*range(6.25,13.45),z=range(10.77,12.41);
      drift(x,z,range(.6,1.24));reeds(x,z-.74,.59);
    }
  }
  for(let i=0;i<410;i++){
    let z=range(-11,41),x=pick(-1,1)*(z>11?range(2.84,7.22):range(7.89,12.7)),size=range(.035,.154);
    lump(x,-.006,z,size,size*.58,size*.83,pick(slate,stone,ice),range(0,pi),0,0,false);
    ao(x,z,size*1.86);
  }
  // Hut flattened by the weight of wet snow. A broken ridge pole rests on a remaining post.
  local(-8.3,0,36.66,.18,()=>{
    for(let x of [-2.31,2.31])for(let z of [-1.48,1.48]){
      const h=x<0?2.63:z<0?1.51:.61;
      cyl(x,.5*h,z,.128,h,wood,9,1,0,0,x<0?.06:-.28);
      lump(x,h,z,.17,.11,.17,snow);
    }
    for(let i=0;i<22;i++){
      let a=range(-.28,.3);
      box(-2.39,1.1,-1.73+i*.167,.105,2.22,.178,tint(wood2,range(.57,1)),0,0,.095);
      let p=-1.85+.17*i;
      box(-.28,1.69+p*.23,p,5.44,.16,.19,i%3?0x846346:wood2,0,a*.25,-.38+a*.22);
      lump(-.28,1.84+p*.23,p,2.93,.22,.24,snow,0,.01,-.38+a*.19);
      if(i%4===0)beam([-2.6,2.51+p*.24,p],[2.19,.55+p*.24,p],.145,ash);
    }
    beam([-2.42,2.82,1.64],[2.66,.87,-.09],.23,wood);
    for(let i=0;i<30;i++)lump(range(-1.9,2.1),.18,range(-1.88,1.92),range(.2,.69),range(.14,.6),.46,snow);
    for(let i=0;i<8;i++)box(1.97,.22+i*.086,range(-1.4,1.44),2.08,.109,.156,i%2?wood:wood2,0,range(-.7,.7),range(-.34,-.07));
    cyl(2.83,.23,.47,.4,.39,iron,9,1.22);cyl(2.83,.45,.47,.384,.11,snow,9);
    cyl(2.83,.52,.47,.132,.051,ash,6);
  });
  ao(-7.86,36.3,4.42);ao(-5.46,36.6,1);
  finishGround();
  for(const {geo,mat,parts,shadow} of batches.values()){
    const mesh=new T.InstancedMesh(geo,mat,parts.length);
    parts.forEach(([m,col],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,col)});
    mesh.castShadow=shadow&&mat===litMat;mesh.receiveShadow=mat===litMat;
    scene.add(mesh);
  }
  batches.clear();
  for(let i=0;i<streams.length;i++){
    const {xyz,rgb}=streams[i],geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}));
    mesh.castShadow=!i;mesh.receiveShadow=true;scene.add(mesh);xyz.length=rgb.length=0;
  }
  const glows=new T.BufferGeometry();
  glows.setAttribute('position',new T.Float32BufferAttribute(lum.flatMap(o=>o.pos.toArray()),3));
  glows.setAttribute('radius',new T.Float32BufferAttribute(lum.map(o=>o.r),1));
  glows.setAttribute('strength',new T.Float32BufferAttribute(lum.map(o=>o.strength),1));
  const haloMat=new T.ShaderMaterial({
    uniforms:{halo:{value:texture(bloom)},clock:{value:0},screenY:{value:900}},
    blending:T.AdditiveBlending,depthWrite:false,transparent:true,
    vertexShader:`
      attribute float radius, strength;
      uniform float screenY,clock;
      varying float alpha;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        p.z+=.42;
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(screenY*projectionMatrix[1][1]*radius*.5/max(.5,-p.z),1.,512.);
        alpha=strength*(.965+.035*sin(clock*7.9+position.x*11.))*(1.-smoothstep(15.,46.,-p.z));
      }`,
    fragmentShader:`
      uniform sampler2D halo;
      varying float alpha;
      void main(){ vec4 col=texture2D(halo,gl_PointCoord);gl_FragColor=vec4(col.rgb,alpha*col.a);
        #include <colorspace_fragment>
      }`
  });
  const halos=new T.Points(glows,haloMat);
  const size=new T.Vector2();
  halos.onBeforeRender=renderer=>{haloMat.uniforms.screenY.value=renderer.getDrawingBufferSize(size).y};
  scene.add(halos);
  return {lights,colliders,update(t,fire,dt){
    haloMat.uniforms.clock.value=t;
    for(let i=0;i<lights.length;i++){
      const l=lights[i];
      if(l.nominalPower===undefined)l.nominalPower=l.intensity;
      l.intensity=l.nominalPower*(1+.014*sin(t*14.5+i)+.028*cos(t*5.39+i*5));
    }
    for(const {geo,phase,original} of curtains){
      const attr=geo.attributes.position,a=attr.array;
      for(let i=0;i<a.length;i+=3){
        const k=Math.max(0,original[1]-original[i+1]),wave=t*3.25-k*3.76+phase+original[i]*2.44;
        a[i]=original[i]+k*(.091+.083*sin(t*1.86+phase)+.03*cos(wave));
        a[i+1]=original[i+1]+k*(.026+.022*cos(wave));
        a[i+2]=k*(.077*sin(wave)+.046*cos(3.5*wave+.3*t));
      }attr.needsUpdate=true;
    }
  }};
};
})();
