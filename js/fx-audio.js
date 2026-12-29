// 风雪山神庙 | Procedural Foley. Nothing is streamed or decoded from disk.
(function (global) {
  'use strict';
  const {PI, abs, exp, max, min, sin, cos, random} = Math;
  const tau = PI * 2, rng = (a,b) => a + (b-a)*random();
  const bound = (x,a=0,b=1) => Number.isFinite(+x) ? max(a,min(b,+x)) : a;
  const samples = Object.create(null), last = Object.create(null);
  const limit = {step:.084,wood:.084,enemyHurt:.085,cut:.04,swipe:.04,click:.052,warn:.08,
                 windup:.14,door:.36,perfect:.16,shatter:.066,boss:.34,flame:.34};
  let ac, master, mixbus, foley, room, sky, shelter, snow, wind, flame, thunder, beams, noise;
  let volume=.82, blaze=0, action=0, inside=0, foot=-1;
  function gain(out,v){
    const g=ac.createGain(); g.gain.value=v; g.connect(out); return g;
  }
  function filter(out,type,hz,q=.75){
    const b=ac.createBiquadFilter();
    b.type=type;b.frequency.value=hz;b.Q.value=q;b.connect(out);return b;
  }
  function buffer(sec,channels,rate,fill){
    const buf=ac.createBuffer(channels,Math.ceil(sec*rate),rate);
    for(let ch=0;ch<channels;ch++)fill(buf.getChannelData(ch),rate,ch);
    return buf;
  }
  function loop(buf,out,pitch){
    const s=ac.createBufferSource();
    s.buffer=buf;s.loop=true;s.playbackRate.value=pitch;
    s.connect(out);s.start(0,random()*buf.duration);
  }
  function slew(parameter,value,time){
    parameter.setTargetAtTime(value,ac.currentTime,time);
  }
  function levels(){
    if(!master)return;
    slew(master.gain,document.hidden?0:volume**1.35,.027);
    // A shut timber door attenuates the wind and hides the high-frequency grit.
    slew(shelter.frequency,10800*(.057**inside),.24);
    slew(wind.gain,(.084-.024*action)*(1-.63*inside),.33);
    slew(snow.gain,(.022-.006*action)*(1-.84*inside),.32);
    slew(flame.gain,.128*Math.sqrt(blaze)*(1-.76*inside),.35);
    slew(thunder.gain,.102*action,.4);
    slew(beams.gain,.052*inside,.3);
    slew(room.gain,.18+.47*inside,.19);
  }
  function mix(v=volume,f=blaze,c=action,i=inside){
    v=bound(v); f=bound(f); c=bound(c); i=bound(i);
    if(v===volume && abs(f-blaze)<.003 && abs(c-action)<.003 && abs(i-inside)<.003 &&
       !(f===0&&blaze) && !(c===0&&action) && !(i===0&&inside))return;
    volume=v;blaze=f;action=c;inside=i;levels();
  }
  // A short, diffuse stereo impulse response with different early reflections
  // at each ear. Only the Foley bus enters the room, never the exterior wind.
  function buildSpace(){
    const reverb=ac.createConvolver();
    reverb.normalize=false;
    reverb.buffer=buffer(.62,2,ac.sampleRate,(a,sr,ch)=>{
      let slow=0,fast=0,env=.012*Math.sqrt(48000/sr);
      const decay=exp(-10.5/sr);
      for(let n=Math.round(sr*.022);n<a.length;n++){
        const x=rng(-1,1);
        fast+=.34*(x-fast);slow+=.025*(x-slow);
        a[n]=(fast-slow)*env;env*=decay;
      }
      const delays=ch?[.013,.024,.047,.071,.109]:[.009,.031,.041,.063,.119];
      delays.forEach((t,j)=>{a[Math.round(t*sr)]+=(j%2?-.23:.27)/(1+.36*j)});
    });
    room=gain(mixbus,0);
    foley.connect(reverb);reverb.connect(filter(room,'lowpass',4800));
    for(const [delay,side] of [[.095,-.66],[.151,.78]]){
      const d=ac.createDelay(.19),p=ac.createStereoPanner();
      d.delayTime.value=delay;p.pan.value=side;
      foley.connect(d);d.connect(filter(p,'lowpass',2200));p.connect(gain(mixbus,.064));
    }
  }
  // Two wind speeds, snow in the eaves, charring wood and an old roof shifting.
  // The four pressure modulators are all sub-Hz controls, never audible voices.
  function buildWeather(){
    const air=buffer(7.1,2,22050,a=>{
      for(let n=0;n<a.length;n++)a[n]=rng(-1,1);
    });
    const fire=buffer(9.7,2,22050,(a,sr)=>{
      let bass=0,mid=0;
      for(let n=0;n<a.length;n++){
        const x=rng(-1,1);
        bass+=.036*(x-bass);mid+=.18*(x-mid);
        a[n]=.98*bass+.24*mid;
      }
      for(let i=0;i<143;i++){
        const spot=random()*(a.length-3200)|0;
        for(let j=0;j<3;j++){
          const start=spot+(random()**2*1200|0);
          let vol=rng(.05,.52)/(j+1),lag=0;
          const drop=exp(-1/(sr*rng(.0014,.016)));
          for(let n=start;n<a.length && vol>.002;n++){
            lag+=.18*(rng(-1,1)-lag);
            a[n]+=vol*(.84*rng(-1,1)+lag);vol*=drop;
          }
        }
      }
    });
    const rafters=buffer(15.6,2,11025,(a,sr)=>{
      for(let j=0;j<7;j++){
        const start=random()*(a.length-sr)|0, length=sr*rng(.086,.58)|0;
        let trigger=0,period=rng(26,67),res=0,vel=0;
        for(let n=0;n<length;n++){
          if(--trigger<0){trigger=period*rng(.79,1.24);vel+=rng(.026,.067)}
          period*=.99992;
          vel-=res*.046;vel*=.953;res+=vel;
          a[start+n]+=res*sin(PI*n/length);
        }
      }
    });
    sky=gain(mixbus,1);
    shelter=filter(sky,'lowpass',11000);
    wind=gain(shelter,0);snow=gain(shelter,0);flame=gain(shelter,0);
    thunder=gain(sky,0);beams=gain(mixbus,0);
    loop(rafters,beams,1);
    loop(fire,filter(flame,'highpass',51),1);
    const gust=filter(wind,'lowpass',403,.97);
    const whine=filter(gain(wind,.81),'bandpass',569,6.2);
    loop(air,filter(gust,'highpass',56),.874);
    loop(air,whine,.732);
    loop(air,filter(snow,'bandpass',2090,1.1),1.17);
    loop(air,filter(thunder,'bandpass',87,1.12),.807);
    for(const [hz,params] of [
      [.057,[[gust.frequency,146],[whine.frequency,73],[snow.gain,.0036]]],
      [.113,[[gust.frequency,77],[whine.frequency,39]]],
      [.179,[[whine.frequency,18],[snow.gain,.0034]]],
      [.393,[[gust.frequency,27],[snow.gain,.002]]]
    ]){
      const pulse=ac.createOscillator();
      pulse.frequency.value=hz;
      for(const [p,depth] of params)pulse.connect(gain(p,depth));
      pulse.start();
    }
  }
  // Reusable impulses avoid building dozens of live nodes on every collision.
  // A modal bank models each struck object with measured-in-seconds decay to
  // -60 dB per resonance. Slightly detuned pairs beat as a flexed edge settles.
  function cache(name,duration,fill){
    samples[name]=buffer(duration,1,32000,(a,sr)=>{
      fill(a,sr);
      let peak=.0001;
      for(let n=0;n<a.length;n++)peak=max(peak,abs(a[n]));
      for(let n=0;n<a.length;n++)a[n]/=peak;
    });
  }
  function object(name,seconds,modes){
    cache(name,seconds,(a,sr)=>{
      for(const [hz,weight,life] of modes){
        const angle=tau*hz/sr,drop=exp(-6.91/(life*sr));
        const coeff=2*drop*cos(angle),loss=drop*drop;
        const start=1+(random()*sr*.0014|0),end=min(a.length,start+Math.ceil(life*sr));
        let y0=-weight*sin(angle),y1=0;
        for(let n=start;n<end;n++){
          const y=coeff*y1-loss*y0;
          a[n]+=y;y0=y1;y1=y;
        }
      }
    });
  }
  function buildMaterials(){
    object('haft',.24,[[143,.9,.18],[218,.61,.132],[367,.77,.108],[521,.43,.11],
      [819,.35,.071],[1275,.42,.038],[1743,.39,.03],[2905,.37,.021],[3600,.18,.012]]);
    object('board',.43,[[79,.72,.29],[124,1,.41],[186.7,.34,.18],[244,.47,.198],
      [337,.4,.13],[473,.46,.15],[612,.31,.11],[812,.3,.067],[1411,.46,.052],[2091,.28,.036]]);
    object('mass',.46,[[53,.84,.434],[78,.78,.316],[91,.4,.28],[135,.66,.186],
      [161,.36,.15],[238,.3,.104],[395,.19,.073],[493,.22,.051],[676,.12,.035]]);
    object('edge',1.26,[[413,.11,.168],[783,.24,.41],[937,.37,.82],[941,.24,.61],
      [1367,.29,.59],[1708,.73,1.22],[1714,.41,.93],[2143,.39,.41],[2726,.24,.62],
      [3149,.5,.32],[3471,.38,.56],[3481,.21,.56],[4567,.34,.15],[5404,.42,.28],
      [6181,.32,.108],[7564,.25,.21],[8252,.22,.093],[9321,.26,.06],[11136,.14,.04]]);
    object('iron',.6,[[214,.3,.21],[369,.31,.24],[539,.41,.36],[811,.46,.28],
      [1133,.61,.57],[1140,.45,.39],[1459,.67,.21],[1847,.38,.23],[2531,.27,.16],
      [2994,.58,.18],[3167,.52,.12],[4192,.45,.06],[5321,.32,.08],[7599,.15,.04]]);
    // Grain size, density and drag distinguish ice crystals, gravel and splinters.
    for(const [name,length,count,band,damping] of [
      ['ice',.157,254,3790,.002],['grit',.43,667,1490,.0039],['chips',.38,47,5650,.012]
    ]){
      cache(name,length,(a,sr)=>{
        for(let j=0;j<count;j++){
          const t=random()**1.45,at=t*a.length|0;
          let amp=(1-t)*rng(.12,1),k=tau*band*rng(.33,1.74)/sr;
          const drop=exp(-1/(damping*rng(.21,1.4)*sr));
          const coeff=2*drop*cos(k),loss=drop*drop;
          let p=-amp*sin(k),q=0;
          for(let n=at;n<min(a.length,at+sr*damping*5);n++){
            const y=coeff*q-loss*p;
            a[n]+=y;p=q;q=y;
          }
        }
      });
    }
    // Air escaping through a narrow flask neck, with several irregular bubbles.
    cache('gulp',.51,(a,sr)=>{
      for(let j=0;j<19;j++){
        const at=(j%3*.129+rng(.005,.081))*sr|0;
        const w=tau*rng(184,883)/sr;
        let pressure=rng(.25,1),phase=0;
        for(let n=0;n<sr*.102;n++){
          phase+=w*(1+.13*n/(sr*.09));
          pressure*=.9974;a[at+n]+=pressure*sin(phase);
        }
      }
    });
  }
  function start(){
    if(!ac){
      const Context=global.AudioContext||global.webkitAudioContext;
      if(!Context)return;
      try{
        ac=new Context({latencyHint:'interactive'});
        const peak=ac.createDynamicsCompressor();
        peak.threshold.value=-12;peak.knee.value=8;peak.ratio.value=6;
        peak.attack.value=.002;peak.release.value=.14;
        master=gain(ac.destination,0);
        peak.connect(master);
        mixbus=gain(filter(peak,'highpass',29),.91);
        foley=gain(mixbus,1);
        noise=buffer(1.7,1,ac.sampleRate,a=>{
          for(let i=0;i<a.length;i++)a[i]=rng(-1,1);
        });
        buildMaterials();buildSpace();buildWeather();levels();
        document.addEventListener('visibilitychange',levels);
      }catch(error){
        if(ac)ac.close().catch(()=>{});
        ac=null;master=null;
        console.warn('音效初始化失败',error);return;
      }
    }
    if(ac.state!=='running')ac.resume().catch(()=>{});
  }
  function play(id,pan=0){
    if(!ac || !volume || document.hidden)return;
    const now=ac.currentTime;
    if(limit[id] && now-(last[id]??-1)<limit[id])return;
    last[id]=now;
    const out=ac.createStereoPanner(), pitch=rng(.954,1.044);
    const walk=id==='step'||id==='wood';
    out.pan.value=bound(pan+(walk?.102*(foot=-foot):0),-1,1);
    out.connect(foley);
    // Release each source after its own buffer or envelope. A parry briefly
    // makes space in the wind bed, without ducking voices from adjacent foes.
    function focus(gap,amount){
      const x=sky.gain;
      x.cancelScheduledValues(now);
      x.setTargetAtTime(amount,now,.012);
      x.setTargetAtTime(1,now+gap,.164);
    }
    function hit(name,level,delay=0,speed=1){
      const src=ac.createBufferSource();
      src.buffer=samples[name];src.playbackRate.value=speed*pitch;
      src.connect(gain(out,level));src.start(now+delay);
    }
    function air(from,to,level,sec,delay=0,rise=.006,q=.84){
      const at=now+delay,src=ac.createBufferSource();
      const g=gain(out,0), band=filter(g,'bandpass',from*pitch,q);
      g.gain.setValueAtTime(0,at);
      g.gain.linearRampToValueAtTime(level,at+rise);
      g.gain.exponentialRampToValueAtTime(level*.39,at+rise+(sec-rise)*.23);
      g.gain.exponentialRampToValueAtTime(.0001,at+sec);
      band.frequency.setValueAtTime(from*pitch,at);
      band.frequency.exponentialRampToValueAtTime(to*pitch,at+sec*.82);
      src.buffer=noise;src.loop=true;src.connect(band);
      src.start(at,random()*1.67);src.stop(at+sec+.004);
    }
    function impact(k,d=0){
      hit('mass',.45*k,d+.007,rng(.87,1.08));
      hit('haft',.23*k,d,rng(.72,.96));
      air(1420,314,.34*k,.092,d,.001);
      air(361,89,.54*k,.21,d+.006,.004);
    }
    function contact(k,d=0){
      hit('iron',.337*k,d,rng(.89,1.17));
      air(6340,1604,.343*k,.077,d,.001,1.23);
    }
    function snowStep(k,d=0){
      hit('ice',.111*k,d+.007,rng(.72,1.12));
      air(946,282,.264*k,.17,d,.012);
      air(3380,1094,.098*k,.162,d+.012,.027,1.24);
      hit('ice',.065*k,d+rng(.058,.079),rng(.58,.8));
    }
    function slash(k,d,sec){
      air(227,2490,.762*k,sec,d,sec*.32);
      air(1160,126,.68*k,sec*1.19,d+sec*.134,sec*.22);
      air(4300,2480,.118*k,sec*.68,d+sec*.23,sec*.17,1.34);
    }
    function rush(k=1,d=0){
      air(153,69,.81*k,1.54,d,.079);
      air(1021,145,.34*k,1.31,d+.055,.178,1.48);
    }
    switch(id){
      case 'step':
        snowStep(rng(1,1.28));
        hit('mass',.073,0,1.38);
        break;
      case 'wood':
        hit('board',rng(.137,.184),.001,foot<0?.96:1.03);
        hit('haft',.044,.036,rng(.79,1.06));
        air(1442,427,.139,.135,.014,.012,1.41);
        if(random()<.34)air(513,711,.106,.267,.067,.073,5.2);
        break;
      case 'door':
        // Stone catching on a sill, sliding over gravel, then striking the door.
        hit('board',.24,0,.74);hit('mass',.25,.013,.78);
        hit('grit',.19,.023,.72);hit('grit',.15,.145,.81);
        air(483,133,.59,.677,0,.159);
        air(1369,654,.29,.508,.021,.216,1.9);
        air(321,413,.36,.48,.068,.151,6.2);
        hit('board',.39,.503,.82);impact(.91,.509);
        hit('iron',.096,.55,.87);
        hit('grit',.101,.581,.93);
        break;
      case 'swipe':slash(.91,0,.232);break;
      case 'thrust':
        slash(.97,0,.166);
        air(3540,793,.146,.242,.017,.047,2.1);
        break;
      case 'heavy':
        slash(1.04,0,.394);
        air(238,61,.57,.38,.027,.114,1.2);
        hit('haft',.116,.079,.87);
        break;
      case 'smash':
        impact(1.02);contact(.54,.009);
        hit('grit',.204,.033,.84);hit('board',.232,.023,.65);
        air(166,67,.831,.651,.015,.023);
        focus(.075,.51);
        break;
      case 'cut':
        impact(.79);
        hit('ice',.18,.008,.64);
        hit('iron',.116,.006,rng(.87,1.1));
        air(5391,870,.294,.139,.001,.002);
        air(769,178,.562,.164,.014,.026);
        break;
      case 'block':
        // A close stop against the shaft, with the hand damping the blade.
        hit('haft',.38,.002,.97);contact(.85);impact(.53,.008);
        air(2621,843,.192,.158,.016,.012,1.96);
        break;
      case 'parry':
        // Two edges catch, scrape and spring apart before the ringing tail.
        focus(.168,.22);contact(1.13);
        hit('edge',.54,.003,.97);hit('edge',.32,.014,1.098);
        hit('chips',.144,.037,.92);impact(.77,.012);
        air(1850,7154,.242,.236,.016,.028,2.31);
        air(319,62,.69,.437,.018,.026);
        break;
      case 'shatter':
        impact(.9);contact(.65,.011);
        hit('chips',.313,.022,.79);
        hit('chips',.134,.135,1.24);
        hit('grit',.151,.056,.75);
        air(3898,978,.192,.272,.022,.017);
        break;
      case 'dash':
        snowStep(.95,.005);
        air(934,163,.584,.394,.014,.069);
        air(3630,883,.176,.34,.023,.056);
        break;
      case 'perfect':
        focus(.34,.09);
        air(172,1492,.803,.398,0,.071);
        air(2475,383,.218,.382,.06,.061,1.8);
        hit('edge',.192,.18,.805);
        break;
      case 'hurt':
        focus(.13,.34);impact(1.07);
        hit('iron',.161,.006,.72);hit('grit',.196,.008,.76);
        air(721,158,.62,.319,.006,.02);
        hit('mass',.224,.074,.71);air(136,66,.63,.564,.012,.048);
        break;
      case 'enemyHurt':
        // Layer over cut, never duplicate the transient at the same instant.
        hit('mass',.263,.027,.826);
        hit('grit',.139,.031,.665);
        air(520,171,.507,.248,.024,.036,1.44);
        break;
      case 'fall':
        air(1218,280,.216,.351,.009,.081);
        impact(.69,.128);snowStep(1.14,.136);
        hit('haft',.134,.193,.74);contact(.36,.246);
        hit('iron',.076,.342,1.09);
        break;
      case 'heal':
        hit('haft',.103,0,1.58);hit('gulp',.129,.061,rng(.9,1.14));
        air(1178,314,.223,.527,.062,.081);
        air(623,183,.243,.344,.426,.029);
        hit('board',.072,.518,1.3);
        break;
      case 'skill':
        slash(.98,0,.394);slash(1.04,.251,.379);
        hit('edge',.183,.079,1.04);
        air(201,53,.778,.695,.011,.149);
        break;
      case 'finisher':
        focus(.196,.21);impact(1.15);contact(.92,.01);
        hit('edge',.246,.014,.87);rush(.79);
        hit('mass',.29,.164,.72);
        break;
      case 'warn':
        // A short drawn edge for blockable attacks.
        hit('haft',.199,0,1.31);
        hit('iron',.246,.039,1.19);
        air(1102,3414,.407,.266,.006,.057,2.6);
        air(3620,1821,.177,.193,.032,.065,1.77);
        break;
      case 'windup':
        // A pair of low knocks and a long strained drag mark an unblockable.
        hit('board',.226,0,.84);contact(.48,.012);
        hit('haft',.293,.098,.86);hit('edge',.219,.101,.663);
        air(332,124,.812,.628,0,.19);
        air(947,3428,.392,.473,.032,.159,2.72);
        hit('grit',.108,.036,.749);
        break;
      case 'boss':
        focus(.18,.37);rush(.95);
        hit('mass',.411,0,.757);contact(.67,.098);
        hit('edge',.207,.119,.714);
        air(215,76,.728,1.41,.039,.171,1.62);
        break;
      case 'flame':
        air(211,84,1.02,1.63,0,.136);
        air(1573,144,.48,1.38,.009,.149);
        hit('grit',.146,.045,.702);hit('ice',.151,.18,.772);
        hit('ice',.108,.491,1.27);hit('ice',.082,.748,.91);
        break;
      case 'click':
        hit('haft',.092,0,1.48);
        air(1585,492,.126,.056,0,.001);break;
      case 'page':
        air(4521,875,.144,.27,0,.061,1.3);
        air(726,2367,.153,.196,.042,.034);
        hit('ice',.041,.036,1.21);
        break;
      case 'checkpoint':
        hit('board',.137,0,1.11);hit('iron',.177,.014,.914);
        air(2527,381,.174,.632,.019,.098);
        break;
      case 'victory':
        hit('edge',.296,.039,.87);rush(.72);
        air(2886,487,.23,1.81,.046,.209,1.42);
        break;
      case 'defeat':
        focus(.43,.128);impact(.72);
        hit('mass',.379,.037,.754);
        air(322,61,.785,1.764,.044,.179,1.24);
        break;
    }
  }
  global.SFX={start,mix,play};
})(window);
