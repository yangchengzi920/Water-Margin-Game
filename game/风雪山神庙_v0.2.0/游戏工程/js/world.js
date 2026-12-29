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
  const snowpack={xyz:[],rgb:[],idx:[]};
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
  // A tileable four-channel detail field: weather stains, fine fibres, granular snow and fissures.
  // Sampling in world space keeps the grain consistent on differently sized timber and stone.
  function surfaceField(){
    const saved=seed,n=512,a=new Uint8Array(n*n*4);
    const fields=[];
    for(let l=0;l<=9;l++){
      const count=1<<l,grid=new Float32Array(count*count);
      for(let i=0;i<grid.length;i++)grid[i]=rnd()-.5;
      fields.push(grid);
    }
    function sample(x,y,level){
      const n=1<<level,mask=n-1,grid=fields[level];
      x*=n;y*=n;
      const ix=Math.floor(x),iy=Math.floor(y),x0=ix&mask,x1=(ix+1)&mask,
          y0=(iy&mask)*n,y1=((iy+1)&mask)*n;
      let u=x-ix,t=y-iy;u*=u*(3-2*u);t*=t*(3-2*t);
      return (grid[y0+x0]*(1-u)+grid[y0+x1]*u)*(1-t)+(grid[y1+x0]*(1-u)+grid[y1+x1]*u)*t;
    }
    function byte(x){return Math.max(0,Math.min(255,Math.floor(128+255*x)))}
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const i=(y*n+x)*4,u=x/n,w=y/n;
      let f=0;
      for(let l=2;l<=9;l++)f+=sample(u,w,l)*(11-l)*.033;
      const b=u+.004*sample(u,w,4)+.012*sample(u,w,2)+.0016*sample(u,w,6),c=Math.sin(452.389*b+8*sample(u,w,2));
      a[i]=byte(f);
      a[i+1]=byte(.16*c+.28*sample(8*b,w,4)+.33*sample(8*b,w,5)+.06*sample(u,w,9)-.28*Math.pow(Math.abs(c),14));
      a[i+2]=byte(.56*sample(u,w,9)+.39*sample(u,w,8)+.26*sample(u,w,7));
      a[i+3]=byte(.5-2.5*Math.abs(f+.078*sample(u,w,8)));
    }
    const tx=new T.DataTexture(a,n,n,T.RGBAFormat);
    tx.generateMipmaps=true;tx.anisotropy=4;tx.wrapS=tx.wrapT=T.RepeatWrapping;
    tx.magFilter=T.LinearFilter;tx.minFilter=T.LinearMipmapLinearFilter;tx.needsUpdate=true;
    seed=saved;return tx;
  }
  const field=surfaceField();
  function weather(mat,isGround=false){
    mat.customProgramCacheKey=()=>isGround?'cangzhou-floor-2':'cangzhou-weather-2';
    mat.onBeforeCompile=program=>{
      program.uniforms.uSurface={value:field};
      program.vertexShader='varying vec3 weatherPos;\n'+program.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vec4 detailVertex=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          detailVertex=instanceMatrix*detailVertex;
        #endif
        weatherPos=(modelMatrix*detailVertex).xyz;
      `);
      const frost=`
        vec2 xz=weatherPos.xz;
        vec4 grain=texture2D(uSurface,xz*.7028);
        vec4 flow=texture2D(uSurface,vec2(xz.x+xz.y*1.26,xz.y-xz.x*.72)*vec2(.04,.17));
        vec4 broad=texture2D(uSurface,xz*.0974);
        float dry=smoothstep(.19,.59,diffuseColor.b+.288*(broad.r-.51));
        float micro=(grain.b-.5)*.47+(flow.b-.5)*.28+(grain.r-.5)*.19;
        float glaze=smoothstep(.78,.95,grain.b);
        float streak=smoothstep(.55,.91,flow.r)*smoothstep(.39,.79,broad.r);
        diffuseColor.rgb*=1.+micro+(broad.r-.5)*.22+glaze*.31;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.771,.832,.94),streak*.36);
        diffuseColor.rgb+=vec3(.039,.045,.064)*(dry-.51);
        roughnessFactor=clamp(.64+.29*dry+micro*.34,.37,1.);
      `;
      const weathering=`
        vec3 wp=weatherPos;
        vec3 wn=abs(inverseTransformDirection(normal,viewMatrix));
        vec3 wt=wn*wn;wt/=max(.001,wt.x+wt.y+wt.z);
        vec4 n1=texture2D(uSurface,vec2(wp.z,wp.y)*vec2(.422,.163))*wt.x
               +texture2D(uSurface,wp.xz*.313)*wt.y
               +texture2D(uSurface,wp.xy*vec2(.422,.163))*wt.z;
        vec4 n2=texture2D(uSurface,vec2(wp.x+wp.z*.848, wp.y+wp.z*.17)*.674);
        float timber=smoothstep(.008,.051,diffuseColor.r-diffuseColor.b)*(1.-smoothstep(.192,.28,diffuseColor.g));
        float isSnow=smoothstep(.36,.63,diffuseColor.b);
        float detail=(n1.r-.54)*.72+(n2.b-.5)*.38+(n2.r-.5)*.32;
        detail+=timber*((n1.g-.47)*.94-.096);
        float occl=mix(.51,1.,smoothstep(.015,.597,wp.y+n1.r*.183));
        float stain=(1.-smoothstep(.52,1.39,wp.y+n1.r*.32+n2.b*.049))*smoothstep(.45,.83,n1.r);
        float paint=smoothstep(.568,.8,n1.r)*smoothstep(.548,.87,n2.r);
        diffuseColor.rgb*=max(.24,1.+detail*(1.-.72*isSnow))*mix(occl,1.,isSnow);
        diffuseColor.rgb*=1.-stain*.45;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.287,.168,.071),paint*timber*.52);
        diffuseColor.rgb*=1.-.16*(1.-timber)*(1.-isSnow)*smoothstep(.876,.994,n1.a)*smoothstep(.39,.66,n2.r);
        float dustline=1.-smoothstep(.012,.097,wp.y+(n1.r-.5)*.19);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.39,.49,.57),dustline*(1.-isSnow)*.52);
      `;
      program.fragmentShader='varying vec3 weatherPos;uniform sampler2D uSurface;\n'+program.fragmentShader.replace(
        '#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+(isGround?frost:weathering));
    };
    return mat;
  }
  weather(litMat);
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
    let dark=rnd()<(road?.58:.28);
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
    const mat=weather(new T.MeshStandardMaterial({map,roughness:.92,metalness:0,bumpMap:map,bumpScale:.064}),true);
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
    radial(g,pos.x,pos.z,r*1.6,'rgba(255,176,85,.59)','rgba(255,156,73,.296)');g.restore();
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
    if(cloth){
      const backing=geo.clone(),uv=backing.attributes.uv;
      for(let j=0;j<uv.count;j++)uv.setX(j,1-uv.getX(j));
      mesh.material.side=T.FrontSide;
      const reverse=mesh.material.clone();reverse.side=T.BackSide;
      const backMesh=new T.Mesh(backing,reverse);backMesh.position.copy(mesh.position);backMesh.quaternion.copy(mesh.quaternion);scene.add(backMesh);
      backing.setAttribute('position',geo.attributes.position);
      curtains.push({geo,phase:rnd()*tau,original:geo.attributes.position.array.slice()})
    }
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
  // Packed straw, weather-bleached at the tips. The same reeds form the
  // overhang of the granaries and the gaps torn open in the fallen grass hall.
  const strawSheet=canvas(1024,512),reedCards={xyz:[],st:[],idx:[],rgb:[]};
  function drawStraw(){
    const c=strawSheet;c.lineCap='round';
    for(let i=0;i<4000;i++){
      let x=rnd()*1024,yy=348+26*sin(x*.043)+28*sin(x*.018)+26*sin(x*.124)+range(-65,48);
      let dx=range(-26,26)+15*sin(x*.039),tip=range(.92,1.107);
      c.beginPath();c.moveTo(x,0);c.quadraticCurveTo(x+.5*dx,yy*.58,x+dx,yy*tip);
      c.strokeStyle=pick('#be965c','#64472b','#886335','#a7824d','#a67b47','#734f2c','#cca069','#e2bb78','#513904');
      c.lineWidth=range(1.28,4.23);c.stroke();
      if(rnd()<.29){
        c.beginPath();c.moveTo(x+dx*.5,yy*.5);c.lineTo(x+dx,yy*tip);c.lineWidth=1.21;c.strokeStyle='#eacd8699';c.stroke();
      }
    }
    c.globalCompositeOperation='source-atop';
    const a=c.createLinearGradient(0,0,0,512);
    a.addColorStop(0,'rgba(20,13,8,.61)');a.addColorStop(.37,'rgba(25,20,9,.23)');a.addColorStop(1,'rgba(255,204,115,.11)');
    c.fillStyle=a;c.fillRect(0,0,1024,512);
    for(let i=0;i<1200;i++){
      const x=range(1,1023),y=range(0,355);
      c.fillStyle=pick('#ffffff7f','#a5b2bb5c','#d0e1f27a');
      c.fillRect(x,y,range(1,3),range(1,9));
    }
  }
  function thatch(a,b,c,d,u0,u1,val=1){
    const k=reedCards.xyz.length/3;
    for(let p of [a,b,c,d]){
      const q=v(...p).applyMatrix4(frame);
      reedCards.xyz.push(q.x,q.y,q.z);reedCards.rgb.push(val,val,val);
    }
    reedCards.st.push(u0,1,u1,1,u1,0,u0,0);
    reedCards.idx.push(k,k+1,k+2,k,k+2,k+3);
  }
  function finishStraw(){
    const geo=new T.BufferGeometry(),map=texture(strawSheet);map.wrapS=T.RepeatWrapping;
    geo.setAttribute('position',new T.Float32BufferAttribute(reedCards.xyz,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(reedCards.st,2));
    geo.setAttribute('color',new T.Float32BufferAttribute(reedCards.rgb,3));
    geo.setIndex(reedCards.idx);geo.computeVertexNormals();
    const mat=new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:.39,alphaToCoverage:true});
    const obj=new T.Mesh(geo,mat);obj.receiveShadow=true;scene.add(obj);
    for(let k in reedCards)reedCards[k].length=0;
  }
  function barn(x,z,r,h){
    ao(x,z,r*1.9);
    const saved=seed;
    local(x,0,z,0,()=>{
      cyl(0,h*.45,0,r,h*.9,0x806043,28);
      for(let i=0;i<52;i++){
        const a=i*pi/26;
        box(sin(a)*r,h*.44,cos(a)*r,r*.118,h*.85,.085,tint(0x96734e,range(.64,1.12)),0,a);
      }
      const radial=(a,rr,y)=>[sin(a)*rr,y,cos(a)*rr];
      for(let j of [.055,.29,.646,.763]){
        cyl(0,j*h,0,r+.109,.071,wood,40);
        cyl(0,j*h+.049,0,r+.11,.027,0x80633e,40);
        for(let i=0;i<19;i++){
          const a=i*tau/19;
          box(sin(a)*(r+.114),j*h,cos(a)*(r+.114),.029,.143,.026,0x5d452c,0,a,.12);
        }
      }
      for(let i=0;i<12;i++){
        const a=i*tau/12;
        beam(radial(a,r+.073,.06),radial(a,r+.089,h*.782),.052,wood);
        beam(radial(a,r+.084,h*.65),radial(a,r+.477,h*.77),.046,wood);
        if(i%2===0)beam(radial(a,r+.121,h*.644),radial(a+.151,r+.086,h*.743),.016,0xa18047);
      }
      cyl(0,h*.812,0,r+.482,.18,wood2,32);
      cyl(0,h*.912,0,r+.59,h*.291,0x937145,32,.12);
      let points=[];
      for(let i=0;i<74;i++){
        const a=i*tau/74,b=(i+1)*tau/74;
        const aTop=radial(a,r+.31,h*.816),bTop=radial(b,r+.31,h*.816);
        const off=.032*sin(a*8)+.025*sin(a*13),rr=r+.682+off;
        const edgeY=h*.809+off;
        points.push([radial(a,rr,edgeY),radial(a,rr*.55,h*.986+off*.52),radial(a,rr*.192,h*1.118)]);
        const u=i/7+.155;
        thatch(aTop,bTop,radial(b,r+.776,h*.744),radial(a,r+.776,h*.744),u,u+.16,1.22);
        thatch(radial(a,r+.573,h*.777),radial(b,r+.573,h*.777),
          radial(b,r+.754,h*.681+off),radial(a,r+.754,h*.681+off),u+.13,u+.28,.84);
      }
      for(let i=0;i<points.length;i++)for(let j=0;j<2;j++){
        const p=points[i],q=points[(i+1)%points.length];
        quad(p[j],p[j+1],q[j+1],q[j],tint(snow,range(.928,1.014)));
        if(!j){
          const r1=p[0].slice(),r2=q[0].slice();
          r1[1]-=range(.046,.11);r2[1]-=.08;
          quad(p[0],r1,r2,q[0],ice);
        }
      }
      for(let i=0;i<12;i++){
        const a=i*pi/6;
        beam(radial(a,r+.668,h*.837),radial(a,.19,h*1.16),.04,wood2);
        if(i%3===0)beam(radial(a,r+.68,h*.778),radial(a,r+.123,h*.644),.027,0x9c7952);
      }
      cyl(0,h*1.106,0,.714,.14,ice,12,.57);
      cyl(0,h*1.16,0,.38,.46,wood,12,.86);
      cyl(0,h*1.19,0,.393,.071,bronzeTone,12);
      cap(0,h*1.216,0,.449,.188,.451,.14,snow,true);
      // A timber hatch, iron straps and latch face the road.
      if(x>-14)local(0,0,0,x<-11?1.4:1.18,()=>{
        const dz=r+.156;
        box(0,1.143,dz,1.284,2.142,.134,old);
        for(let i=-3;i<=3;i++)box(i*.149,1.08,dz+.077,.14,1.934,.091,tint(wood2,range(.7,1.14)));
        for(let s of [-1,1]){
          box(.585*s,1.126,dz+.14,.089,2.088,.107,wood);
          box(0,1.103+s*.571,dz+.129,1.097,.098,.053,iron);
        }
        box(0,2.219,dz+.09,1.426,.122,.24,wood);
        box(.352,1.159,dz+.159,.142,.22,.04,iron);
        orb(.347,1.161,dz+.204,.047,.058,.044,0x8b672f);
        sign(.094,1.372,dz+.128,.207,.637,'官倉','#8a331e','#ddbb84');
      });
    });seed=saved;
  }
  const bronzeTone=0x86643b;drawStraw();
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
  // Continuous windswept banks and rock caps with smooth normals and a thin feathered lip.
  function cap(x,y,z,w,h,d,angle,base=snow,rock=false){
    const start=snowpack.xyz.length/3,n=rock?16:12,phase=range(0,tau);
    const add=(px,py,pz,color)=>{
      const a=v(x+px*cos(angle)-pz*sin(angle),y+py,z+px*sin(angle)+pz*cos(angle)).applyMatrix4(frame);
      snowpack.xyz.push(a.x,a.y,a.z);snowpack.rgb.push(color.r,color.g,color.b);
    };
    add(.11*w,h,0,tint(base,1.04));
    const rings=rock?[[.44,.94],[.79,.79],[.95,.41],[.99,-.12],[.956,-.31]]:[[.26,.918],[.53,.592],[.83,.147],[1,-.089]];
    for(let j=0;j<rings.length;j++){
      const [scale,level]=rings[j];
      for(let i=0;i<n;i++){
        const a=i*tau/n,s=sin(a),c=cos(a),slope=sin(2*a+phase)*.106+sin(5*a-phase)*.053;
        const fall=(.67*c-.27*s)*(.23+j*.045);
        const rr=scale*(1+slope*.68+range(-.056,.056));
        const yy=level+(rock?fall:.04*c)+slope*level*.63+range(-.039,.037);
        const color=tint(base,(rock?[1,.96,.89,.66,.51]:[1,.979,.909,.876])[j]*range(.963,1.042));
        add(w*(c*rr+.14*(1-scale)),h*yy,d*s*rr,color);
        const k=start+1+j*n+i,b=start+1+j*n+(i+1)%n;
        if(!j)snowpack.idx.push(start,b,k);
        else snowpack.idx.push(k-n,b,k,k-n,b-n,b);
      }
    }
  }
  function finishBanks(){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(snowpack.xyz,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(snowpack.rgb,3));
    geometry.setIndex(snowpack.idx);geometry.computeVertexNormals();
    const mesh=new T.Mesh(geometry,weather(new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})));
    mesh.receiveShadow=true;scene.add(mesh);
    snowpack.xyz.length=snowpack.rgb.length=snowpack.idx.length=0;
  }
  function boulder(x,z,r,h=r*.94){
    const angle=rnd()*pi,n=11,color=pick(0x4b4b51,0x393f47,0x55555b),rough=range(.05,.19);
    ao(x,z,r*1.57);
    const rings=[[-.39,.87],[.08,1.04],[.32,.983],[.425,.905],[.47,.942],[.72,.791],[.91,.58]];
    let last=null;
    for(let m=0;m<rings.length;m++){
      const [y,w]=rings[m],row=[];
      for(let i=0;i<n;i++){
        const a=i*tau/n,dist=w*(1+rough*sin(3*a+angle)+rough*.38*cos(5*a-angle)+range(-.059,.067));
        const dx=r*(cos(a)*dist+y*.111),dz=r*sin(a)*dist*.75;
        row.push([x+dx*cos(angle)-dz*sin(angle),
          h*(y+sin(a)*.09+cos(a*2+angle)*.061+range(-.028,.027)),z+dx*sin(angle)+dz*cos(angle)]);
      }
      if(last)for(let i=0;i<n;i++){
        let j=(i+1)%n;
        const col=tint(color,([0,.67,.925,1.11,.48,.929,1.19])[m]*range(.79,1.18));
        quad(last[i],row[i],row[j],last[j],col);
      }
      last=row;
    }
    cap(x,.684*h,z,r*1.012,.383*h,.755*r,angle,ice,true);
    for(let i=0;i<4;i++){
      const a=angle+.51*i;
      cap(x+.894*r*cos(a),0,z+.742*r*sin(a),r*range(.31,.68),h*.159,r*.61,a,ice);
    }
  }
  function drift(x,z,r){
    cap(x,0,z,r,range(.132,.373)*r,r*range(.52,.96),rnd()*pi,pick(ice,0xd5e3ef,0xcbd9e9));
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
  // Pine sprays are painted once per profile. Crossed, bent planes attach to the
  // actual branches rather than turning to face the viewer.
  const atlas=canvas(768,768),foliage={xyz:[],uv:[],rgb:[],idx:[],bend:[]};
  function paintBough(kind){
    const c=atlas;c.save();c.translate((kind%2)*384,Math.floor(kind/2)*384);c.scale(1.5,1.5);
    c.beginPath();c.rect(4,4,248,248);c.clip();c.lineCap='round';
    const line=(x,y,xx,yy,w,col)=>{
      c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke();
    };
    const branch=(x,y,x2,y2,w,col)=>{
      c.fillStyle=col;c.beginPath();c.moveTo(x,y-w);c.lineTo(x2,y2);c.lineTo(x,y+w);c.fill();
    };
    const green=['#1f322e','#223c36','#364b41','#2e443d','#526250','#3b5345'];
    const frost=['#8295a6','#abbccc','#c2d0db','#d1dfe9','#e6eef6'];
    if(kind===3){
      // Fine twigs for the leafless trees, kept sparse against the moon.
      function fork(x,y,angle,len,width,depth){
        let x2=x+cos(angle)*len,y2=y+sin(angle)*len;
        line(x,y,x2,y2,width,'#282022');
        if(depth>1&&rnd()<.65)line(x,y-width*.58,x2,y2-width*.52,width*.415,'#a5afbd');
        if(!depth)return;
        fork(x2,y2,angle+range(-.285,.33),len*range(.57,.85),width*.73,depth-1);
        fork(x2,y2,angle+pick(-1,1)*range(.37,.91),len*range(.53,.96),width*.55,depth-1);
        if(rnd()<.45)fork(x2,y2,angle+range(-1.2,.91),len*.51,width*.45,depth-1);
      }
      fork(5,72,.38,63,3.25,5);fork(22,79,.82,56,2.85,5);fork(34,85,-.09,54,2.36,5);
      c.restore();return;
    }
    const arclen=x=>70+x*.32+7*sin(x*.028)+kind*3.7;
    branch(6,73,223,153,6.9,'#493830');
    for(let j=0;j<2;j++)for(let i=0;i<31;i++){
      const f=i/31,x0=14+f*201,y0=arclen(x0),n=range(.78,1.19);
      const l=range(23,61)*(1-f*.59)*n;
      const endX=x0+range(.45,1.08)*l,endY=y0+(j===1?range(-.8,.35):range(.67,1.72))*l;
      const frostAmount=[.09,.38,.72][kind];
      branch(x0,y0,endX,endY,1.74,pick('#251e1a','#3a3229','#2e322b'));
      const snowed=rnd()<frostAmount+.15*j;
      for(let k=0;k<10;k++){
        const q=k*.096;
        let x=x0+(endX-x0)*q,y=y0+(endY-y0)*q+3.1*sin(q*pi);
        const dx=range(-2.9,14.4),dy=range(-12,25)*(1-q*.32);
        line(x,y,x+dx,y+dy,1.4,'#25372d');
        for(let m=0;m<16;m++){
          const u=rnd(),a=range(-1.71,2.39),xx=x+dx*u,yy=y+dy*u,rad=range(3.4,10.3);
          line(xx,yy,xx+rad*cos(a),yy+rad*sin(a),range(.67,1.9),green[(rnd()*green.length)|0]);
        }
      }
      if(snowed){
        for(let l=0;l<3;l++)for(let k=0;k<10;k++){
          const q=k*.095;
          let x=x0+(endX-x0)*q,y=y0+(endY-y0)*q+5*sin(q*pi)-l*3.3+range(-2.6,.8);
          const rad=range(3.1,9.5)*(1.09-q*.52);
          c.beginPath();c.ellipse(x,y,rad,rad*range(.46,.94),.1,0,tau);
          c.fillStyle=frost[l+(rnd()>.5?1:0)];c.fill();
          if(l===2&&rnd()<.52)line(x,y-4,x+rad,y-3,1.6,'#eff4fc');
        }
      }
    }
    for(let i=0;i<68;i++){
      let x=range(6,183),y=arclen(x)-7;
      if(rnd()<.18+kind*.31)line(x,y,x+range(6,37),y+range(1,7),range(1.4,6.8),pick('#b9c7d3','#cfdee8','#e5edf3'));
    }
    c.restore();
  }
  for(let i=0;i<4;i++)paintBough(i);
  function spray(x,y,z,angle,len,dy,tilt,profile,tintValue,depth=1){
    const dx=cos(angle),dz=sin(angle),s=sin(tilt),c=cos(tilt),k=foliage.xyz.length/3;
    for(let i=0;i<3;i++){
      const u=i*.5,progress=u-.023;
      for(const v of [0,1]){
        const h=(.278+u*.339-v)*len*depth,px=progress*len;
        foliage.xyz.push(x+px*dx-h*dz*s,y+progress*dy+h*c+len*.08*sin(progress*pi),z+px*dz+h*dx*s);
        foliage.uv.push((u+profile%2)*.5,1-(v+Math.floor(profile/2))*.5);
        const value=tintValue*(.72+.28*u);
        foliage.rgb.push(value,value,value);foliage.bend.push(progress*len);
      }
      if(i<2){let j=k+i*2;foliage.idx.push(j,j+1,j+3,j,j+3,j+2)}
    }
  }
  const breeze={value:0};
  function finishTrees(){
    const geo=new T.BufferGeometry(),map=texture(atlas);
    geo.setAttribute('position',new T.Float32BufferAttribute(foliage.xyz,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(foliage.uv,2));
    geo.setAttribute('color',new T.Float32BufferAttribute(foliage.rgb,3));
    geo.setAttribute('wind',new T.Float32BufferAttribute(foliage.bend,1));
    geo.setIndex(foliage.idx);geo.computeVertexNormals();
    const mat=new T.MeshLambertMaterial({side:T.DoubleSide,map,vertexColors:true,alphaTest:.43,alphaToCoverage:true});
    mat.onBeforeCompile=program=>{
      program.uniforms.winterTime=breeze;
      program.vertexShader='uniform float winterTime;attribute float wind;\n'+program.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float sway=sin(position.x*.29+position.z*.33+2.58*winterTime)*.74+sin(position.y*.83+4.161*winterTime)*.26;
        transformed.x+=wind*wind*.016*sway;
        transformed.y+=wind*.014*sway;
      `);
    };
    const mesh=new T.Mesh(geo,mat);mesh.receiveShadow=true;scene.add(mesh);
    for(const k in foliage)foliage[k].length=0;
  }
  function trunk(p,q,w,w2,color,shadow=true,sides=6){
    const a=v(...p),dir=v(...q).sub(a).normalize(),axis=v(0,0,1).cross(dir).normalize(),axis2=dir.clone().cross(axis);
    function edge(point,r,i){
      const angle=i*tau/sides;
      return v(...point).addScaledVector(axis,r*cos(angle)).addScaledVector(axis2,r*sin(angle)).toArray();
    }
    for(let i=0;i<sides;i++)quad(edge(p,w,i),edge(q,w2,i),edge(q,w2,i+1),edge(p,w,i+1),tint(color,range(.79,1.19)),shadow);
  }
  function pine(x,z,h,close=false){
    const bend=range(-.12,.099),lean=range(-.09,.092),wind=range(-.7,.8),layers=close?12:9;
    const lower=range(.16,.32);
    if(close)ao(x,z,h*.26);
    function at(k){
      return [x+h*(bend*k+.035*sin(k*4.2)*wind),h*k,z+h*(lean*k+.017*sin(k*6.21))];
    }
    for(let i=0;i<6;i++){
      const w=h*(close?.021:.017);
      trunk(at(i/6),at((i+1)/6),w*(1-i/6),Math.max(.006,w*(1-(i+1)/6)),ash,close);
    }
    let a=rnd()*tau;
    for(let j=0;j<layers;j++){
      const k=j/layers,y=lower+(.93-lower)*k;
      const n=close?6:4;
      for(let b=0;b<n;b++){
        a+=2.4+range(-.22,.18);
        const [xx,yy,zz]=at(y+range(-.051,.032)),len=h*(.227-.155*k)*range(.64,1.34)*(1+wind*.25*cos(a));
        const dy=len*(range(-.72,-.088)+k*k*.64);
        if(close&&b%2===0)trunk([xx,yy,zz],[xx+len*.56*cos(a),yy+dy*.51,zz+len*.56*sin(a)],len*.027,.017,ash,true,5);
        const profile=pick(0,1,1,1,2,2),tone=range(.81,1.37)*(.74+y*.33);
        spray(xx,yy,zz,a,len,dy,.46,profile,tone,range(.96,1.33));
        spray(xx,yy,zz,a,len,dy,-.49,pick(0,1,profile),tone,range(.94,1.21));
        if(close&&j<9)spray(xx,yy,zz,a,len,dy,1.5,pick(1,2),tone,.9);
      }
    }
    for(let i=0;i<7;i++){
      const p=at(.912+i*.01),angle=i*2.4;
      spray(...p,angle,h*.065,h*range(.02,.09),.3,pick(1,2),1.28);
    }
  }
  function bare(x,z,h){
    ao(x,z,2.51);
    function fork(pos,len,a,angle,r,depth){
      const theta=angle+range(-.43,.29),u=a+range(-.31,.42),s1=len*.54,s2=len*.46;
      const mid=[pos[0]+s1*cos(a)*sin(angle),pos[1]+s1*cos(angle),pos[2]+s1*sin(a)*sin(angle)];
      const tip=[mid[0]+s2*cos(u)*sin(theta),mid[1]+s2*cos(theta),mid[2]+s2*sin(u)*sin(theta)];
      const count=depth>2?8:4;
      trunk(pos,mid,r*1.02,r*.83,0x332629,depth>2,count);trunk(mid,tip,r*.83,r*.664,0x332629,depth>2,count);
      if(angle>.49&&depth>1){
        const a=mid.slice(),b=tip.slice();a[1]+=r*.69;b[1]+=r*.57;
        trunk(a,b,r*.393,r*.118,ice,false,5);
      }
      if(!depth){
        spray(...mid,a,len*1.53,len*range(.21,1.31),.26,3,1.02);
        return;
      }
      fork(tip,len*range(.58,.94),u+range(-.49,.74),theta+range(-.34,.39),r*.679,depth-1);
      fork(tip,len*range(.51,.86),u+range(1.16,4.9),range(.59,1.62),r*.48,depth-1);
      if(depth===4||depth===2)fork(mid,len*range(.42,.87),a+range(-2.22,-.96),range(.61,1.5),r*.47,depth-1);
    }
    fork([x,0,z],h*.317,rnd()*tau,.217,h*.034,5);
    for(let i=0;i<7;i++){
      const a=i*.897;
      trunk([x,.38,z],[x+cos(a)*.62,-.04,z+sin(a)*.62],h*.019,.09,ash);
    }
  }
  for(const s of [-1,1]){
    for(let i=0;i<11;i++)pine(s*range(18,28),-19+i*5.7,range(8.2,18.6));
    for(let i=0;i<7;i++)pine(s*(5.1+i*3.1),range(-30,-22),range(8.4,17.5));
    for(let i=0;i<10;i++)pine(s*range(1,26),range(41,51),range(8.2,14.6));
    for(let i=0;i<13;i++){
      const x=s*range(32,43),z=-27+i*6.3,h=range(6.3,13.6);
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
  // Loose chips accumulate by the verges rather than lining the wheel ruts.
  for(let i=0;i<142;i++){
    const z=range(-11,41),edge=z>11?6.6:11.49,x=pick(-1,1)*(edge-rnd()**2*3.16);
    for(let k=0;k<range(2,7);k++){
      const size=range(.02,k===0?.108:.065),px=x+range(-.38,.38),pz=z+range(-.61,.61);
      lump(px,-.004,pz,size,size*range(.28,.61),size*.69,pick(slate,stone,ice),range(0,pi),0,0,false);
      ao(px,pz,size*1.33);
      if(k===0&&size>.069)ellipse(px,pz,.18,.088,'#edf2f533',range(.2,2.4));
    }
  }
  for(const s of [-1,1]){
    for(let j=0;j<31;j++){
      const z=range(13,42),x=s*range(6.54,7.62);
      if(s===1&&z>32&&z<36)continue;
      cap(x,0,z,range(.37,.96),range(.075,.224),range(.55,1.61),range(-.3,.3),ice);
    }
    for(let j=0;j<15;j++){
      const a=range(-.97,.93);
      cap(s*12.78*cos(a),0,12.63*sin(a),range(.48,1.13),range(.09,.228),range(.77,1.76),a,ice);
    }
    for(let j=0;j<5;j++){
      const x=s*(3.43+j*.267);
      cap(x,0,-11.878,range(.51,1.13),range(.17,.36),range(.68,1.06),range(.22,.74),ice);
    }
  }
  // The south road vanishes into a bend between pines instead of ending at the play boundary.
  for(let i=0;i<24;i++){
    const x=range(-19,21),z=range(45.5,57.1);
    if(Math.abs(x)<1&&z<51)continue;
    pine(x,z,range(7.51,18.32));
    drift(x,z,range(2.73,6.5));
  }
  for(let j=0;j<12;j++){
    const x=-10+j*1.26,z=47.6+1.51*sin(j*.39);
    boulder(x,z,range(1.32,3.32),range(.79,2.58));
    reeds(x,z-1.9,range(.52,1.39));
  }
  fence(4.79,39.3,4,-1.92);fence(-9.1,40.4,5,-.41);
  for(let x of [-6.2,6.51])for(let i=0;i<8;i++)drift(x+range(-1.82,1.82),range(40.2,45.3),range(.63,2.26));
  // Hut flattened by the weight of wet snow. A broken ridge pole rests on a remaining post.
  local(-8.3,0,36.66,.18,()=>{
    for(let x of [-2.31,2.31])for(let z of [-1.48,1.48]){
      const h=x<0?2.63:z<0?1.51:.61;
      cyl(x,.5*h,z,.128,h,wood,9,1,0,0,x<0?.06:-.28);
      lump(x,h,z,.17,.11,.17,snow);
    }
    // The downhill end of the roof has torn loose; the ridge timber is still visible.
    const roofY=(x,z)=>1.89+.234*z-.381*(x+.28)+.118*sin(z*1.67+x*.62)-.13*Math.exp(-3*(x-.64)**2);
    for(let i=0;i<22;i++){
      const p=-1.85+.17*i;
      box(-2.39,1.1,-1.73+i*.167,.105,2.22,.178,tint(wood2,range(.57,1)),0,0,.095);
      if(i%3===0){
        const end=range(2.23,2.57);
        beam([-2.71,roofY(-2.71,p)-.31,p],[end,roofY(end,p)-.28,p+.039],.084,wood2);
      }
      const u=i/7;
      const eave=(x,z,low)=>[x,roofY(x,z)-low,z];
      thatch(eave(1.92,p,.098),eave(1.92,p+.183,.098),eave(2.76,p+.184,.32),eave(2.76,p,.32),u,u+.17,1.19);
      thatch(eave(2.28,p,.154),eave(2.28,p+.182,.154),eave(2.56,p+.209,.568),eave(2.58,p,.568),u+.13,u+.29,.83);
    }
    const m=27,n=19,start=snowpack.xyz.length/3;
    for(let i=0;i<=m;i++)for(let j=0;j<=n;j++){
      const z=-2.045+j*4.04/n+range(-.023,.023),x=-2.84+5.292*i/m+range(-.066,.061);
      const y=roofY(x,z)+range(-.033,.033);
      const p=v(x,y,z).applyMatrix4(frame);
      snowpack.xyz.push(p.x,p.y,p.z);
      const color=tint(ice,range(.97,1.08));
      snowpack.rgb.push(color.r,color.g,color.b);
      const id=start+i*(n+1)+j;
      if(i<m&&j<n)snowpack.idx.push(id,id+1,id+n+2,id,id+n+2,id+n+1);
    }
    const inv=frame.clone().invert();
    const sampleRoof=(i,j)=>{
      const id=start+i*(n+1)+j;
      return new T.Vector3().fromArray(snowpack.xyz,id*3).applyMatrix4(inv).toArray();
    };
    function lip(a,b,fringe,u){
      const c=b.slice(),d=a.slice();c[1]-=.086;d[1]-=.086;
      quad(a,b,c,d,ice);
      if(fringe)thatch(d,c,[c[0]+.072,c[1]-.317,c[2]-.088],[d[0]+.079,d[1]-.31,d[2]-.082],u,u+.175);
    }
    for(let i=0;i<m;i++){
      lip(sampleRoof(i,0),sampleRoof(i+1,0),true,i*.17);
      lip(sampleRoof(i,n),sampleRoof(i+1,n),true,i*.17);
    }
    for(let j=0;j<n;j++)lip(sampleRoof(m,j),sampleRoof(m,j+1),false,0);
    for(let i=0;i<17;i++){
      const z=range(-1.65,1.67),x=range(-2.31,1.823),y=roofY(x,z);
      let c=pick(0x6e5538,0x573e28,0x917545);
      for(let j=0;j<range(2,6);j++){
        const dx=range(.29,.66),dz=range(-.12,.12);
        const a=[x,y+.026,z+range(-.087,.08)],b=[x+dx,roofY(x+dx,z+dz)+.068,z+dz];
        tri(a,b,[a[0],a[1],a[2]+.013],c,false);
      }
    }
    beam([-2.57,2.967,1.642],[2.66,.933,-.122],.193,wood);
    for(let i=0;i<8;i++){
      const p=[2.68,.937+range(-.129,.132),-.114+range(-.09,.09)];
      const b=[p[0]+range(.066,.223),p[1]-range(.054,.114),p[2]-.047];
      trunk(p,b,range(.016,.045),.002,0x896747,false,5);
    }
    for(let i=0;i<30;i++)cap(range(-1.9,2.1),0,range(-1.88,1.92),range(.32,.87),range(.21,.61),.56,range(-.27,.41),ice);
    for(let i=0;i<7;i++){
      let z=range(-1.39,-.657);
      box(1.83,.16+i*.07,z,range(1.781,2.21),.088,.125,i%2?wood:wood2,0,range(-.32,.31),range(-.27,-.061));
      cap(2.42,0,z-.122,.481,range(.091,.202),.411,.51,ice);
    }
    for(let i=0;i<67;i++){
      const x=range(2.08,3.09),z=range(-1.727,1.951);
      if(Math.hypot(x-2.83,z-.47)<.57)continue;
      const a=[x,.023,z],b=[x+range(-.36,.21),range(.029,.078),z+range(-.48,.47)];
      tri(a,b,[a[0]-.036,a[1],a[2]+.014],pick(0x715733,wood2,0x8a663f),false);
    }
    // Three short feet, two swing handles, a battered lip and snow on the cold charcoal.
    local(2.83,0,.47,.38,()=>{
      const ironPot=0x453e3d,brassEdge=0x78634d;
      for(let i=0;i<3;i++){
        const a=i*tau/3;
        beam([.22*cos(a),.124,.22*sin(a)],[.279*cos(a),.011,.279*sin(a)],.041,ironPot);
      }
      cyl(0,.122,0,.253,.131,ironPot,24,1.37);
      cyl(0,.251,0,.344,.159,ironPot,24,1.115);
      cyl(0,.324,0,.381,.044,0x584a40,24,1.072);
      cyl(0,.371,0,.39,.069,ironPot,24,1.064);
      cyl(0,.409,0,.432,.041,brassEdge,24,.98);
      cyl(0,.427,0,.414,.031,ironPot,24);
      cyl(0,.44,0,.39,.017,0x2a2929,24);
      for(let i=0;i<24;i++){
        const a=tau*i/24;
        if(i%2===0)lump(.389*cos(a),.323,.389*sin(a),.02,.021,.02,brassEdge);
        const x=.316*cos(a),z=.316*sin(a);
        if(i%6!==0)cap(x,.441,z,.12,range(.013,.072),.126,a,ice,true);
        const n=range(.02,.263);
        lump(n*cos(a),.47,n*sin(a),.068,range(.025,.061),.076,tint(ash,range(.53,1.82)),a);
      }
      for(let s of [-1,1]){
        for(let j=0;j<14;j++){
          const a=j*tau/14,b=(j+1)*tau/14;
          beam([s*.422,.328+.107*cos(a),.108*sin(a)],[s*.422,.328+.107*cos(b),.108*sin(b)],.018,brassEdge);
        }
        cyl(.407*s,.396,0,.046,.094,ironPot,8,1,0,0,pi/2);
      }
      beam([-.24,.517,-.121],[.189,.494,.143],.051,0x302925);
      beam([.164,.527,-.175],[-.181,.542,.13],.036,old);
      cap(.032,.552,-.061,.13,.043,.054,-.74,ice,true);
    });
  });
  ao(-7.86,36.3,4.42);ao(-5.46,36.6,1);
  // The eaves protect the centre of each window. Wind-stained paper and
  // uneven lamplight show at the exposed edges.
  const paper=canvas(320,360);
  const paperGlow=paper.createRadialGradient(173,221,18,165,216,243);
  paperGlow.addColorStop(0,'#ffbd69');paperGlow.addColorStop(.54,'#bd612f');paperGlow.addColorStop(1,'#632b20');
  paper.fillStyle=paperGlow;paper.fillRect(0,0,320,360);
  for(let i=0;i<7500;i++){
    paper.fillStyle=pick('#6930162e','#36190919','#3d191019','#f4ab5917');
    paper.fillRect(rnd()*320,rnd()*360,range(.22,8),range(.61,2.26));
  }
  for(let i=0;i<85;i++){
    const x=rnd()*320,y=range(272,360);
    paper.fillStyle='#5125180c';paper.fillRect(x,y,range(1,20),97);
  }
  const warmPaper=texture(paper);
  function finishingHall(w,d,temple){
    const bay=w/5,front=d*.5,floor=temple?1.02:.51,h=temple?4.65:3.4,top=h+floor;
    for(let s of [-1,1]){
      for(let i=0;i<2;i++){
        const x=(1+i)*bay*s;
        const m=new T.MeshBasicMaterial({map:warmPaper,color:i?0xb3a596:0xf7e4da});
        const win=new T.Mesh(new T.PlaneGeometry(bay-.425,h*.481),m);
        win.position.set(x,floor+h*.48,front+.234);win.applyMatrix4(frame);scene.add(win);
        box(x,floor+h*.23+.078,front+.33,bay-.357,.061,.152,ice);
        for(let j=0;j<5;j++){
          const px=x+(j-2)*(bay-.51)/5;
          box(px,floor+h*.683,front+.302,.136,.136,.047,wood,0,0,.785);
          box(px,floor+h*.683,front+.334,.047,.047,.019,bronzeTone,0,0,.785);
        }
      }
      for(let i=0;i<5;i++){
        const x=s*(1.93+i*(temple?.895:.591));
        box(x,top-.211,front+.966,.272,.231,.063,wood);
        box(x,top-.213,front+1.005,.136,.136,.032,bronzeTone,0,0,.785);
        box(x,top-.212,front+1.026,.079,.079,.032,old,0,0,.785);
      }
      for(let i=0;i<21;i++){
        const x=s*(temple?range(3.54,7.591):range(1.875,4.914));
        const y=top+(temple?.483:.249)+.934*(Math.abs(x)/(w*.5+1.7))**4;
        const m=range(.066,.378);
        const z=front+(temple?1.683:1.472);
        tri([x-.029,y,z],[x+.029,y,z],[x,y-m,z-.023],0x7d92a8,false);
        tri([x,y,z+.031],[x+.019,y,z],[x,y-m,z-.023],0xc8d6e4,false);
      }
      if(temple){
        const xx=s*.286,yy=floor+.36*h;
        for(let i=0;i<14;i++){
          const a=i*tau/14,b=(i+1)*tau/14;
          beam([xx+.094*cos(a),yy-.117+.102*sin(a),front+.44],
               [xx+.094*cos(b),yy-.117+.102*sin(b),front+.44],.016,brass);
        }
        orb(xx,yy,front+.42,.059,.062,.052,bronzeTone);
        for(let i=0;i<6;i++){
          const z=front+1.414+i*.42;
          for(let j=0;j<3;j++){
            const x=s*(1.57+j*.638+range(-.29,.22));
            cap(x,(6-i)*.17+.024,z,range(.278,.52),range(.018,.053),range(.147,.241),.04,ice);
          }
          const shoe=(i%2?1:-1)*(.168+.049*i);
          if(s===1)box(shoe,(6-i)*.17+.046,z,.088,.005,.178,0x73808e,0,.129*shoe);
        }
        for(let j=0;j<4;j++){
          const x=s*(3.893+j*.845);
          cap(x,floor+.053,front+.968,.712,range(.149,.26),.298,0,ice);
        }
        // Carved lattice on the upper storey.
        for(let j=0;j<4;j++){
          const x=s*(.5+j*1.015);
          box(x,top+2.864,d*.286+.124,.879,.787,.084,old);
          for(let k=-2;k<=2;k++)box(x+k*.153,top+2.851,d*.286+.184,.033,.733,.035,wood2);
          box(x,top+2.886,d*.286+.197,.881,.051,.058,wood2);
        }
      }
    }
  }
  local(0,0,-19.5,0,()=>finishingHall(13,7.6,true));
  local(12.54,0,34,-pi/2,()=>finishingHall(8.2,5.5,false));
  // Stones and flaking plaster at the foot of the outer walls.
  function wallDamage(x,z,w,a){
    local(x,0,z,a,()=>{
      for(let i=0;i<Math.ceil(w*.66);i++){
        const xx=range(-w*.451,w*.451);
        for(let j=0;j<3;j++){
          const width=range(.413,.663);
          if(j===2&&rnd()>.57)continue;
          box(xx+(j%2)*.116,.654+.142*j,.246,width,.136,.044,tint(0x666064,range(.73,1.14)));
        }
        let start=[xx,.636,.258];
        for(let j=0;j<6;j++){
          let end=[start[0]+range(-.118,.147),start[1]+range(.062,.186),.258];
          const near=[start[0]+.021,start[1],.258];
          tri(start,end,near,0x484347,false);start=end;
        }
      }
      for(let i=0;i<w*4;i++){
        let xx=range(-w*.493,w*.493),length=range(.067,.337);
        tri([xx-.017,2.627,.497],[xx+.017,2.627,.497],[xx,2.627-length,.486],ice,false);
      }
    });
  }
  for(let s of [-1,1]){
    wallDamage(s*13.91,-14.3,12,0);
    wallDamage(15.94*s,-.87,26,-pi/2*s);
    wallDamage(12.74*s,12.83,11.6,pi);
    wallDamage(12.74*s,12.83,11.6,0);
    local(s*5.13,0,-11.97,0,()=>{
      cap(0,2.063,0,.592,.229,.581,0,snow,true);
      cap(0,2.48,0,.168,.115,.191,.12,snow,true);
    });
    for(let i=0;i<24;i++){
      let x=s*range(6.13,7.6),z=range(29.4,38.15);
      const off=range(.17,.44);
      ellipse(x,z,off*.73,off*.1,pick('#563b2872','#92633099','#a4836155'),range(-1.45,.73));
    }
  }
  // Small blown-over footprints survive outside the traffic ruts.
  for(let i=0;i<42;i++){
    const z=-11.32+i*.594,sg=i%2?1:-1;
    const x=.34*sin(z*.319)+.131*sg+range(-.035,.064);
    ellipse(x,z,.077,.159,'#27384d55',-.084*sg);ellipse(x,z+.022,.061,.122,'#a9b8c545',-.084*sg);
    ellipse(x-.042,z+.141,.047,.02,'#e7f3f37f',.2);
  }
  finishStraw();
  finishBanks();
  finishTrees();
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
    const mesh=new T.Mesh(geo,weather(new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})));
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
    breeze.value=t;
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
