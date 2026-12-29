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
  // A custom loft is used for cloth folds, overlapping plates and blades.
  // A section gives height, two half-widths and optional offsets, tint, drop.
  function part(parent,material,name){
    const bone=group(parent,name), vertices=[], colors=[];
    let seed=14893;
    function random(){return (seed=(seed*16807)%2147483647)/2147483647}
    function tri(a,b,c,color,k=1){
      const hue=rgb(color),m=k*(.965+.07*random());
      for(const p of [a,b,c]){
        vertices.push(p[0],p[1],p[2]);colors.push(hue.r*m,hue.g*m,hue.b*m);
      }
    }
    function quad(a,b,c,d,color,k){tri(a,b,c,color,k);tri(a,c,d,color,k)}
    function loft(color,rings,n=12,wrinkle=0,phase=0){
      let last;
      const w=Array.from({length:n},(_,i)=>1+wrinkle*((i%2?1:-1)+random()*.55));
      for(const [y,xr,zr,x=0,z=0,col=color,drop=0] of rings){
        const row=w.map((wr,i)=>{
          const a=phase+TAU*i/n, u=sin(a)*wr,v=cos(a)*wr;
          return [x+xr*u,y+v*drop,z+zr*v];
        });
        if(last)for(let i=0;i<n;i++){
          const j=(i+1)%n;
          quad(last[i],last[j],row[j],row[i],col,.92+random()*.14);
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
    function finish(){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      geo.computeVertexNormals(); geo.computeBoundingSphere();
      const m=new T.Mesh(geo,material);m.name=name;m.castShadow=m.receiveShadow=true;
      bone.add(m);return bone;
    }
    return {bone,tri,quad,loft,egg,line,finish,random};
  }
  function makeActor(kind){
    const lin=kind==='lin',lu=kind==='lu',guard=kind==='guard',rogue=kind==='rogue',thug=kind==='thug';
    const plated=lu||guard||lin;
    const main=lin?0x254962:lu?0x8d2529:guard?0x434642:rogue?0x68534a:0x39383b;
    const fold=lin?0x162c41:lu?0x4c1720:guard?0x303330:rogue?0x41373b:0x22222b;
    const trim=lin?0x86a4ac:lu?0xffc974:guard?0xb79b64:rogue?0xc3a073:0x7c6b60;
    const accent=lin?0xcc3025:lu?0xbc3a2b:guard?0xc48837:rogue?0x743234:0x733127;
    const shade=lin?0x71161b:lu?0x59151c:guard?0x764221:rogue?0x46252c:0x452322;
    const metal=lu?0x3b3132:0x303c46,edge=lu?0xc58b44:0x73818a,brass=lu?0xf1b752:0xc09152;
    const wool=0xd1c7ad,skin=rogue?0xbc8566:0xc78f6e,skin2=0x90614c,hair=0x1a181d;
    const ebony=0x181b20,leather=0x452d25,cord=0x825039,steel=0xbfd2d8,white=0xe4ebeb;
    const material=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x242426,shininess:16});
    const root=group(null,kind), turn=group(root,'turn'),hips=group(turn,'pelvis');
    root.scale.setScalar(lu?1.09:guard?1.02:rogue?.97:thug?.99:1);
    const build=(p,n)=>part(p,material,n),sideList=[-1,1];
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

    // Quilted coat, cross collar, lamellar corslet, and the shoulder mantle.
    d=build(hips,'coat');
    const chest=d.bone;
    d.loft(main,[[0,.157,.114],[.088,.159,.118],[.214,.174,.136],[.332,.217,.145],[.418,.223,.127],[.47,.16,.112],[.51,.072,.076]],20,.038);
    d.loft(skin2,[[.423,.082,.085],[.592,.079,.079]],10);
    for(const s of sideList){
      d.quad([s*.069,.495,.066],[s*.134,.464,.101],[-s*.048,.266,.148],[-s*.085,.307,.14],s===1?fold:main);
      d.line(wool,[s*.077,.498,.079],[-s*.075,.296,.148],.013);
    }
    if(plated){
      for(let i=0;i<4;i++){
        const h=.025+i*.078,w=.186+i*.014,z=.154+i*.003;
        d.loft(metal,[[h,w,z],[h+.012,w+.002,z+.002,0,0,i%2?edge:brass],[h+.092,w-.013,z-.019]],18);
        for(let j=0;j<18;j++){
          const a=(j+.5)*TAU/18,x=sin(a),b=cos(a);
          d.line(i===3?brass:edge,[x*w,h+.012,z*b],[x*(w-.01),h+.073,(z-.011)*b],.003,.003,3);
          if(j%2===i%2)d.egg(brass,x*w,h+.024,b*z,.006,.006,.006,4);
        }
      }
      for(const s of sideList){
        d.line(leather,[s*.156,.447,.087],[s*.127,.316,.148],.028);
        d.egg(brass,s*.128,.321,.151,.025,.025,.012);
        d.line(cord,[s*.176,.436,-.09],[-s*.115,.063,-.145],.022);
      }
      d.egg(brass,0,.29,.163,lu?.109:.075,lu?.109:.075,.026,12);
      d.egg(metal,0,.29,.176,lu?.098:.065,lu?.098:.065,.025,12);
      for(const s of sideList)for(const k of sideList){
        d.line(brass,[s*.05,.29,.199],[0,.29+k*.055,.199],.006);
        if(lu)d.line(brass,[s*.075,.29,.192],[s*.044,.29+k*.065,.192],.008);
      }
      d.egg(accent,0,.29,.2,.02,.024,.01,7);
    } else {
      for(const s of sideList) {
        d.line(leather,[.155,.458,.076*s],[-.144,.053,.125*s],.034);
        d.line(cord,[.148,.427,.092*s],[-.108,.055,.133*s],.012);
        d.egg(brass,.015,.269,.132*s,.023,.026,.018);
      }
    }
    if(lin){
      // Snow-caught straw fibres drape over the shoulder blades.
      const straws=[0x6e543d,0x8c7053,0xaa8655,0x897054,0xbaa481];
      for(let tier=0;tier<3;tier++)for(let i=0;i<56;i++){
        const a=1.25+3.8*i/55,c=cos(a),s=sin(a),back=max(0,-c),r=d.random();
        const y=.301+.05*tier-.12*back-.09*r;
        const w=.302-.009*tier,z=.186+.013*tier;
        const p=[s*.116,.484+r*.006,c*.101],q=[s*w,.382+.03*tier,c*z],end=[s*w*1.02,y+.078*tier,c*(z+.038)];
        d.line(straws[i%5],p,q,.011,.018,4);
        d.line(straws[(i+tier)%5],q,end,.019,.004,4);
        if(tier===2&&r>.25)d.line(r>.62?0xc4cdd1:0x98abb6,[s*.169,.482,c*.132],[s*(w-.04*r),.462-.02*r,c*z],.015,.014,4);
      }
    }
    d.loft(shade,[[.381,.224,.165,0,0,shade,-.027],[.429,.227,.164],[.486,.151,.125,0,0,accent,.009],[.518,.123,.107]],18,.038);
    d.loft(accent,[[.441,.183,.15,0,.007,accent,.025],[.493,.155,.129,0,.008,accent,.019],[.524,.13,.112,0,0,shade,.011]],16,.045);
    d.loft(accent,[[.462,.146,.126],[.503,.154,.126,0,0,shade,-.01],[.561,.112,.107,0,0,accent,-.03]],16,.021);
    if(lin||lu)d.egg(accent,-.078,.466,-.153,.082,.057,.063);
    d.finish();
    chest.position.y=.101;

    d=build(chest,'head');
    const head=d.bone;head.position.y=.506;
    d.loft(skin,[[.015,.035,.038,0,.053],[.049,.078,.074,0,.037],[.114,.103,.099,0,.023],[.195,.104,.106,0,.013],[.258,.086,.084],[.302,.01,.01]],12);
    d.egg(hair,0,.168,-.054,.109,.127,.087,10);
    d.egg(hair,0,.24,0,.115,.084,.123,12);
    d.line(skin,[0,.138,.116],[0,.091,.143],.009,.019);
    d.line(skin2,[-.026,.058,.109],[.026,.058,.109],.004);
    for(const s of sideList){
      d.egg(skin2,.1*s,.103,.001,.016,.035,.02,6);
      d.line(hair,[s*.091,.211,.07],[s*.096,.077,.038],.021,.01);
      d.line(hair,[s*.011,.144,.125],[s*.08,.164,.092],.009,.013);
      d.line(ebony,[s*.017,.13,.124],[s*.069,.138,.103],.005,.006);
      d.line(0xe4c192,[s*.021,.131,.127],[s*.033,.132,.124],.0035);
      if(!thug)d.line(hair,[0,.077,.125],[s*.048,.045,.107],.008,.011);
    }
    if(!thug)d.loft(hair,[[rogue?-.006:-.034,.011,.01,0,.12],[.034,.055,.034,0,.082],[.051,.07,.035,0,.062]],10,.055);
    if(lin){
      d.loft(ebony,[[.161,.109,.118,0,.013],[.219,.117,.121,0,.011],[.25,.094,.105]],14);
      // Woven conical hat. Uneven snow line and ribs visible from behind.
      d.loft(0x86623e,[[.194,0,0],[.17,.405,.405,0,0,0x594332],[.18,.414,.414,0,0,0x392b26],[.19,.41,.41,0,0,0xb08751],[.324,.16,.16,0,0,0x86663f],[.404,.048,.048],[.407,.002,.002]],48);
      for(let i=0;i<48;i++){
        const a=i*TAU/48,x=sin(a),z=cos(a);
        d.line(i%2?0x5d4430:0xb49361,[x*.41,.19,z*.41],[x*.062,.389,z*.062],.004,.003,4);
        const pt=(a,r)=>[sin(a)*r,.424-r*.555,cos(a)*r],r=.24+d.random()*.15,r2=.25+d.random()*.13;
        d.quad(pt(a,r),pt(a+.14,r2),pt(a+.14,.057),pt(a,.057),i%3?0xc4ced0:0xd9dee0);
      }
      d.loft(0x6e5139,[[.39,.075,.075],[.414,.063,.063],[.423,.025,.025,0,0,white],[.424,0,0]],16);
      for(const s of sideList)d.line(leather,[s*.16,.229,.013],[s*.053,.018,.086],.006);
    }else if(lu||guard){
      d.loft(metal,[[.162,.132,.15],[.18,.141,.153,0,.006,brass],[.208,.128,.14],[.281,.112,.115],[.346,.054,.055],[.36,.001,.001]],16);
      for(let i=0;i<8;i++){
        const a=i*TAU/8;
        d.line(edge,[sin(a)*.13,.185,cos(a)*.142],[sin(a)*.103,.293,cos(a)*.112],.008);
        d.line(edge,[sin(a)*.103,.293,cos(a)*.112],[0,.36,0],.008);
      }
      for(const s of sideList){
        d.line(metal,[s*.112,.181,-.046],[s*.147,.009,-.083],.065,.069,6);
        d.line(edge,[s*.141,.161,.016],[s*.179,.005,-.017],.01);
        if(lu){
          d.tri([s*.09,.18,.078],[s*.122,.29,-.02],[s*.26,.375,-.19],brass);
          d.line(brass,[s*.094,.184,.08],[s*.247,.36,-.18],.012,.006);
          d.egg(brass,s*.115,.215,.052,.027,.047,.038);
        }
      }
      d.egg(brass,0,.196,.143,.031,.042,.019);
      d.egg(brass,0,.361,0,.043,.043,.043);
      if(lu)for(let i=0;i<13;i++){
        const x=(i-6)*.004,r=d.random(),col=i%2?accent:0x8c1d24;
        d.line(col,[x,.38,0],[x*1.5,.47+r*.093,-.116],.013,.024);
        d.line(col,[x*1.5,.47+r*.093,-.116],[x*2,.31+r*.15,-.338],.026,.004);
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
      const hem=lin?-.52:lu?-.456:-.354;
      d.loft(main,[[hem,.139,.183,s*.024,-.033,main,.038],[hem+.018,.149,.189,s*.023,-.032,fold,.038],[hem+.034,.145,.185,s*.024,-.032,trim,.038],[-.172,.141,.167,s*.009,-.007],[-.049,.121,.155],[.035,.096,.125]],16,.052);
      if(plated){
        for(let j=0;j<4;j++){
          const y=-.068-.083*j,w=.14+.008*j;
          const p=(angle,t)=>[s*(.018+(w-.012*t)*cos(angle)),y+t*.093,.202*sin(angle)];
          for(let k=-2;k<2;k++){
            const a=k*.43,b=a+.434;
            d.quad(p(a,0),p(b,0),p(b,1),p(a,1),k%2===0?metal:fold);
            d.line(j===3?brass:edge,p(a,.023),p(b,.023),.005,.005,4);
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
      d.loft(main,[[-.36,.066,.079],[-.314,.101,.105],[-.239,.114,.106],[-.115,.094,.092],[.01,.111,.103],[.09,.045,.059],[.098,0,0]],14,.05);
      d.loft(trim,[[-.303,.105,.108],[-.291,.109,.111]],14,.041);
      if(plated){
        for(let j=0;j<3;j++){
          const y=-.199+j*.076,w=(lu?.161:.127)+.004*j;
          d.loft(lu?metal:fold,[[y,w,.134,s*.018,0,metal],[y+.015,w,.136,s*.018,0,j===0?brass:edge],[y+.109,w-.043,.091,s*.009]],14);
          for(let k=-1;k<2;k++)d.egg(brass,s*(w+.009-.02*k*k),y+.033,k*.066,.009,.009,.009,5);
        }
        d.egg(metal,s*.023,.002,0,lu?.157:.122,.119,.113,12);
        if(lu)d.line(brass,[s*.085,.041,0],[s*.237,.133,-.047],.056,.002,8);
      }
      const arm=d.finish();
      d=build(hips,'bracer');
      d.loft(fold,[[-.31,.051,.051],[-.21,.07,.068],[-.131,.082,.076],[-.063,.089,.084],[.066,.074,.066]],12,.038);
      d.loft(plated?metal:leather,[[-.282,.065,.065],[-.265,.069,.069,0,0,brass],[-.114,.088,.085],[-.099,.094,.09,0,0,edge],[-.089,.092,.09,0,0,brass]],12,.025);
      for(let i=0;i<3;i++){
        const y=-.251+i*.051,w=.07+i*.006;
        d.loft(plated?edge:cord,[[y,w,w,0,0,metal,-.015],[y+.011,w+.001,w+.001,0,0,undefined,-.015]],12);
      }
      d.egg(ebony,0,-.331,0,.061,.069,.059);
      for(let j=0;j<4;j++)d.line(0x674b3a,[s*.037,-.316+j*.015,.038],[s*.042,-.304+j*.015,-.031],.016,.013,5);
      d.egg(cord,-s*.025,-.313,.036,.035,.022,.031,6);
      const fore=d.finish();
      limbs.push({s,thigh,shin,shoe,arm,fore});
    }
    const length=lin?2.11:lu?1.42:guard?1.24:rogue?1.02:.98;
    d=build(hips,'weapon');
    const weapon=d.bone,tip=group(weapon,'edge'),base=group(weapon,'heel');
    tip.position.y=length; base.position.y=lin?.31:.104;
    function sabre(d,l){
      d.line(leather,[0,-.226,0],[0,.119,0],.027,.024,9);
      for(let i=0;i<11;i++)d.loft(i%2?shade:accent,[[-.175+.023*i,.028,.028,0,0,accent,.011],[-.163+.023*i,.028,.028,0,0,undefined,.011]],9);
      d.egg(brass,0,-.237,0,.039,.057,.046);
      d.egg(brass,0,.116,0,.144,.029,.063);
      for(const s of sideList)d.line(brass,[s*.065,.119,0],[s*.159,.174,.002],.028,.005);
      d.loft(steel,[[.126,.045,.021],[.207,.047,.022,0,0,brass],[l*.59,.047,.02,-.01],[l*.84,.056,.017,-.047],[l*.93,.044,.012,-.081],[l,0,0,-.143]],4);
      for(const s of sideList){
        d.line(0x598097,[0,.217,s*.02],[-.04,l*.831,s*.017],.007,.004,4);
        d.line(white,[.046,.206,0],[.038,l*.59,0],.005,.005,4);
        d.line(white,[.038,l*.59,0],[.01,l*.84,0],.005,.005,4);
        d.line(white,[.01,l*.84,0],[-.143,l,0],.006,.001,4);
      }
    }
    let fringe,off,flames;
    if(lin){
      d.line(0x763e26,[0,-.989,0],[0,1.728,0],.022,.017,12);
      d.line(0xb47446,[0,-.99,.019],[0,1.71,.016],.004,.002);
      d.line(metal,[0,-1.123,0],[0,-.862,0],.008,.026,9);
      d.line(leather,[0,-.433,0],[0,.475,0],.024,.023,10);
      for(const y of [-.989,-.877,-.435,-.381,.395,.468,1.456,1.538,1.574,1.653])d.line(brass,[0,y,0],[0,y+.025,0],.027,.026,10);
      d.loft(edge,[[1.59,.031,.031],[1.686,.033,.031,0,0,metal],[1.712,.046,.043,0,0,brass],[1.768,.027,.024],[1.834,.065,.022,0,0,steel],[1.966,.043,.019,0,0,steel],[2.11,0,0,0,0,white]],4);
      for(const s of sideList){
        d.line(white,[s*.065,1.834,0],[0,2.11,0],.005,.001,4);
        d.line(brass,[0,1.75,s*.024],[0,2.027,s*.013],.005,.002,4);
      }
      d.egg(0xca251c,0,1.628,0,.057,.058,.057);
      d.finish();
      d=build(weapon,'red horsehair');
      for(let i=0;i<24;i++){
        const a=TAU*i/24,w=.035+d.random()*.067,y=.19+d.random()*.175;
        const p=[w*sin(a),-.11,w*cos(a)];
        d.line(i%3?0xd62a1f:0xae1d20,[.026*sin(a),0,.026*cos(a)],p,.014,.015,4);
        d.line(i%3?accent:shade,p,[.8*p[0],-y,.8*p[2]],.021,.003,4);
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
          flames=group(off,'flame');flames.position.y=.614;
          for(let j=0;j<7;j++){
            const cone=new T.Mesh(new T.ConeGeometry(j===0?.085:.03,j===0?.327:.24,6),new T.MeshBasicMaterial({color:[0xffb237,0xf66012,0xffe194][j%3]}));
            cone.position.set(j===0?0:sin(j*1.05)*.056,.142-.005*j,j===0?0:cos(j*1.05)*.056);
            cone.rotation.z=(j%3-1)*.28;flames.add(cone);
          }
        }
      }
    }
    // Cloth strips with traveling waves. Two rows of vertices per fold.
    const cloth=[];
    function fabric(anchor,at,h,w,color,offset,cape=false,skirt=0){
      const n=12,cols=cape?10:2,g=new T.BufferGeometry(),vs=[],cs=[],ids=[];
      for(let i=0;i<=n;i++)for(let j=0;j<=cols;j++){
        const k=i*(cols+1)+j,c=rgb(cape&&(i===n||j===0||j===cols)?(skirt?trim:brass):color),f=(j%2?.71:1)*(i>=n?.74:1);
        vs.push(0,0,0);cs.push(c.r*f,c.g*f,c.b*f);
        if(i<n&&j<cols)ids.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1);
      }
      g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.setAttribute('color',new T.Float32BufferAttribute(cs,3));g.setIndex(ids);
      const m=new T.Mesh(g,material);m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.position.set(...at);anchor.add(m);
      cloth.push((time,wind)=>{
        const p=g.attributes.position;
        for(let i=0;i<=n;i++){
          const a=cape&&i===n-1?.975:i/n,v=time*3.7+offset-a*7,x=a*(offset*.17+.091*sin(v)+.143*wind);
          for(let j=0;j<=cols;j++){
            const b=cape&&j===1?-.962:cape&&j===cols-1?.962:2*j/cols-1;
            p.setXYZ(i*(cols+1)+j,x*(cape?.31:1)+w*b*(cape?.76+a*.77:1-.29*a),
              -a*h*(1-(cape?.26:.49)*wind)+a*.043*cos(v+b)+abs(b)*a*a*.036,
              (skirt===1?1:-1)*h*(.102*sin(PI*a)+a*(.19+(skirt===1?.12:.55)*wind))+.042*a*sin(v+.36*b)+(j%2?.011:-.011)+b*(cape?.015:.035*sin(v)));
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
    function pose({time=0,run=0,phase=0,action='idle',t=0,combo=0,side=1}={}){
      t=sat(t);run=sat(run);
      const breath=sin(time*2.54),stride=sin(phase)*run,load=max(0,sin(PI*t));
      let wind=run,tilt=0,fall=0,tuck=0,bodyRoll=0,hand=0,lower=0;
      const h0=.869+.007*breath+run*(-.078+.042*abs(sin(phase)));
      const idle=[0,h0,.076+.237*run,(lin?-.46:.22)-.18*stride,
        lin?-.273:-.382,(lin?.282:.245)+.017*breath+.046*stride,
        lin?.267:.243+stride*.11,lin?.489-.112*run:-.318,lin?.434-.57*run+.025*breath:.269-.7*run+.056*breath,lin?.3:1.31,0,1];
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
          keys=[idle,[.309,.538,.656,-.239,-.377,.219,.197,.343,-.112,.407,-.14*side,1.23],
            [.606,.49,.688,-.381,-.332,.241,.215,.336,-.126,.396,-.262*side,1.45],
            [.764,.552,.564,-.486,-.344,.245,.282,.452,-.15,.176,-.169*side,1.45],end];
          bodyRoll=-.706*side*load;break;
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
      turn.rotation.y=spin;
      hips.position.set(.035*stride,height*(1-fall)+.186*fall,-.121*fall);
      hips.rotation.set(-PI*.493*fall,0,bodyRoll*.17,'YXZ');
      chest.rotation.set(lean,yaw,bodyRoll+.044*stride,'YXZ');
      head.rotation.set(tilt-.399*lean+.029*breath,-yaw*.789,-.33*bodyRoll,'YXZ');
      const shaftClearance=lin&&action!=='dead'?ease(1-abs(wy)/.63)*ease(1-abs(we)/1.22):0;
      weapon.position.set(x-max(0,.223+x)*shaftClearance,y,z);
      weapon.rotation.set(PI/2-we,wy,0,'YXZ');
      weapon.rotateY(wr);
      if(gourd){
        gourd.position.set(mix(.228,.01,hand)+.23*sin(PI*hand),mix(.074,.661,hand),mix(-.111,.124,hand)+.132*sin(PI*hand));
        gourd.rotation.x=-2.04*hand;
        gourd.rotation.z=.104+.043*stride;
      }
      if(fringe)fringe.rotation.set(-.59*abs(cos(we))+.199*wind*sin(time*8),0,.31*sin(time*7)+.29*wind);
      const dir=V(0,1,0).applyQuaternion(weapon.quaternion);
      for(const {s,thigh,shin,shoe,arm,fore} of limbs){
        const step=(1-fall)*run, lift=max(0,s*cos(phase))*step, stretch=s*sin(phase)*step;
        const ankle=V(s*(.164*spread-.064*step)+s*.086*tuck,.085-height+.205*lift+.055*abs(stretch),
                      (1-step)*s*.187*spread*(1-fall)+.411*stretch-.11*lift);
        reach(thigh,shin,V(s*.098,.005,0),ankle,V(s*.35,0,1),.425,.409);
        shoe.position.copy(ankle);
        shoe.rotation.set(.57*lift-.127*stretch, s*(.238-.147*step),0,'YXZ');
        const shoulder=V(s*.215,.41,.005).applyQuaternion(chest.quaternion).add(chest.position);
        const grip=weapon.position.clone();
        if(lin){
          grip.addScaledVector(dir,s*.267);
          if(s>0&&hand>0)grip.lerp(gourd.position.clone().add(V(.02,.02,.091)),ease(hand*2.25));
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
        reach(arm,fore,shoulder,grip,V(s*.681,-.894,-.511),.324,.331);
      }
      if(flames){
        flames.scale.y=1+.14*sin(time*29)+.24*sin(time*16);
        flames.rotation.z=.16*sin(time*18);
      }
      for(const wave of cloth)wave(time,wind);
    }
    pose();
    return {root,tip,base,pose};
  }
  window.makeActor=makeActor;
})();
