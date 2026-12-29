// 风雪山神庙 / Web Audio Foley. All buffers are made in memory, once, on the first gesture.
(function (global) {
  'use strict';
  let ac, master, direct, outdoor, hiss, wind, fire, rush, noise;
  let volume = .82, blaze = 0, fight = 0, foot = -1;
  const rand = Math.random, range = (a,b) => a + (b-a)*rand();
  const clamp = x => Math.max(0,Math.min(1,x));
  const last = Object.create(null);
  const rate = {step:.083, enemyHurt:.09, cut:.046, swipe:.05, click:.058, warn:.072};

  function gain(to, level) {
    const n = ac.createGain();
    n.gain.value = level;
    n.connect(to);
    return n;
  }
  function filter(to, type, f, q) {
    const n = ac.createBiquadFilter();
    n.type = type;
    n.frequency.value = f;
    n.Q.value = q;
    n.connect(to);
    return n;
  }
  function move(param, v, fade) {
    param.setTargetAtTime(v, ac.currentTime, fade);
  }
  function levels() {
    if (!master) return;
    move(master.gain, document.hidden ? 0 : Math.pow(volume,1.35), .032);
    move(wind.gain, .207 - fight*.05, .4);
    move(hiss.gain, .047 - fight*.01, .45);
    move(fire.gain, .315*Math.sqrt(blaze), .29);
    move(rush.gain, .18*fight, .3);
  }
  function mix(v=volume, f=blaze, c=fight) {
    v=clamp(v); f=clamp(f); c=clamp(c);
    if (Math.abs(v-volume)<.001 && Math.abs(f-blaze)<.002 && Math.abs(c-fight)<.002 &&
        !(v===0 && volume) && !(f===0 && blaze) && !(c===0 && fight)) return;
    volume=v; blaze=f; fight=c;
    levels();
  }

  function buffer(seconds, channels, sr, fill) {
    const b = ac.createBuffer(channels,Math.ceil(seconds*sr),sr);
    for (let i=0;i<channels;i++) fill(b.getChannelData(i),i,sr);
    return b;
  }
  function loop(b, to, speed) {
    const src = ac.createBufferSource();
    src.buffer=b; src.loop=true; src.playbackRate.value=speed;
    src.connect(to); src.start(0,rand()*b.duration);
  }
  // Uncorrelated snow, a low wind bed, and resin popping inside a louder fire.
  function buildWeather() {
    const air=buffer(7.9,2,22050, a => {
      for (let i=0;i<a.length;i++) a[i]=rand()*2-1;
    });
    const coals=buffer(10.3,2,22050, (a,ch,sr) => {
      let bass=0, mid=0;
      for (let i=0;i<a.length;i++) {
        const white=rand()*2-1;
        bass+=.04*(white-bass); mid+=.21*(white-mid);
        a[i]=.91*bass+.27*mid;
      }
      for (let i=0;i<189;i++) {
        const offset=Math.floor(rand()*(a.length-2400));
        const size=range(.002,.031)*sr, loud=range(.02,.46);
        for (let j=0;j<size*3;j++) a[offset+j]+=(2*rand()-1)*loud*Math.exp(-j/size);
      }
    });
    wind = gain(direct,0);
    hiss = gain(direct,0);
    fire = gain(direct,0);
    rush = gain(direct,0);
    loop(coals,filter(fire,'highpass',36,.71),1);
    const gust=filter(wind,'lowpass',412,.9);
    loop(air,filter(gust,'highpass',60,.8),.91);
    loop(air,filter(hiss,'bandpass',1540,1.4),1.16);
    loop(air,filter(rush,'bandpass',91,1.2),.87);
    // Sub-Hz changes in pressure keep all the loop points independent.
    for (const [param,depth,hz] of [[gust.frequency,182,.068],[gust.frequency,88,.137],
      [hiss.gain,.014,.116],[hiss.gain,.012,.209]]) {
      const lfo=ac.createOscillator();
      lfo.frequency.value=hz;
      lfo.connect(gain(param,depth)); lfo.start();
    }
  }

  function start() {
    if (!ac) {
      const Context=global.AudioContext||global.webkitAudioContext;
      if (!Context) return;
      try {
        ac=new Context({latencyHint:'interactive'});
        const peak=ac.createDynamicsCompressor();
        peak.threshold.value=-12; peak.knee.value=8; peak.ratio.value=6;
        peak.attack.value=.002; peak.release.value=.155;
        master=gain(ac.destination,0);
        peak.connect(master);
        direct=gain(peak,.91);
        outdoor=gain(direct,1);
        // Faint reflections from the wall and the temple steps. No timer or render hook.
        for (const [delay,level,side] of [[.063,.105,-.65],[.111,.073,.71],[.18,.047,.13]]) {
          const d=ac.createDelay(.3), p=ac.createStereoPanner();
          d.delayTime.value=delay; p.pan.value=side;
          outdoor.connect(d); d.connect(filter(p,'lowpass',3000,.75)); p.connect(gain(direct,level));
        }
        noise=buffer(2.3,1,ac.sampleRate, a => {
          for (let i=0;i<a.length;i++) a[i]=rand()*2-1;
        });
        buildWeather();
        levels();
        document.addEventListener('visibilitychange',levels);
      } catch (_) {
        if (ac) ac.close().catch(()=>{});
        ac=null; master=null;
        return;
      }
    }
    if (ac.state!=='running') ac.resume().catch(()=>{});
  }

  function play(id,pan=0) {
    if (!ac || !volume || document.hidden) return;
    const now=ac.currentTime;
    if (rate[id] && now-(last[id]??-1)<rate[id]) return;
    last[id]=now;
    // A source owns its own short envelope. Stopped sources and their downstream
    // nodes become collectible together, without a housekeeping timer.
    const out=ac.createStereoPanner();
    out.pan.value=Math.max(-1,Math.min(1,pan+(id==='step'?.12*(foot=-foot):0)));
    out.connect(outdoor);
    const pitch=range(.945,1.06);
    function env(delay,dur,attack,vol) {
      const g=gain(out,0), at=now+delay;
      g.gain.setValueAtTime(0,at);
      g.gain.linearRampToValueAtTime(vol,at+attack);
      g.gain.exponentialRampToValueAtTime(.0001,at+dur);
      return g;
    }
    function tone(f,end,vol,dur,d=0,attack=.003,type='sine') {
      const n=ac.createOscillator(), at=now+d;
      n.type=type;
      n.frequency.setValueAtTime(f*pitch,at);
      n.frequency.exponentialRampToValueAtTime(end*pitch,at+dur*.72);
      n.connect(env(d,dur,attack,vol));
      n.start(at); n.stop(at+dur+.009);
    }
    function wash(f,end,vol,dur,d=0,attack=.006,q=.85,mode='bandpass') {
      const at=now+d, src=ac.createBufferSource();
      const fader=filter(env(d,dur,attack,vol),mode,f*pitch,q);
      fader.frequency.setValueAtTime(f*pitch,at);
      fader.frequency.exponentialRampToValueAtTime(end*pitch,at+dur*.84);
      src.buffer=noise; src.loop=true;
      src.connect(fader); src.start(at,rand()*1.8); src.stop(at+dur+.009);
    }
    function thud(k=1,d=0) {
      tone(149,38,.335*k,.265,d);
      wash(445,95,.8*k,.27,d,.003);
      wash(1719,406,.44*k,.083,d,.001);
    }
    function steel(k,d,length) {
      wash(6240,1500,.58*k,.118,d,.001);
      // Non-harmonic partials of a struck iron blade.
      for (const [f,g,t] of [[973,.119,1],[1377,.083,.89],[2645,.064,.68],[4067,.037,.4],[6184,.026,.21]]) {
        tone(f,f*.987,k*g,length*t,d,.001);
      }
    }
    function arc(k,d,time) {
      wash(340,3280,.65*k,time,d,time*.36,.92);
      wash(1076,95,.73*k,time*1.17,d+time*.12,time*.25,.8);
    }
    function crunch(d,k) {
      wash(1030,192,.52*k,.2,d,.011);
      wash(3830,976,.245*k,.156,d+.005,.017,1.2);
      wash(6123,2047,.139*k,.081,d+range(.026,.055),.009);
    }
    function gust() {
      wash(148,61,1.16,1.88,0,.09,.76);
      wash(900,125,.48,1.75,.031,.25,1.6);
    }
    switch (id) {
      case 'step':
        crunch(0,range(.63,.88));
        tone(102,51,.079,.109,0,.006);
        break;
      case 'swipe': arc(.79,0,.228); break;
      case 'thrust':
        arc(.94,0,.166);
        wash(3104,750,.225,.257,.033,.047,2.2);
        break;
      case 'heavy':
        arc(1.15,0,.427);
        tone(159,42,.17,.36,.02,.121);
        break;
      case 'smash':
        thud(1.23); crunch(.039,1.09);
        wash(146,74,1.17,.572,.022,.024);
        steel(.39,.012,.385);
        break;
      case 'cut':
        thud(.71); wash(5800,786,.52,.141,0,.003);
        wash(817,197,.79,.197,.018,.029);
        break;
      case 'block':
        steel(.82,0,.302); thud(.64,.005);
        break;
      case 'parry':
        steel(1.28,0,1.55); thud(.935,.009);
        wash(1695,7304,.41,.254,.011,.055,2.16);
        tone(127,44,.29,.524,.047,.014);
        break;
      case 'shatter':
        thud(.98); steel(.81,.015,.56);
        for (let i=0;i<8;i++) {
          const f=range(1750,6820), d=range(.021,.235);
          tone(f,f*.82,.037,.193,d,.001);
          wash(f,820,.19,.168,d,.003,2.3);
        }
        break;
      case 'dash':
        crunch(.015,1.1);
        wash(833,143,.84,.476,0,.082);
        wash(3918,812,.28,.355,.027,.086);
        break;
      case 'hurt':
      case 'enemyHurt': {
        const self=id==='hurt';
        const f=self?122:range(133,174);
        thud(self?.92:.5);
        tone(f,f*.47,self?.12:.083,.294,.014,.031,'triangle');
        wash(f*4.3,154,self?.67:.48,.33,.018,.053,2.4);
        if (self) tone(74,32,.24,.595,.054,.02);
        break;
      }
      case 'fall':
        crunch(0,.8); thud(.72,.112); crunch(.143,1.15);
        steel(.235,.215,.38); break;
      case 'heal':
        // Cork, glug, then the leather flask settling.
        tone(365,780,.102,.079,0,.003);
        for (let j=0;j<4;j++) {
          const f=range(217,331);
          tone(f,f*1.58,.088,.132,.117+j*.104,.016);
        }
        wash(1240,374,.367,.581,.064,.086);
        wash(671,149,.48,.387,.497,.053);
        break;
      case 'skill':
        arc(1.1,0,.389); arc(1.13,.244,.416);
        steel(.53,.093,.72); tone(124,33,.26,.624,.025,.177);
        break;
      case 'finisher':
        thud(1.44); steel(1.03,.018,1.15); gust();
        tone(112,32,.38,.83,.051,.03);
        break;
      case 'warn':
        wash(857,2984,.49,.344,0,.093,2.6);
        tone(853,1601,.067,.278,0,.069,'triangle');
        break;
      case 'boss':
        gust(); steel(.65,.138,1.09);
        tone(102,41,.37,1.22,.035,.042);
        wash(263,73,1.14,1.34,.077,.119,1.73);
        break;
      case 'flame':
        wash(175,82,1.45,1.92,0,.155);
        wash(1519,145,.76,1.41,.01,.172);
        for(let j=0;j<9;j++) wash(4422,1043,.24,.14,range(.07,.83),.001);
        break;
      case 'click':
        tone(431,233,.101,.082,0,.001,'triangle');
        wash(1418,523,.264,.059,0,.001);
        break;
      case 'page':
        wash(4317,906,.203,.312,0,.067,1.22);
        wash(653,2326,.259,.164,.059,.035);
        break;
      case 'checkpoint':
        thud(.47); steel(.27,.006,.694);
        wash(2210,420,.287,.672,.01,.093);
        break;
      case 'victory':
        steel(.71,0,1.92); gust();
        wash(3175,511,.347,2.05,.07,.23,1.42);
        break;
      case 'defeat':
        thud(.89); tone(95,24,.38,1.65,.018,.057);
        wash(327,65,1.15,1.87,.053,.201,1.26);
        break;
    }
  }
  global.SFX={start,mix,play};
})(window);
