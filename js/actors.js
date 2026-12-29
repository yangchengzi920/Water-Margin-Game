/* Characters for the mountain shrine. All measurements in metres.
 * Geometry is built once, then batched per moving bone. Local forward is +Z. */
(function () {
  'use strict';
  const T = THREE, PI = Math.PI, TAU = PI * 2, V = (x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const {sin,cos,sqrt,max,min,abs} = Math, down=V(0,-1,0), up=V(0,1,0);
  const mix=(a,b,t)=>a+(b-a)*t, sat=v=>max(0,min(1,v));
  function ease(x){x=sat(x);return x*x*(3-2*x)}
  function group(parent,name){const g=new T.Group();g.name=name; if(parent)parent.add(g);return g}
  const palette = new Map();
  function rgb(color){
    if(!palette.has(color))palette.set(color,new T.Color(color));
    return palette.get(color);
  }
  // One mipmapped material atlas shared by the entire cast. Repeating fibres,
  // hammered steel and weathered embroidery all stay attached to moving bones.
  let swatch;
  function weaveMap(){
    if(swatch)return swatch;
    const N=256,texels=new Uint8Array(N*N*4);
    let seed=2727;
    const rand=()=> (seed=seed*16807%2147483647)/2147483647;
    const grain=Float32Array.from({length:N*N},rand);
    function noise(x,y,n){
      const i=Math.floor(x*=n),j=Math.floor(y*=n),u=ease(x-i),v=ease(y-j);
      const at=(a,b)=>grain[(a%n)+N*(b%n)];
      return mix(mix(at(i,j),at(i+1,j),u),mix(at(i,j+1),at(i+1,j+1),u),v);
    }
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){
      const x=i/N,y=j/N,m=4*(i+j*N),dust=rand(),f=noise(x,y,8)*.5+noise(x,y,17)*.28+noise(x,y,40)*.14+dust*.08;
      const reed=((i%8)<4)===(j%8<4)?i%4:j%4;
      texels[m]=(reed===0?42:reed===1?141:reed===2?235:109)*(.88+.12*dust);
      texels[m+1]=f*255;texels[m+2]=dust*255;
      // Concentric scallop brocade, two interleaved rows of waves per cell.
      const v=(y*6)%1,u=(x*3+.5*(Math.floor(y*6)%2))%1;
      const d=sqrt((u-.5)**2+((v-1)*.5)**2);
      texels[m+3]=(d<.504&&d>.105&&((d*22)%1)<.39)?255:0;
    }
    const tex=new T.DataTexture(texels,N,N,T.RGBAFormat);
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.minFilter=T.LinearMipMapLinearFilter;
    tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
    return swatch=tex;
  }
  function surface(material){
    material.onBeforeCompile=program=>{
      program.uniforms.fabricMap={value:weaveMap()};
      program.vertexShader='attribute vec3 craft; varying vec3 vCraft;\n'+program.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n vCraft = craft;');
      program.fragmentShader='uniform sampler2D fabricMap; varying vec3 vCraft;\n'+program.fragmentShader
       .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 coord=vCraft.xy;
        float kind=floor(vCraft.z+.5);
        vec4 cotton=texture2D(fabricMap,coord*3.5);
        vec4 micro=texture2D(fabricMap,coord*8.0);
        float age=(cotton.g-.5)*.77+(micro.g-.5)*.52;
        float silver=0.0;
        float rim=.38;
        if(kind==1.0||kind==2.0){
          // Indigo wool and silk both have creases and a subtle twill.
          diffuseColor.rgb*=.93+age*.69+(micro.r-.5)*.38+(cotton.a-.27)*(kind==2.0?.24:.14);
          rim=kind==2.0?.70:.43;
        }else if(kind==3.0||kind==4.0||kind==8.0){
          silver=kind==8.0?1.0:(kind==4.0?.72:.51);
          diffuseColor.rgb*=1.01+age+(micro.b-.5)*.27;
          rim=1.15;
        }else if(kind==9.0){
          // Hat coordinates are (turns around the brim, normalized radius).
          vec4 fibres=texture2D(fabricMap,vec2(coord.x*4.,coord.y*1.5));
          vec2 uv=vec2(cos(coord.x*6.283185),sin(coord.x*6.283185))*coord.y;
          vec4 flake=texture2D(fabricMap,uv*1.3);
          float drift=1.09-coord.y+(.43-uv.x)*.08+(flake.g-.52)*.69+(cotton.g-.5)*.42+(micro.b-.5)*.26;
          float snow=smoothstep(.30,.42,drift);
          vec3 ice=vec3(.64,.692,.734)*(.78+.31*flake.g+.18*micro.b);
          diffuseColor.rgb=mix(diffuseColor.rgb*(.44+fibres.r+.49*(flake.g-.5)),ice,snow*.98);
          rim=.85;
        }else{
          diffuseColor.rgb*=.98+age*.4;
        }
        `)
       .replace('#include <lights_phong_fragment>',`
        #include <lights_phong_fragment>
        material.specularColor=mix(vec3(.018),vec3(.27,.255,.245),silver);
        material.specularShininess=mix(9.,38.,silver);
        `)
       .replace('#include <opaque_fragment>',`
        float edgeGlow=1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
        vec3 cool=vec3(.059,.096,.157);
        outgoingLight+=cool*edgeGlow*edgeGlow*rim*(.54+.46*normal.y);
        float glint=pow(clamp(1.-abs(normal.y-.37),0.,1.),7.);
        outgoingLight+=silver*(cool*.26+glint*vec3(.107,.113,.14));
        #include <opaque_fragment>
        `);
    };
  }
  // A custom loft is used for cloth folds, overlapping plates and blades.
  // A section gives height, two half-widths and optional offsets, tint, drop.
  function part(parent,material,name,finishType){
    const bone=group(parent,name), vertices=[], colors=[],detail=[],hints=[];
    let seed=14893;
    function random(){return (seed=(seed*16807)%2147483647)/2147483647}
    function tri(a,b,c,color,k=1){
      const hue=rgb(color),m=k*(.982+.036*random()),type=finishType.get(color)||0;
      for(const p of [a,b,c]){
        vertices.push(p[0],p[1],p[2]);colors.push(hue.r*m,hue.g*m,hue.b*m);
        detail.push(p[6]??(p[0]+p[2]*.77),p[7]??(p[1]+p[2]*.314),p[8]??type);
        hints.push(p[3]||0,p[4]||0,p[5]||0);
      }
    }
    function quad(a,b,c,d,color,k){tri(a,b,c,color,k);tri(a,c,d,color,k)}
    function loft(color,rings,n=12,wrinkle=0,phase=0){
      // Preserve crisp breaks between plates while rounding the larger forms.
      const soft=n>=8;
      if(n>=9&&rings.some(r=>r[1]>.055))n=Math.ceil(n*1.5/2)*2;
      const w=Array.from({length:n},(_,i)=>1+wrinkle*((i%2?1:-1)+random()*.55));
      let last;
      for(let h=0;h<rings.length;h++){
        const [y,xr,zr,x=0,z=0,col=color,drop=0]=rings[h],row=[];
        for(let i=0;i<=n;i++){
          const a=phase+TAU*i/n,dx=sin(a),dz=cos(a),u=dx*w[i%n],v=dz*w[i%n];
          const p=[x+xr*u,y+v*drop,z+zr*v];
          if(soft){
            const before=rings[max(0,h-1)],after=rings[min(h+1,rings.length-1)];
            const dy=after[0]-before[0],dh=dx*dx*(after[1]-before[1])+dz*dz*(after[2]-before[2]);
            const slope=dy/(sqrt(dy*dy+dh*dh)||1);
            p.push(dx*slope,-dh/(sqrt(dy*dy+dh*dh)||1),dz*slope);
          }
          row.push(p);
        }
        if(last)for(let i=0;i<n;i++){
          const tint=1+(random()-.5)*.043+(wrinkle?(i%2?-.083:.026):0);
          quad(last[i],last[i+1],row[i+1],row[i],col,tint);
        }
        last=row;
      }
    }
    function egg(col,x,y,z,w,h,d,n=9){
      loft(col,[-1,-.68,0,.68,1].map(t=>[y+h*t,w*sqrt(1-t*t),d*sqrt(1-t*t),x,z]),n);
    }
    function line(col,a,b,r=.01,s=r,n=6){
      const A=V(...a),B=V(...b),axis=B.clone().sub(A).normalize();
      const u=axis.clone().cross(abs(axis.y)<.95?up:V(1,0,0)).normalize(),v=axis.clone().cross(u);
      let p,q;
      for(let i=0;i<=n;i++){
        const d=u.clone().multiplyScalar(cos(i*TAU/n)).addScaledVector(v,sin(i*TAU/n));
        const j=A.clone().addScaledVector(d,r).toArray(),k=B.clone().addScaledVector(d,s).toArray();
        if(i){quad(p,j,k,q,col);tri(a,j,p,col);tri(b,q,k,col)}
        p=j;q=k;
      }
    }
    // Tapered swept ribbons for ties, strands of hair and the crest.
    function ribbon(col,path,axis=[1,0,0],depth=[0,0,1],steps=9){
      const curve=new T.CatmullRomCurve3(path.map(p=>V(...p)));
      let prev;
      for(let i=0;i<=steps;i++){
        const t=i/steps,p=curve.getPoint(t),k=t*(path.length-1),j=min(Math.floor(k),path.length-2);
        const w=mix(path[j][3],path[j+1][3],k-j);
        const row=[-1,0,1].map(u=>{
          const z=u===0?.36:0;
          return [p.x+w*(u*axis[0]+z*depth[0]),p.y+w*(u*axis[1]+z*depth[1]),p.z+w*(u*axis[2]+z*depth[2])];
        });
        if(prev){
          quad(prev[0],prev[1],row[1],row[0],col,.76);
          quad(prev[1],prev[2],row[2],row[1],col,1.078);
        }
        prev=row;
      }
    }
    function finish(){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      geo.setAttribute('craft',new T.Float32BufferAttribute(detail,3));
      geo.computeVertexNormals(); geo.computeBoundingSphere();
      const normals=geo.attributes.normal.array;
      for(let i=0;i<normals.length;i+=3){
        const x=hints[i],y=hints[i+1],z=hints[i+2];
        if(x*normals[i]+y*normals[i+1]+z*normals[i+2]>.62){
          normals[i]=mix(normals[i],x,.85);
          normals[i+1]=mix(normals[i+1],y,.85);
          normals[i+2]=mix(normals[i+2],z,.85);
        }
      }
      geo.normalizeNormals();
      const m=new T.Mesh(geo,material);m.name=name;m.castShadow=m.receiveShadow=true;
      bone.add(m);return bone;
    }
    return {bone,tri,quad,loft,egg,line,finish,random,ribbon};
  }
  function makeActor(kind){
    const lin=kind==='lin',lu=kind==='lu',guard=kind==='guard',rogue=kind==='rogue',thug=kind==='thug';
    const plated=lu||guard||lin;
    const main=lin?0x365875:lu?0x8d2529:guard?0x434642:rogue?0x68534a:0x39383b;
    const fold=lin?0x162c41:lu?0x4c1720:guard?0x303330:rogue?0x41373b:0x22222b;
    const trim=lin?0x86a4ac:lu?0xffc974:guard?0xb79b64:rogue?0xc3a073:0x7c6b60;
    const accent=lin?0xe93428:lu?0xaa3425:guard?0xc48837:rogue?0x743234:0x733127;
    const shade=lin?0x71161b:lu?0x59151c:guard?0x764221:rogue?0x46252c:0x452322;
    const metal=lu?0x402e30:0x303c46,edge=lu?0xbc7e3d:0x73818a,brass=lu?0xf5bd63:0xb5905a;
    const wool=0xd1c7ad,skin=rogue?0xbc8566:0xc78f6e,skin2=0x90614c,hair=0x1a181d;
    const ebony=0x181b20,leather=0x452d25,cord=0x825039,steel=0xbfd2d8,white=0xe4ebeb;
    const material=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x242426,shininess:16});
    const finishType=new Map([[main,1],[fold,1],[accent,2],[shade,2],[metal,3],[edge,3],[brass,4],[steel,8],[white,8]]);
    surface(material);
    const root=group(null,kind), turn=group(root,'turn'),hips=group(turn,'pelvis');
    root.scale.setScalar(lu?1.09:guard?1.02:rogue?.97:thug?.99:1);
    const build=(p,n)=>part(p,material,n,finishType),sideList=[-1,1];
    let d=build(hips,'waist');
    d.loft(fold,[[-.17,.211,.14],[-.078,.19,.154],[.04,.158,.132],[.15,.163,.132]],18,.026);
    d.loft(accent,[[.014,.163,.14],[.058,.184,.153,0,0,shade,.013],[.085,.18,.148],[.119,.179,.143,0,0,accent,-.008],[.13,.153,.142]],20,.02);
    d.loft(leather,[[.036,.18,.156],[.045,.186,.154,0,0,brass],[.099,.181,.154],[.105,.177,.15,0,0,cord]],18);
    for(const s of sideList){
      d.line(brass,[s*.052,.035,.149],[s*.052,.1,.149],.01);
      d.line(brass,[-.056,.068+s*.033,.149],[.056,.068+s*.033,.149],.008);
      for(let i=1;i<=6;i++)d.egg(brass,.183*sin(s*i*.45),.07,.156*cos(s*i*.45),.008,.008,.008,5);
    }
    d.egg(brass,0,.068,.158,.033,.029,.012,8);
    d.finish();
    let gourd;
    if(lin||rogue){
      d=build(hips,'wine flask');
      d.egg(0x95472a,0,-.18,0,.08,.091,.08);
      d.egg(0xb66932,0,-.088,0,.051,.063,.051);
      d.line(0xb66932,[0,-.058,0],[0,0,0],.02,.024);
      d.line(accent,[0,-.119,0],[0,-.107,0],.051);
      d.line(brass,[0,-.014,0],[0,.006,0],.028);
      d.line(cord,[0,-.11,0],[-.049,.014,.008],.008);
      gourd=d.finish();
    }

    // Each lamella overlaps the next, with bound lower lips and two thread loops.
    function plates(d,y,rx,rz,height,count,ox=0,oz=0,fluted=false){
      for(let i=0;i<count;i++){
        const width=TAU/count;
        const spot=(u,v,r=0)=>{
          const a=(i+u)*width,m=sin(a),n=cos(a),inset=1-.057*v;
          return [ox+(rx*inset+r)*m,y+v*height+.007*abs(2*u-1)-(fluted?.024*n*n:.011*n),oz+(rz*inset+r)*n];
        };
        const tint=.82+.33*d.random(),facing=fluted&&lu&&i%2===0?0x493735:metal;
        d.quad(spot(.02,0),spot(.5,0,.002),spot(.5,1,.002),spot(.02,1),facing,tint);
        d.quad(spot(.5,0,.002),spot(.98,0),spot(.98,1),spot(.5,1,.002),facing,tint*.88);
        for(let j=0;j<2;j++){
          const a=j*.5,b=a+.5;
          d.quad(spot(a,0,.001),spot(b,0,.003),spot(b,.075,.003),spot(a,.075,.001),
            fluted||lu?brass:edge,.88);
        }
        d.quad(spot(.034,.106,.001),spot(.115,.106,.002),spot(.114,.85,.002),spot(.037,.85,.001),edge,.61);
        for(const u of [.31,.69]){
          const stitch=lu?brass:cord;
          d.quad(spot(u-.049,.33,.003),spot(u+.046,.33,.003),spot(1-u+.054,.78,.004),
                 spot(1-u-.045,.78,.004),stitch,.82);
          d.quad(spot(u-.091,.269,.003),spot(u+.091,.269,.003),spot(u+.091,.36,.003),spot(u-.091,.36,.003),brass);
        }
      }
    }
    // Raised gilt beast mask in the officer's central breastplate.
    function crest(d,y,z,r){
      const map=(x,h,l)=>[x*r,y+h*r,z+l*r];
      const orb=(c,x,h,l,w,b,k)=>d.egg(c,...map(x,h,l),w*r,b*r,k*r,8);
      const path=(c,q)=>d.ribbon(c,q.map(([x,h,l,w])=>[...map(x,h,l),w*r]),[0,1,0]);
      orb(0x4e3124,0,0,0,1,1,.23);
      orb(brass,0,0,.074,.935,.935,.24);
      orb(0x663c23,0,0,.18,.84,.84,.18);
      orb(0x996237,0,0,.249,.661,.647,.143);
      for(const s of sideList){
        orb(ebony,.29*s,.077,.417,.158,.12,.061);
        orb(0xe9a454,.29*s,.06,.464,.071,.066,.04);
        path(brass,[[s*.06,.13,.416,.124],[s*.33,.253,.46,.096],[s*.542,.37,.367,.066],[s*.69,.57,.25,.007]]);
        path(brass,[[s*.06,-.193,.44,.077],[s*.38,-.25,.44,.065],[s*.685,.097,.34,.048],[s*.75,.02,.32,.008]]);
        orb(brass,.13*s,-.08,.462,.15,.115,.049);
        orb(0x4d2921,.108*s,-.109,.514,.061,.038,.026);
        orb(ebony,.224*s,-.418,.381,.289,.116,.039);
        d.line(wool,map(.284*s,-.31,.461),map(.21*s,-.59,.465),r*.067,.001);
        path(brass,[[s*.037,-.55,.391,.056],[s*.346,-.515,.401,.042],[s*.571,-.383,.352,.012]]);
      }
      orb(brass,0,.379,.364,.133,.196,.035);
      orb(shade,0,.382,.398,.073,.119,.028);
      orb(brass,0,-.615,.354,.241,.089,.086);
    }
    // Quilted coat, cross collar, lamellar corslet, and the shoulder mantle.
    d=build(hips,'coat');
    const chest=d.bone;
    d.loft(main,[[0,.157,.114],[.088,.159,.118],[.214,.174,.136],[.332,.217,.145],[.418,.223,.127],[.47,.16,.112],[.51,.072,.076]],20,.029);
    d.loft(skin2,[[.423,.082,.085],[.592,.079,.079]],10);
    for(const s of sideList){
      d.quad([s*.069,.495,.066],[s*.134,.464,.101],[-s*.048,.266,.148],[-s*.085,.307,.14],s===1?fold:main);
      d.line(wool,[s*.077,.498,.079],[-s*.075,.296,.148],.013);
    }
    if(plated){
      d.loft(ebony,[[.018,.169,.141],[.105,.177,.143],[.346,.219,.151],[.389,.208,.138]],18);
      for(let i=0;i<5;i++)plates(d,.026+i*.065,.181+i*.014,.156+i*.003,.074,24);
      for(const s of sideList){
        d.ribbon(leather,[[s*.156,.447,.079,.03],[s*.145,.381,.146,.031],[s*.118,.282,.159,.026],[s*.079,.192,.178,.018]]);
        d.ribbon(brass,[[s*.132,.436,.105,.003],[s*.127,.38,.153,.003],[s*.101,.294,.17,.003]]);
        d.egg(brass,s*.128,.316,.163,.028,.026,.009);
        d.egg(metal,s*.128,.316,.17,.019,.019,.009);
        d.egg(brass,s*.128,.316,.179,.009,.009,.004);
        d.line(cord,[s*.176,.436,-.09],[-s*.115,.063,-.145],.022);
      }
      if(lu)crest(d,.264,.163,.113);
      else {
        d.egg(brass,0,.283,.165,.077,.077,.026,12);
        d.egg(metal,0,.283,.176,.066,.066,.025,12);
        for(const s of sideList)for(const k of sideList)
          d.line(brass,[s*.05,.283,.199],[0,.283+k*.055,.199],.004);
        d.egg(edge,0,.283,.2,.029,.029,.01,7);
        d.egg(accent,0,.283,.207,.018,.018,.01,7);
      }
    } else {
      for(const s of sideList) {
        d.line(leather,[.155,.458,.076*s],[-.144,.053,.125*s],.034);
        d.line(cord,[.148,.427,.092*s],[-.108,.055,.133*s],.012);
        d.egg(brass,.015,.269,.132*s,.023,.026,.018);
      }
    }
    if(lin){
      // Three overlapping tiers of loose, snow-caught reeds.
      const straws=[0x63503a,0x907757,0x865e37,0x82674a,0xb49d75];
      for(let tier=0;tier<3;tier++)for(let i=0;i<76;i++){
        const a=1.31+3.67*i/75+.019*d.random(),c=cos(a),s=sin(a),back=max(0,-c),r=d.random();
        const y=.249+.062*tier-.202*back-.118*r;
        const w=.29-.011*tier,z=.182+.012*tier;
        const p=[s*.116,.493+r*.006,c*.101,.009],q=[s*w,.373+.033*tier,c*z,.015];
        const mid=[s*w*1.05,.281+.043*tier-.067*back,c*(z+.036),.016];
        const end=[s*w*(1.1+.07*d.random()),y,c*(z+.063+.016*tier),.0004];
        d.ribbon(straws[(i+tier)%5],[p,q,mid,end],[c,0,-s],[s,0,c],7);
        if(tier===2&&r>.21)d.ribbon(r>.68?0xc2cfd3:0x95a7b0,[
          [s*.168,.484,c*.134,.014],[s*w,.445,c*(z+.003),.015],
          [s*w*1.036,.413-.058*r,c*(z+.023),.001]],[c,0,-s],[s,0,c],4);
      }
    }
    d.loft(shade,[[.367,.21,.161,0,0,shade,-.022],[.431,.227,.162],[.487,.154,.127,0,0,accent,.009],[.518,.124,.107]],18,.031);
    for(let j=0;j<5;j++){
      const w=.207-j*.021,h=.402+j*.025,z=.163-j*.012;
      d.loft(j===0?shade:accent,[[h-.025,w-.012,z-.006,0,0,shade,-.029],[h,w+.007,z+.009,0,0,j===0?shade:accent,-.018],[h+.021,w-.007,z-.005,0,0,shade,-.021]],17,.024,.22*j);
    }
    for(const s of sideList)d.ribbon(lu?edge:accent,[[s*.141,.471,.049,.017],[s*.084,.437,.142,.02],[-s*.012,.397,.177,.02],[-s*.162,.41,.107,.006]],[0,1,0]);
    d.loft(accent,[[.49,.138,.124],[.519,.135,.121,0,0,shade,-.01],[.562,.109,.105,0,0,accent,-.03]],16,.021);
    if(lin||lu)d.egg(accent,-.078,.463,-.175,.077,.048,.066);
    d.finish();
    chest.position.y=.101;

    d=build(chest,'head');
    const head=d.bone;head.position.y=.506;
    // Jaw, cheeks and brows. The brow bone overhangs the eye socket.
    const flesh=lu?0xd6ab91:lin?0xb68262:skin;
    d.loft(flesh,[[.006,.013,.034,0,.062],[.019,.043,.044,0,.066],
      [.046,lu?.064:.078,.063,0,.045],[.066,.082,.069,0,.042],
      [.099,.092,.087,0,.026],[.119,.098,.09,0,.022],[.136,.098,.085,0,.024],
      [.149,.099,.093,0,.022],[.188,.101,.102,0,.01],[.24,.087,.087],[.286,.004,.003]],20);
    d.egg(hair,0,.166,-.051,.109,.133,.086,11);
    d.egg(hair,0,.228,-.006,.112,.083,.124,14);
    d.loft(flesh,[[.077,.013,.014,0,.107],[.086,.021,.019,0,.117],
      [.095,.015,.023,0,.124],[.139,.011,.014,0,.109],[.157,.012,.011,0,.104]],10);
    d.egg(0x854938,0,.056,.109,.025,.005,.006);
    d.egg(0xbb795e,0,.05,.11,.018,.004,.005);
    for(const s of sideList){
      d.egg(skin2,.1*s,.104,-.003,.013,.031,.016,7);
      d.egg(flesh,s*.016,.089,.119,.01,.008,.01,7);
      d.egg(0x683a30,s*.011,.084,.129,.005,.002,.003,6);
      d.egg(0x915c4a,s*.039,.128,.102,.03,.01,.008);
      d.quad([s*.011,.124,.113],[s*.036,.13,.114],[s*.063,.134,.09],[s*.039,.12,.109],0xbfb2a0);
      d.egg(0x241815,s*.035,.126,.111,.008,.006,.004,7);
      d.egg(white,s*.032,.127,.115,.0018,.0016,.001,5);
      d.ribbon(0x322320,[[s*.015,.126,.113,.001],[s*.036,.131,.114,.003],[s*.069,.138,.086,.001]],[0,1,0]);
      d.ribbon(hair,[[s*.009,.14,.118,.005],[s*.033,.148,.116,lin?.011:.007],
                      [s*.066,.158,.094,.008],[s*.083,.153,.079,.0008]],[0,1,0]);
      d.ribbon(hair,[[s*.09,.211,.052,.022],[s*.099,.142,.036,.013],[s*.093,.064,.034,.004]],[0,0,1],[s,0,0]);
      if(lin||guard||rogue)d.ribbon(hair,[[s*.001,.077,.124,.005],[s*.027,.073,.116,.009],
        [s*.054,.054,.098,.009],[s*.067,.024,.071,.0003]],[.61*s,.77,0]);
      if(lu)d.ribbon(hair,[[s*.004,.07,.121,.003],[s*.025,.069,.111,.004],
        [s*.048,.067,.099,.002],[s*.057,.075,.095,.0004]],[0,1,0]);
      if(lin){
        d.ribbon(hair,[[s*.097,.11,.026,.017],[s*.081,.061,.054,.015],
          [s*.054,.031,.083,.022],[s*.013,.002,.103,.018]],[s,.623,.17],[.3*s,0,1]);
        for(let j=0;j<13;j++){
          const w=d.random(),x=s*(.02+w*.059),z=.108-w*.051;
          d.ribbon(j%3?0x201a1a:0x392925,[[x,.057+w*.018,z,.005],[x*1.023,.023+w*.018,z+.004,.007],[x*.93,-.017+w*.042-d.random()*.022,z-.009,.0002]],[1,0,-s*.4],[0,0,1],4);
        }
        d.ribbon(0x8c4533,[[s*.074,.119,.092,.0014],[s*.058,.101,.102,.002],[s*.055,.098,.1,.0001]]);
      }
    }
    if(!thug)d.loft(hair,[[lu?-.061:-.035,.004,.003,0,.11],[.01,lu?.017:.036,.023,0,.091],[.036,lu?.012:.033,.016,0,.098]],12,.071);
    if(lin){
      d.loft(ebony,[[.173,.106,.113,0,.01],[.217,.117,.118,0,.011],[.251,.094,.105]],16);
      // Woven douli. Slender ribs support a gently warped, snow-dusted crown.
      const hat=(turn,r,h=0)=>{
        const a=TAU*turn,x=sin(a)*r,z=cos(a)*r;
        return [x,.399-r*.562+.088*r*r+.035*z+.007*sin(3*a+.91)*r/.41+h,z];
      };
      const n=96,rr=[.035,.057,.094,.167,.222,.302,.366,.407];
      for(let i=0;i<n;i++){
        const a=i/n,b=(i+1)/n;
        for(let j=1;j<rr.length;j++){
          const p=(theta,r)=>[...hat(theta,r),0,0,0,theta,r/.407,9];
          d.quad(p(a,rr[j]),p(a,rr[j-1]),p(b,rr[j-1]),p(b,rr[j]),0xa47a4a,.81+d.random()*.27);
          if(i%3===0)d.line(0x694221,hat(a,rr[j-1],.002),hat(a,rr[j],.002),.002,.002,3);
        }
        d.quad(hat(a,.407,-.01),hat(a,.04,-.01),hat(b,.04,-.01),hat(b,.407,-.01),i%2?0x6a4629:0x795637);
        d.quad(hat(a,.407),hat(b,.407),hat(b,.407,-.016),hat(a,.407,-.016),i%4?0x483122:0x956134);
        d.quad(hat(a,.397,.003),hat(b,.397,.003),hat(b,.407,.002),hat(a,.407,.002),i%3?0x805b37:0xb58549);
        if(i%3===0)d.line(0x583617,hat(a,.117,-.011),hat(a,.402,-.014),.004,.003,4);
        if(d.random()<.38)d.line(0xb48a5d,hat(a,.392,-.014),hat(a,.407+d.random()*.017,-.021),.002,.001,3);
      }
      d.loft(0x5e422e,[[.357,.076,.076],[.371,.067,.067],[.38,.059,.059,0,0,brass],
        [.393,.059,.059],[.399,.035,.035,0,0,0xced8db],[.4,0,0,0,0,0xdbe4e7]],18);
      for(const s of sideList){
        d.line(leather,[s*.164,.283,.004],[s*.047,.011,.093],.0045);
        for(let i=0;i<4;i++){
          const x=(.086+i*.008)*s,z=i*.012-.016;
          d.ribbon(hair,[[x,.18,z,.009],[x*1.03,.05,z+.01,.007],[x*.93,-.03-d.random()*.041,z-.011,.0001]]);
        }
      }
    }else if(lu||guard){
      d.loft(metal,[[.168,.122,.139],[.184,.136,.146,0,.006,brass],[.209,.128,.14],[.259,.12,.123],[.306,.091,.099],[.35,.041,.044],[.357,.002,.002]],18);
      for(let i=0;i<10;i++){
        const a=i*TAU/10;
        d.ribbon(edge,[[sin(a)*.136,.181,cos(a)*.153,.007],[sin(a)*.117,.279,cos(a)*.124,.005],
          [sin(a)*.073,.329,cos(a)*.08,.009],[0,.36,0,.004]],[cos(a),0,-sin(a)],[sin(a),0,cos(a)],8);
      }
      for(const s of sideList){
        for(let j=0;j<5;j++){
          const h=.162-j*.044,w=.122+j*.008;
          d.loft(metal,[[h-.029,.036,.091,s*w,-.034],[h-.023,.037,.093,s*w,-.034,edge],[h+.033,.029,.081,s*(w-.005),-.032]],9);
          d.egg(brass,s*(w+.034),h,.006,.005,.006,.006,5);
        }
        d.ribbon(edge,[[s*.124,.187,.054,.006],[s*.136,.105,.056,.006],[s*.159,-.044,.056,.005]]);
        if(lu){
          for(let j=0;j<4;j++){
            const path=[[s*.091,.18+.011*j,.114-.017*j,.009],[s*.147,.202+.016*j,.073-.02*j,.014],
              [s*(.18+.008*j),.234+.009*j,.022-.025*j,.011],[s*(.205+.012*j),.316+.023*j,-.042-.022*j,.0008]];
            d.ribbon(j%2?brass:edge,path,[s*.53,-.52,.49],[0,.16,1],9);
          }
          d.ribbon(brass,[[s*.023,.178,.154,.011],[s*.099,.194,.114,.012],[s*.153,.197,.054,.005]],[0,1,0]);
          d.ribbon(metal,[[s*.004,.164,.144,.01],[s*.071,.176,.131,.017],[s*.144,.191,.072,.003]],[0,0,1],[0,1,0]);
          d.egg(brass,s*.122,.212,.066,.022,.027,.029);
          d.egg(shade,s*.129,.211,.079,.014,.019,.023);
        }
      }
      d.egg(brass,0,.195,.147,.028,.036,.017);
      d.egg(shade,0,.195,.156,.014,.024,.013);
      d.egg(brass,0,.355,0,.039,.032,.039);
      if(lu)for(let i=0;i<29;i++){
        const x=(i-14)*.0024,r=d.random(),col=[0x6f141c,0xad1f25,0xd03b30,0x7d1821][i%4];
        d.ribbon(col,[[x,.371,0,.011],[x*1.42,.464+r*.049,-.034,.016],
          [x*1.92,.524+r*.069,-.172,.019],[x*2.21,.45+r*.082,-.324,.017],
          [x*2.44,.166+r*.207,-.421-r*.072,.0006]],[1,0,-.21],[0,.5,.71],13);
      }
    }else if(rogue){
      d.loft(fold,[[.165,.116,.133],[.205,.126,.134,0,0,shade],[.289,.119,.114,-.022,-.016],[.315,.044,.051,-.025,-.034],[.32,0,0,-.025,-.03]],14,.032);
      d.egg(brass,0,.207,.133,.022,.022,.009);
    }else{
      d.loft(fold,[[.163,.118,.137],[.205,.13,.137],[.279,.102,.113],[.32,.054,.076,0,-.041],[.33,0,0,0,-.041]],16,.035);
      d.loft(ebony,[[-.015,.077,.089],[.063,.12,.134,0,.012],[.094,.118,.141,0,.009,ebony,.02]],12,.025);
      d.loft(shade,[[.166,.12,.139],[.201,.127,.139,0,0,shade,-.014]],14);
    }
    d.finish();
    const limbs=[];
    for(const s of sideList){
      d=build(hips,'thigh');
      d.loft(fold,[[-.455,.074,.078],[-.378,.107,.102],[-.281,.112,.124],[-.15,.115,.118],[.022,.093,.099]],12,.045);
      // Split skirts follow the thigh, allowing a full stride.
      const hem=lin?-.478:lu?-.432:-.354;
      d.loft(main,[[hem,.134,.171,s*.024,-.029,main,.034],[hem+.014,.141,.174,s*.023,-.03,fold,.035],[hem+.023,.14,.174,s*.024,-.03,trim,.036],[hem+.04,.138,.17,s*.022,-.027,fold,.03],[-.172,.135,.16,s*.009,-.007],[-.049,.121,.155],[.035,.095,.125]],16,.041);
      if(plated){
        for(let j=0;j<5;j++){
          const y=-.072-.061*j,w=.139+.006*j;
          const p=(theta,t,r=0)=>[s*(.015+(w-.009*t+r)*cos(theta)),y+t*.071-.03*cos(theta),(.187+.006*j+r)*sin(theta)-.024*j/5];
          for(let k=-3;k<3;k++){
            const a=k*.232,b=a+.229;
            const f=(u,v,h=0)=>p(mix(a,b,u),v,h);
            d.quad(f(0,0),f(1,0),f(1,1),f(0,1),lu?metal:fold,.84+d.random()*.21);
            d.quad(f(0,.007,.002),f(1,.007,.002),f(1,.069,.002),f(0,.069,.002),j===4?brass:edge,.77);
            d.quad(f(.09,.052,.003),f(.14,.053,.003),f(.16,.88,.003),f(.11,.88,.003),edge,.52);
            for(const u of [.34,.72])d.quad(f(u-.078,.255,.003),f(u+.078,.255,.003),f(u+.078,.388,.004),f(u-.078,.388,.004),brass);
          }
        }
      }
      const thigh=d.finish();
      d=build(hips,'shin');
      d.loft(fold,[[-.425,.059,.06],[-.338,.069,.071],[-.153,.086,.096,0,-.014],[-.047,.085,.081],[.049,.073,.077]],12,.029);
      d.loft(leather,[[-.432,.07,.079],[-.348,.069,.073],[-.298,.079,.085,0,-.009],[-.092,.094,.103,0,-.013],[-.078,.098,.106,0,-.013,cord],[-.066,.095,.109,0,-.013,brass]],12);
      for(let j=0;j<4;j++){
        const y=-.315+j*.06,w=.078+.005*j;
        d.loft(j%2===0?metal:cord,[[y,w,w+.009,0,-.01,metal,.015],[y+.023,w+.003,w+.013,0,-.01,undefined,.015]],12);
      }
      if(plated)d.line(edge,[0,-.318,.075],[0,-.07,.091],.009,.021);
      const shin=d.finish();
      d=build(hips,'shoe');
      d.loft(ebony,[[-.084,0,0,0,.065],[-.084,.083,.153,0,.065],[-.064,.082,.154,0,.065,0x776657],[-.026,.083,.149,0,.065],[-.001,.076,.123,0,.042],[.042,.066,.08,0,.005],[.063,0,0]],12);
      d.line(leather,[-.065,-.01,.124],[.065,-.01,.124],.019);
      const shoe=d.finish();
      d=build(hips,'upper arm');
      d.loft(main,[[-.35,.061,.063],[-.331,.072,.069],[-.304,.096,.096],[-.271,.102,.098],[-.239,.093,.086],[-.181,.101,.091],[-.092,.082,.079],[.011,.088,.091],[.083,.031,.048],[.089,0,0]],16,.033);
      d.loft(trim,[[-.309,.097,.095],[-.301,.099,.097]],16,.028);
      if(plated){
        const width=lu?.141:.114;
        d.loft(metal,[[-.187,width-.024,.099,s*.013],[-.041,width-.019,.104,s*.009],[.012,width-.009,.109,s*.011],[.056,width*.88,.094,s*.009],[.091,width*.55,.077,s*.013],[.106,.02,.031,s*.011],[.109,0,0]],16);
        for(let i=0;i<3;i++)plates(d,-.183+i*.059,width+.006*i,.119+.005*i,.069,14,s*.012,0,true);
        for(let i=0;i<12;i++){
          const x=sin(TAU*i/12),z=cos(TAU*i/12);
          d.ribbon(lu?brass:edge,[
            [s*.01+width*1.096*x,.008,.123*z,.005],[s*.01+width*.895*x,.064,.096*z,.004],
            [s*.01+width*.48*x,.098,.069*z,.002],[s*.01,.111,0,.003]],[z,0,-x],[0,1,0],6);
          d.egg(brass,s*.01+width*.977*x,.049,.111*z,.006,.007,.006,5);
        }
        if(lu){
          for(let j=0;j<3;j++){
            const z=(j-1)*.055;
            d.ribbon(brass,[[s*.069,.087,z,.01],[s*.126,.084,z,.023],[s*.17,.105,z,.012],
              [s*(.207-j*.014),.165-j*.013,z-.043,.001]],[.24*s,-.53,1],[.6*s,.3,0],9);
            d.ribbon(shade,[[s*.072,.092,z,.003],[s*.121,.093,z,.006],[s*.168,.112,z,.003]],[.24*s,-.53,1]);
          }
          d.egg(brass,.017*s,.108,0,.044,.022,.044,12);
          d.egg(shade,.017*s,.122,0,.026,.019,.026,12);
        }else{
          for(let i=0;i<14;i++){
            const x=.057*sin(i*2.399),z=.071*cos(i*2.399);
            d.egg(i%2?0x98a9bb:0xc4cfdf,x,.094+.01*d.random(),z,.018*d.random(),.004,.009,4);
          }
        }
      }
      const arm=d.finish();
      d=build(hips,'bracer');
      d.loft(fold,[[-.306,.045,.047],[-.21,.065,.061],[-.131,.076,.073],[-.063,.084,.077],[.006,.078,.074],[.043,.059,.051],[.068,0,0]],12,.033);
      d.loft(plated?metal:leather,[[-.281,.055,.055],[-.267,.058,.059,0,0,brass],[-.114,.082,.077],[-.099,.089,.083,0,0,edge],[-.089,.086,.081,0,0,brass]],12,.009);
      for(let i=0;i<3;i++){
        const y=-.245+i*.053,w=.066+i*.007;
        d.loft(cord,[[y,w,w-.002,0,0,metal,-.013],[y+.012,w+.001,w,0,0,undefined,-.013]],12);
      }
      for(let i=0;i<10;i++){
        const a=TAU*i/10;
        d.line(plated?edge:leather,[sin(a)*.06,-.269,cos(a)*.06],[sin(a)*.081,-.121,cos(a)*.078],.002,.003,4);
        d.egg(brass,sin(a)*.071,-.184,cos(a)*.071,.004,.004,.004,4);
      }
      d.egg(ebony,0,-.285,0,.051,.052,.048);
      const fore=d.finish();
      // The fist is a separate movable bone whose fingers wrap along the grip.
      d=build(hips,'gauntlet');
      d.egg(ebony,s*.019,0,0,.039,.059,.05,10);
      d.egg(leather,s*.035,0,-.004,.026,.052,.048,10);
      for(let j=0;j<4;j++){
        const y=.034-j*.022;
        d.line(leather,[s*.036,y,-.039],[-s*.022,y,-.035],.014,.012,7);
        d.egg(j===0?cord:leather,-s*.028,y,-.028,.014,.011,.014,7);
        d.line(0x604235,[-s*.027,y,-.029],[-s*.036,y,.018],.011,.01,7);
      }
      d.line(leather,[s*.021,-.025,.042],[-s*.024,.026,.033],.019,.015,8);
      d.line(cord,[-s*.024,.026,.033],[-s*.033,.045,.014],.015,.011,8);
      if(plated){
        d.egg(metal,s*.057,.004,-.009,.008,.04,.03,8);
        d.egg(brass,s*.064,.004,-.009,.005,.011,.011,7);
      }
      const fist=d.finish();
      limbs.push({s,thigh,shin,shoe,arm,fore,fist});
    }
    const length=lin?2.11:lu?1.42:guard?1.24:rogue?1.02:.98;
    d=build(hips,'weapon');
    const weapon=d.bone,tip=group(weapon,'edge'),base=group(weapon,'heel');
    tip.position.set(lin?0:-.124,length,0);base.position.y=lin?.31:.138;
    function sabre(d,l){
      d.line(leather,[0,-.226,0],[0,.119,0],.027,.024,9);
      for(let i=0;i<11;i++)d.loft(i%2?shade:accent,[[-.175+.023*i,.028,.028,0,0,accent,.011],[-.163+.023*i,.028,.028,0,0,undefined,.011]],9);
      d.loft(brass,[[-.261,.008,.008],[-.236,.044,.037],[-.201,.032,.031],[-.178,.031,.029,0,0,metal]],10);
      d.egg(metal,0,.117,0,.116,.024,.069);
      d.egg(brass,0,.128,0,.126,.015,.071);
      d.egg(metal,0,.139,0,.108,.013,.062);
      for(const s of sideList){
        d.ribbon(brass,[[s*.047,.138,0,.025],[s*.112,.149,0,.021],[s*.137,.185,0,.013],[s*.112,.199,0,.001]],[.43*s,.57,.46]);
        d.egg(brass,0,.115,s*.059,.037,.031,.018,9);
        d.egg(shade,0,.115,s*.076,.018,.016,.008,7);
      }
      // A gently curved single-edged sword with a recessed fuller.
      const B=(t,u,s=1)=>{
        const droop=.124*t*t*t,lancet=ease((t-.838)/.162),r=.046+.013*t*t;
        return [-droop+r*(u-lancet*(1+u)),.136+(l-.136)*t,s*.016*(1-abs(u)**1.65)*(1-lancet)];
      };
      for(let i=0;i<18;i++)for(const s of sideList){
        const t=i/18,n=(i+1)/18;
        for(const [a,b,col] of [[-1,-.35,edge],[-.35,-.25,0x536579],[-.25,.58,steel],[.58,1,white]])
          d.quad(B(t,a,s),B(t,b,s),B(n,b,s),B(n,a,s),i===0?brass:col);
        if(i>0&&i<15)d.line(0x566175,B(t,-.24,s),B(n,-.24,s),.0025,.0025,3);
      }
    }
    let fringe,off,flames;
    if(lin){
      d.line(0x763e26,[0,-.989,0],[0,1.728,0],.022,.017,12);
      d.line(0xb47446,[0,-.99,.019],[0,1.71,.016],.004,.002);
      d.line(metal,[0,-1.123,0],[0,-.862,0],.008,.026,9);
      d.line(leather,[0,-.433,0],[0,.475,0],.024,.023,10);
      for(const y of [-.989,-.877,-.435,-.381,.395,.468,1.456,1.538,1.574,1.653])d.line(brass,[0,y,0],[0,y+.025,0],.027,.026,10);
      for(let i=0;i<21;i++){
        const y=-.379+i*.036;
        d.loft(i%2?0x6e4631:cord,[[y,.025,.025,0,0,cord,-.012],[y+.008,.025,.025,0,0,undefined,-.012]],10);
      }
      d.loft(edge,[[1.59,.031,.031],[1.686,.033,.031,0,0,metal],[1.712,.039,.037,0,0,brass],[1.756,.022,.022]],12);
      d.loft(steel,[[1.754,.018,.014],[1.804,.045,.016],[1.843,.056,.017],[1.901,.051,.014],[2.043,.019,.009],[2.11,0,0,0,0,white]],4);
      for(const s of sideList){
        d.ribbon(white,[[s*.018,1.754,0,.004],[s*.056,1.843,0,.004],[s*.037,1.968,0,.002],[0,2.11,0,.0001]],[1,0,0]);
        d.ribbon(0x456679,[[0,1.748,s*.019,.007],[0,1.85,s*.018,.012],[0,1.944,s*.016,.006],[0,2.024,s*.012,.001]]);
        d.line(brass,[0,1.75,s*.024],[0,1.921,s*.018],.003,.001,4);
      }
      d.egg(0xca251c,0,1.628,0,.039,.051,.039);
      d.finish();
      d=build(weapon,'red horsehair');
      for(let i=0;i<44;i++){
        const a=TAU*i/44,x=sin(a),z=cos(a),w=.032+d.random()*.041,y=.204+d.random()*.168;
        const col=[0xd62a1f,0xa41b16,0xec472b,accent,shade][i%5];
        d.ribbon(col,[[.022*x,0,.022*z,.008],[w*x*.77,-.045,w*z*.77,.012],[w*x,-.131,w*z,.009],
          [w*x*.862,-y*.76,w*z*.94,.005],[.91*w*x+.016*sin(a*3),-y,.87*w*z,.0002]],[z,0,-x],[x,0,z],7);
      }
      fringe=d.finish();fringe.position.y=1.622;
    }else{
      sabre(d,length);d.finish();
      if(rogue||thug){
        d=build(hips,'offhand');
        if(rogue)sabre(d,.657);
        else{
          d.line(0x5d381b,[0,-.28,0],[0,.49,0],.021,.04,8);
          d.line(metal,[0,.39,0],[0,.613,0],.05,.077,8);
          for(let i=0;i<3;i++)d.line(brass,[0,.41+i*.072,0],[0,.429+i*.072,0],.063+i*.008,.065+i*.008,8);
        }
        off=d.finish();
        if(thug){
          // Soft billboarding flame: emissive core, moving wisps and warm bloom.
          const fire=new T.ShaderMaterial({
            uniforms:{clock:{value:0},weave:{value:weaveMap()}},
            transparent:true,depthWrite:false,side:T.DoubleSide,
            vertexShader:`
              varying vec2 v;
              void main(){
                v=uv;
                vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
                p.xy+=position.xy*vec2(.62,.766);
                gl_Position=projectionMatrix*p;
              }`,
            fragmentShader:`
              uniform float clock;
              uniform sampler2D weave;
              varying vec2 v;
              void main(){
                float t=clock;
                float y=(v.y-.19)*1.36;
                float noise=texture2D(weave,vec2(.246*v.x,.37*v.y-t*.59)).g-.5;
                float x=v.x-.5+(.14*sin(t*9.-v.y*7.)+.116)*y*y+noise*.21;
                float glow=clamp(1.-2.*length(v-vec2(.5,.45)),0.,1.);
                float width=.139*(1.-y)+.067*sin(4.*y)+.08*noise-.027;
                float heat=(width-abs(x))*10.-y*.4+noise*.55;
                float alpha=smoothstep(-.31,.04,heat)*smoothstep(-.06,.03,y)*(1.-smoothstep(.61,.9,y));
                vec3 orange=vec3(1.,.16,.014);
                vec3 c=mix(orange,vec3(1.,.95,.63),smoothstep(-.16,.85,heat));
                gl_FragColor=vec4(c,clamp(alpha+.37*glow*glow,0.,1.));
              }`
          });
          flames=new T.Mesh(new T.PlaneGeometry(),fire);
          flames.position.y=.836;flames.frustumCulled=false;off.add(flames);
        }
      }
    }
    // Cloth strips with traveling waves. Two rows of vertices per fold.
    const cloth=[];
    function fabric(anchor,at,h,w,color,offset,cape=false,skirt=0){
      const n=18,cols=cape?14:4,g=new T.BufferGeometry(),vs=[],cs=[],ids=[],uv=[];
      for(let i=0;i<=n;i++)for(let j=0;j<=cols;j++){
        const k=i*(cols+1)+j,c=rgb(cape&&(i===n||j===0||j===cols)?(skirt?trim:brass):color),f=(j%2?.71:1)*(i>=n?.74:1);
        vs.push(0,0,0);cs.push(c.r*f,c.g*f,c.b*f);uv.push(w*2*j/cols,h*i/n,cape?1:2);
        if(i<n&&j<cols)ids.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1);
      }
      g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.setAttribute('color',new T.Float32BufferAttribute(cs,3));
      g.setAttribute('craft',new T.Float32BufferAttribute(uv,3));g.setIndex(ids);
      const m=new T.Mesh(g,material);m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.position.set(...at);anchor.add(m);
      const hem=skirt!==0,scarf=!cape&&anchor===chest;
      cloth.push((time,wind,sx,sz,fall)=>{
        const p=g.attributes.position;
        const air=sat(.65*wind+.41*sz+.26*abs(sx));
        const vertical=up.clone().applyQuaternion(hips.quaternion.clone().invert());
        let floor=hips.position.y;
        if(anchor===chest){
          floor+=vertical.dot(chest.position);
          vertical.applyQuaternion(chest.quaternion.clone().invert());
        }
        floor+=vertical.dot(m.position);
        let cx=0,cy=0,cz=0;
        for(let i=0;i<=n;i++){
          const a=cape&&i===n-1?.975:i/n,tau=time*(3.64+wind*2.68)+offset*1.92-a*7;
          const edgeFrag=a*a*a;
          if(i>0){
            // Integrate unit-length links rather than stretching a flat plane.
            const speed=scarf?1:hem?.24:.56;
            let dx=sx*speed*(.48+.77*a)+(cape?.028:.135)*offset+(.063+.086*speed)*a*sin(tau);
            let dz=skirt===1?.304+.177*wind+.108*cos(tau):-((scarf?.376:.208)+speed*(sz+.415*wind)+.125*a*cos(tau));
            let dy=-(1-(cape?.45:.718)*air)+.154*a*cos(tau+.8);
            if(scarf&&a<.38)dz-=.14;
            if(hem){dy=-1+.28*air;dx*=.66}
            const len=h*(cape&&i===n?.025:cape&&i===n-1?2/n-.025:1/n)/sqrt(dx*dx+dy*dy+dz*dz);
            cx+=len*dx;cy+=len*dy;cz+=len*dz;
          }
          for(let j=0;j<=cols;j++){
            const b=cape&&j===1?-.962:cape&&j===cols-1?.962:2*j/cols-1;
            const fold=sin(b*15.71+sin(tau)*.19)*.013;
            const span=w*b*(cape?.771+a*.827:1-.283*a);
            const split=scarf&&i===n?.048*(1-abs(b)):.012*a*sin(b*11+offset);
            const twist=(.52+.46*a)*sin(tau*.722+offset);
            const px=cx+span*(cape?1:cos(twist));
            const py=cy+split+edgeFrag*(cape?.062:.017)*abs(b)+.015*a*cos(tau+b*3);
            const z=cz+(cape?fold:span*sin(twist))+.021*edgeFrag*sin(tau+b*7)+(cape?.067*b*b:0);
            const gap=max(0,.027-floor-px*vertical.x-py*vertical.y-z*vertical.z);
            p.setXYZ(i*(cols+1)+j,px+vertical.x*gap,py+vertical.y*gap,z+vertical.z*gap-gap*.62*(1-fall));
          }
        }
        p.needsUpdate=true;g.computeVertexNormals();
      });
    }
    if(lin){
      fabric(chest,[-.092,.456,-.2],1.012,.056,0xd43027,-1.22);
      fabric(chest,[-.061,.467,-.201],.748,.064,0xad2221,.32);
    }
    if(plated){
      fabric(hips,[0,.033,.153],lin?.565:.45,.093,fold,.12,true,1);
      fabric(hips,[0,.035,-.151],lin?.664:.5,.183,fold,-.12,true,-1);
    }
    if(lu)fabric(chest,[0,.411,-.132],1.164,.327,0x741923,.31,true);
    if(lin||lu||guard)fabric(hips,[-.112,.071,-.124],.628,.054,accent,-.74);
    // Bone direction is -Y. Solve to the planted foot or to the weapon grip.
    const axis=V(),elbow=V(),delta=V();
    function aim(bone,p,q,l){
      bone.position.copy(p);
      delta.subVectors(q,p);
      bone.scale.y=delta.length()/l;
      bone.quaternion.setFromUnitVectors(down,delta.normalize());
    }
    function reach(upper,lower,a,b,pole,l1,l2){
      axis.subVectors(b,a);
      const length=max(.001,axis.length()),d=min(l1+l2-.0001,max(abs(l1-l2)+.001,length));
      axis.normalize();
      const offset=(l1*l1-l2*l2+d*d)/(2*d),bend=sqrt(max(0,l1*l1-offset*offset));
      pole.addScaledVector(axis,-pole.dot(axis)).normalize();
      elbow.copy(a).addScaledVector(axis,offset*length/d).addScaledVector(pole,bend);
      aim(upper,a,elbow,l1);aim(lower,elbow,b,l2);
    }
    // Time, pelvis height, lean, twist, weapon XYZ, yaw, elevation, roll,
    // footwork yaw, stance spread. Smooth tangents preserve speed through contact.
    function sample(keys,t){
      let k=0;
      while(k<keys.length-2&&keys[k+1][0]<t)k++;
      const a=keys[k],b=keys[k+1],u=keys[max(0,k-1)],v=keys[min(keys.length-1,k+2)];
      const h=b[0]-a[0],x=sat((t-a[0])/h),e=ease(x),out=[];
      for(let i=1;i<a.length;i++){
        const da=k===0?0:(b[i]-u[i])/(b[0]-u[0]);
        const db=k===keys.length-2?0:(v[i]-a[i])/(v[0]-a[0]);
        out.push(mix(a[i],b[i],e)+h*x*(1-x)*((1-x)*da-x*db));
      }
      return out;
    }
    let previous,from,stamp=-1,lastAction='',lastCombo=-1;
    let lateral=0,forward=1,clothX=0,clothZ=0,prevYaw=0,prevWe=0,prevWy=0,fringeY=0,fringeX=0,press=0,release=0;
    function pose({time=0,run=0,phase=0,action='idle',t=0,combo=0,side=1,runAngle=0,dt=0}={}){
      t=sat(t);run=sat(run);
      const delta=max(0,min(.066,dt)),steer=delta>0?1-Math.exp(-delta*24):1;
      lateral=mix(lateral,sin(runAngle),steer);forward=mix(forward,cos(runAngle),steer);
      const breath=sin(time*2.54),stride=sin(phase)*run*(.82+.18*forward),load=max(0,sin(PI*t));
      const travel=action==='idle'||action==='guard'?run:run*ease(1-t/.285);
      const across=lateral*travel,backPedal=max(0,-forward)*travel;
      let wind=run,tilt=0,fall=0,tuck=0,bodyRoll=0,hand=0,lower=0;
      const h0=.865+.006*breath+travel*(-.077-.034*cos(phase*2));
      const idle=[0,h0,.091+travel*(.125+.115*forward)-.056*backPedal,(lin?-.51:.22)-.171*stride+.232*across,
        (lin?-.269:-.382)+.045*stride,(lin?.309:.245)+.016*breath+.041*stride,
        lin?.282+.067*stride:.243+stride*.133,lin?.598-.387*run+.08*stride:-.318-.091*stride,lin?.401-.521*run+.025*breath:.269-.7*run+.056*breath,lin?.3:1.31,0,1];
      const end=[1,...idle.slice(1)],stand=[1,.771,.193,lin?-.57:.048,lin?-.125:-.195,.443,.482,1.284,1.078,.316,0,1.34];
      let keys=[idle,end];
      if(action==='light'||action==='heavy'||action==='skill'||action==='finisher')wind=max(wind,load);
      switch(action){
        case 'light':
          if(combo%3===0)keys=[idle,
            [.204,.783,.14,-.79,-.354,.306,.197,-1.225,.37,.61,-.26,1.3],
            [.334,.79,.16,-.463,-.319,.364,.347,-.955,.263,.487,-.11,1.33],
            [.44,.753,.26,-.276,-.088,.365,.504,.055,.032,.354,.012,1.44],
            [.601,.727,.315,.392,.167,.333,.469,1.27,-.161,.187,.317,1.46],
            [.74,.757,.195,.477,.174,.265,.385,1.521,-.146,.372,.346,1.29],end];
          else if(combo%3===1)keys=[idle,
            [.188,.726,.26,.479,.215,.259,.271,1.815,-.206,.079,.339,1.438],
            [.307,.711,.264,.387,.245,.24,.409,1.477,-.195,.188,.296,1.5],
            [.44,.819,.232,-.368,-.203,.354,.514,.103,.139,.982,.007,1.371],
            [.59,.861,.05,-.752,-.322,.521,.363,-1.073,.576,1.382,-.221,1.198],
            [.73,.857,.016,-.71,-.373,.543,.29,-1.264,.733,1.348,-.236,1.152],end];
          else keys=[idle,
            [.21,.697,.115,-.702,-.372,.395,.068,.162,.372,.236,-.156,1.51],
            [.327,.718,.167,-.637,-.331,.427,.125,.113,.231,.33,-.087,1.53],
            [.44,.709,.416,-.531,-.151,.381,.571,.064,.009,.841,.026,1.642],
            [.547,.694,.437,-.503,-.122,.379,.577,.04,-.031,.778,.029,1.672],
            [.769,.754,.253,-.602,-.291,.356,.169,.151,.095,.386,.016,1.39],end];
          break;
        case 'heavy':
          keys=[idle,
            [.192,.77,.164,-.742,-.347,.413,.171,-.413,1.107,.708,-.233,1.348],
            [.382,.876,-.126,-.581,-.368,.769,.182,-.31,2.345,.082,-.165,1.073],
            [.467,.875,-.099,-.508,-.29,.764,.251,.135,1.937,.216,-.089,1.109],
            [.56,.707,.394,-.442,-.205,.425,.538,.087,.042,.405,-.022,1.6],
            [.641,.654,.526,-.373,-.18,.205,.48,.166,-.377,.422,.023,1.78],
            [.781,.681,.409,-.457,-.209,.214,.419,.235,-.317,.463,.049,1.638],end];
          break;
        case 'skill':
          // Two full rotations around the character's vertical axis.
          end[10]=2*TAU;
          keys=[idle,
            [.151,.672,.236,-.52,-.282,.289,.277,-.338,.128,.2,-1.52,1.62],
            [.239,.731,.328,-.502,-.321,.293,.327,-.214,.079,.4,-1.46,1.376],
            [.35,.765,.323,-.362,-.208,.336,.466,.166,.025,.37,-.08,1.26],
            [.5,.853,.013,-.451,-.17,.325,.449,.185,-.071,.62,PI-.15,.685],
            [.65,.714,.376,-.417,-.201,.37,.476,.165,.085,.16,TAU-.06,1.474],
            [.792,.743,.335,-.422,-.25,.436,.389,.322,.258,.165,TAU+3.174,1.19],
            [.928,.803,.153,-.469,-.24,.341,.315,.455,.493,.173,TAU*2-.376,1.168],end];
          break;
        case 'finisher':
          keys=[idle,
            [.157,.801,.12,-.525,-.322,.363,.291,-.616,.995,.123,-.67,1.323],
            [.303,.726,.18,-.713,-.385,.521,.158,.069,.68,.472,-.129,1.48],
            [.447,.672,.08,-.816,-.381,.442,.031,.201,.06,.188,-.071,1.67],
            [.54,.663,.492,-.632,-.094,.303,.608,.017,.016,1.062,.019,1.8],
            [.697,.693,.413,-.584,-.127,.354,.565,.087,.074,1.309,.022,1.742],
            [.788,.761,.17,-.658,-.328,.353,.136,.142,.282,.451,.114,1.462],end];
          break;
        case 'guard':
          keys=[stand,stand]; keys[0]=[0,...stand.slice(1)];
          break;
        case 'parry':
          keys=[idle,[.167,...stand.slice(1)],[.476,.741,.211,-.63,-.271,.482,.498,1.118,.316,-.147,.179,1.434],end];
          wind=max(wind,.711*load);break;
        case 'hurt':
          keys=[idle,[.179,.779,-.311,.364,-.302,.539,.369,-.632,.172,.312,-.12,1.39],
            [.422,.702,-.239,.442,-.316,.405,.349,-.912,-.168,.314,-.18,1.482],end];
          bodyRoll=.231*side*load;tilt=-.35*load;break;
        case 'stunned':
          keys=[[0,.652,.718,.25,-.352,.107,.214,-.295,-.68,.691,.067,1.47],
            [1,.643,.681,.184,-.322,.095,.184,-.273,-.68,.472,.061,1.47]];
          tilt=.31;lower=1;break;
        case 'dodge':
          tuck=load;
          wind=max(wind,load);
          keys=[idle,[.18,.627,.405,-.31,-.296,.252,.264,.184,.022,.241,.055*side,1.21],
            [.344,.504,.712,-.239,-.397,.165,.219,.504,-.172,.417,-.21*side,1.33],
            [.563,.475,.748,-.384,-.382,.159,.311,.541,-.109,.403,-.34*side,1.51],
            [.752,.58,.532,-.457,-.318,.255,.282,.521,-.049,.174,-.118*side,1.35],end];
          bodyRoll=-.512*side*load;tilt=-.208*load;break;
        case 'heal':
          hand=ease(t/.34)*ease((1-t)/.278);tilt=-.421*hand;
          keys=[idle,[.336,.884,-.067,-.096,-.382,.172,.212,-.164,.96,.36,-.061,1.149],
            [.727,.884,-.083,-.118,-.366,.167,.213,-.169,.997,.18,-.046,1.149],end];
          break;
        case 'dead':
          fall=ease((t-.072)/.783);
          keys=[idle,[.221,.672,-.24,.329,-.354,.278,.325,-.605,.024,.184,.326,1.579],
            [1,.633,.071,.226,-.576,.056,.008,-1.547,-.179,.289,.421,.981]];
          lower=1;break;
        case 'roar':
          keys=[idle,[.297,.737,.378,-.199,-.031,.388,.438,.74,1.69,.21,-.24,1.37],
            [.518,.89,-.292,-.067,-.729,.78,.137,-1.71,.693,.363,.098,1.08],
            [.789,.876,-.208,.027,-.71,.713,.14,-1.65,.432,.584,.157,1.068],end];
          lower=-load;tilt=-.189*load;break;
        case 'thrust':
          keys=[idle,
            [.265,.767,.145,-.43,-.402,.418,.036,.184,.244,1.281,-.287,1.392],
            [.458,.709,.015,-.69,-.461,.509,-.021,.24,.045,1.137,-.241,1.51],
            [.514,.713,.041,-.587,-.454,.495,.013,.238,.028,1.214,-.218,1.591],
            [.60,.738,.372,.485,-.116,.401,.871,.06,-.054,1.354,.016,1.6],
            [.683,.711,.414,.491,-.127,.39,.875,.048,-.069,1.315,.008,1.62],
            [.783,.746,.335,.375,-.25,.303,.663,-.119,-.176,1.451,.027,1.454],end];
          break;
        case 'sweep':
          keys=[idle,
            [.244,.793,.026,-.533,-.615,.53,-.064,-1.913,.379,.097,-.336,1.319],
            [.462,.729,.118,-.743,-.568,.602,-.212,-2.064,.276,.12,-.526,1.529],
            [.542,.736,.182,-.349,-.669,.515,.322,-1.067,.124,.042,-.272,1.573],
            [.60,.726,.295,.372,-.114,.436,.788,.049,-.034,.129,-.016,1.611],
            [.699,.721,.253,.903,.489,.333,.629,1.416,-.191,.251,.398,1.582],
            [.801,.758,.22,.735,.397,.287,.462,1.52,-.249,.263,.423,1.47],end];
          wind=max(wind,load*.8);break;
        case 'slam':
          keys=[idle,
            [.214,.798,.138,-.487,-.531,.68,.193,-.943,1.056,1.526,-.301,1.287],
            [.37,.896,-.214,-.42,-.232,1.034,.104,-.073,2.269,1.47,-.134,1],
            [.502,.89,-.206,-.409,-.239,1.047,.114,.029,2.163,1.486,-.147,1.04],
            [.562,.806,.016,.112,-.194,.872,.585,.116,1.147,1.43,-.086,1.277],
            [.60,.706,.408,.399,-.113,.468,.804,.094,-.128,1.561,.006,1.617],
            [.683,.632,.642,.536,-.131,.085,.663,.18,-.554,1.448,.038,1.781],
            [.806,.657,.59,.397,-.196,.14,.593,.197,-.496,1.374,.043,1.685],end];
          break;
      }
      // A cancelled attack should flow from its last pose into the next move.
      const values=sample(keys,t);
      if(action!==lastAction||combo!==lastCombo){
        lastAction=action;lastCombo=combo;stamp=time;
        from=t<.125?previous:null;
      }
      if(from){
        const blend=ease(max((time-stamp)/.078,t/.172));
        for(let i=0;i<values.length;i++){
          const diff=values[i]-from[i];
          values[i]=from[i]+blend*(i===9?Math.atan2(sin(diff),cos(diff)):diff);
        }
        if(blend>=1)from=null;
      }
      previous=values;
      const [height,lean,yaw,x,y,z,wy,we,wr,spin,spread]=values;
      // Plant the lead foot before contact, transfer weight through the hips,
      // then roll onto the back foot during recovery.
      const impact=action==='light'?.44:action==='heavy'?.56:action==='finisher'?.54:
        action==='slam'||action==='sweep'||action==='thrust'?.60:0;
      const power=action==='light'?(combo===2?1.11:.69):action==='sweep'?.66:1;
      const transfer=impact?power*(1.39*ease((t-impact+.143)/.137)*ease((.96-t)/(.88-impact))-.39*ease(t/.17)*ease((.96-t)/.29)):0;
      press=mix(press,transfer,delta>0?1-Math.exp(-delta*45):1);
      const lunge=max(press,0),recoil=max(-press,0),duck=side*tuck;
      const bodyX=.029*stride+.034*across+.123*duck+.046*press,bodyZ=.113*press-.043*tuck;
      const roll=bodyRoll-.159*across;
      turn.rotation.y=spin;
      hips.position.set(bodyX,height*(1-fall)+.186*fall,bodyZ-.121*fall);
      hips.rotation.set(-PI*.493*fall,0,roll*.085,'YXZ');
      chest.rotation.set(lean+.074*press,yaw-.093*press,roll+.041*stride,'YXZ');
      head.rotation.set(tilt-.453*lean+.018*breath,-yaw*.811-.169*across,-.342*roll,'YXZ');
      const shaftClearance=lin&&action!=='dead'?ease(1-abs(wy)/.63)*ease(1-abs(we)/1.22):0;
      const clear=shaftClearance*max(0,.245+.125*max(0,-sin(yaw)*sin(lean))+.04*lunge+x);
      weapon.position.set(x-clear+.045*across,y,z);
      weapon.rotation.set(PI/2-we,wy+.48*clear,0,'YXZ');
      weapon.rotateY(wr);
      if(gourd){
        gourd.position.set(mix(.228,.01,hand)+.23*sin(PI*hand),mix(.074,.661,hand),mix(-.111,.124,hand)+.132*sin(PI*hand));
        gourd.rotation.x=-2.04*hand-.19*stride;
        gourd.rotation.z=.104+.14*stride-.31*across;
      }
      const facing=root.rotation.y+spin+yaw;
      const pivot=delta>0?Math.atan2(sin(facing-prevYaw),cos(facing-prevYaw))/delta:0;
      const lag=delta>0?1-Math.exp(-delta*8.3):1;
      // The wind is fixed in world space. Turning and sidestepping add a
      // short inertial wake, most visible at the end of the red silk scarf.
      const gust=.286+.096*sin(time*2.73)+.07*sin(time*3.41);
      const sx=gust*(-cos(facing)-.3*sin(facing))-.68*travel*sin(runAngle-yaw)
                  +.33*Math.tanh(pivot*.09)-.412*duck;
      const sz=.126+gust*(sin(facing)-.3*cos(facing))+.635*travel*cos(runAngle-yaw)+.45*lunge+.26*tuck;
      clothX=mix(clothX,sx,lag);clothZ=mix(clothZ,max(.037,sz),lag);prevYaw=facing;
      if(fringe){
        const vx=delta>0?(we-prevWe)/delta:0,vy=delta>0?(wy-prevWy)/delta:0;
        fringeX=mix(fringeX,Math.tanh(vx*.089),lag);
        fringeY=mix(fringeY,Math.tanh(vy*.089),lag);
        const gravity=V(0,-1,0).applyQuaternion(weapon.quaternion.clone().invert());
        const horsehair=V(.88*gravity.x-.48*fringeY+.07*sin(7*time),-.61+.28*gravity.y,.91*gravity.z-.424*fringeX+.08*cos(time*8));
        fringe.quaternion.setFromUnitVectors(down,horsehair.normalize());
        prevWe=we;prevWy=wy;
      }
      const dir=V(0,1,0).applyQuaternion(weapon.quaternion);
      const loosening=action==='dead'?ease(t/.34):action==='stunned'?1:action==='hurt'?ease(t/.17)*ease((1-t)/.42):0;
      release=mix(release,loosening,delta>0?1-Math.exp(-delta*29):1);
      // The forward palm slides on a thrust. Solve the interval of the
      // shaft within arm's reach, rather than stretching a forearm.
      let guide=.267;
      if(lin){
        const socket=V(.215,.41,.005).applyQuaternion(chest.quaternion).add(chest.position);
        const toward=socket.clone().sub(weapon.position),along=toward.dot(dir);
        const half=sqrt(max(0,.646*.646-toward.lengthSq()+along*along));
        guide=max(.085,min(.267,along+half));
        const correction=toward.addScaledVector(dir,-guide);
        const reach=correction.length();
        if(reach>.65)weapon.position.addScaledVector(correction,(reach-.65)*(1-release)/reach);
      }
      for(const {s,thigh,shin,shoe,arm,fore,fist} of limbs){
        // Alternating stance and swing. Only a swinging foot is lifted.
        // Its support partner slides backwards in local space at a nearly
        // constant speed, including when the upper body is locked on target.
        const step=(1-fall)*travel;
        const q=((phase/TAU+(s<0?.5:0))%1+1)%1;
        const air=(q+.318)%1/.636;
        const arc=air<=1?sin(air*PI):0;
        const travelZ=air<=1?-.389*cos(air*PI):.389*(1-2*(q-.318)/.364);
        const lift=.182*arc*arc*step*(1-.31*abs(across));
        const slide=travelZ*step;
        const rise=arc*step*(.33-.33*forward*travelZ/.389);
        const heel=s<0?.535*lunge:.212*recoil;
        const dodgeLift=(s===side?max(0,sin(min(1,t/.51)*PI)):max(0,sin(max(0,(t-.41)/.59)*PI)))*tuck;
        const pitch=rise+heel+.281*dodgeLift;
        const support=.084*cos(pitch)+max(.21*sin(pitch),-.075*sin(pitch));
        const strideX=s*(.149*spread-.049*step+.074*abs(across))+.516*lateral*slide;
        const strideZ=s*.183*spread*(1-step)*(1-fall)+s*.122*abs(across)+forward*slide;
        const footX=strideX-bodyX+s*.097*tuck+.099*duck;
        const footZ=strideZ-bodyZ+(s>0?.126:-.047)*lunge-.036*recoil*s;
        const ankle=V(footX,support-height+lift+.072*dodgeLift-footX*roll*.085,footZ);
        reach(thigh,shin,V(s*.098,.005,0),ankle,V(s*(.31+.293*tuck)+.387*across,0,1),.425,.409);
        shoe.position.copy(ankle);
        shoe.rotation.set(pitch, s*(.231-.136*step)+.41*across+(s<0?-.226:.108)*lunge+.37*duck,0,'YXZ');
        const shoulder=V(s*.215,.41,.005).applyQuaternion(chest.quaternion).add(chest.position);
        const grip=weapon.position.clone();
        if(lin){
          grip.addScaledVector(dir,s>0?guide:-.267);
          if(s>0&&hand>0)grip.lerp(gourd.position.clone().add(V(.02,.02,.091)),ease(hand*2.25));
          if(s>0&&release>0)grip.lerp(shoulder.clone().add(V(.19,-.53,.12)),release);
        }else if(s>0){
          grip.set(.36-.142*stride,.263+.08*cos(phase)*run,.316-.181*stride);
          if(lu||guard){
            const help=action==='slam'?ease(t/.25)*ease((1-t)/.18):0;
            grip.lerp(weapon.position.clone().addScaledVector(dir,-.122),help);
          }
          grip.x+=abs(lower)*.154;grip.y-=lower*.341;grip.z-=abs(lower)*.211;
          if(off){
            off.position.copy(grip);
            off.rotation.set(rogue?.91+.23*stride:.239+.14*stride,rogue?.442:1.021,.033*cos(time*2),'YXZ');
          }
        }
        const handReach=grip.distanceTo(shoulder);
        if(handReach>.668)grip.lerp(shoulder,1-.668/handReach);
        reach(arm,fore,shoulder,grip,V(s*.681,-.894,-.511),.324,.331);
        fist.position.copy(grip);
        if(lin||s<0||action==='slam')fist.quaternion.copy(weapon.quaternion);
        else if(off)fist.quaternion.copy(off.quaternion);
        else fist.quaternion.copy(fore.quaternion);
        if(lin&&s>0&&hand>0)fist.quaternion.slerp(gourd.quaternion,hand);
        if(lin&&s>0&&release>0)fist.quaternion.slerp(fore.quaternion,release);
      }
      if(flames)flames.material.uniforms.clock.value=time;
      for(const wave of cloth)wave(time,wind,clothX,clothZ,fall);
    }
    pose();
    return {root,tip,base,pose};
  }
  window.makeActor=makeActor;
})();
