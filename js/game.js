(function(){
'use strict';
const $=id=>document.getElementById(id),show=(id,b)=>$(id).hidden=!b,txt=(id,s)=>$(id).textContent=s;
const {sin,cos,PI,max,min,hypot,floor}=Math;
const get=(k,f)=>{try{return JSON.parse(localStorage.getItem('snow-1-'+k))??f}catch{return f}},
 save=(k,v)=>{try{localStorage.setItem('snow-1-'+k,JSON.stringify(v));return true}catch{return false}};
const mobile=matchMedia('(pointer:coarse)').matches||/Android/i.test(navigator.userAgent);
const opt=Object.assign({quality:mobile?1:0,shadow:!mobile,cinema:!mobile,shake:true,volume:.68,diff:1,perf:false},get('setup',{}));
let checkpoint=null;
try{checkpoint=SnowRecords.stage(get('checkpoint',null))}catch{}
let base='home',panel=null,menuIndex=0,view=null,b=null,scene=null;
const pad=new SnowPad(),hud=new Hud(),keys=new Set(),modes=['说书 · 宽松','好汉 · 标准','死战 · 困难'],places=['草料场','山神庙','陆谦决战'];
const vols=()=>SFX.mix(opt.volume*(panel?.list==='pause'?.35:1),base==='home'?0:view?.fire||0,b?.fighting&&base==='play'?1:0,view?.inside&&base!=='home'?1:0);
const sound=id=>{SFX.start();vols();SFX.play(id)};
let stop=0,slow=0,fire=false,near=false,dying=0,clearedTime=0,walkT=0;
let frameTime=performance.now(),acc=0,walk=0,sideScene=null;
let breakaway=null;
const flurry=$('flurry'),ctx=flurry.getContext('2d'),flakes=Array.from({length:170},()=>[Math.random(),Math.random(),Math.random()]);
function resize(){flurry.width=innerWidth;flurry.height=innerHeight;view?.resize()}
resize();window.addEventListener('resize',resize);
function snow(dt){
 const w=flurry.width,h=flurry.height;ctx.clearRect(0,0,w,h);
 for(let f of flakes){
  let z=.14+f[2];f[0]=(1+f[0]-dt*z*.058)%1;f[1]=(f[1]+dt*z*.089)%1;
  ctx.fillStyle='rgba(221,239,255,'+(.16+z*.39)+')';ctx.beginPath();ctx.ellipse(w*f[0],h*f[1],z*1.23,z*2.92,.84,0,PI*2);ctx.fill();
 }
}
const touch=new SnowTouch(mobile,look);
function updateLayers(){
 const hero=base==='home';
 for(let name of ['home','cover','flurry'])show(name,hero);
 show('dialog',base==='story');show('hud',base==='play'&&!breakaway);show('sheet',!!panel);
 show('over',base==='end');show('loading',base==='load');
 document.body.classList.toggle('play',base==='play'&&!panel);
 touch.show(base==='play'&&!panel&&!breakaway,walk);
 if((base!=='play'||panel||breakaway)&&document.pointerLockElement)document.exitPointerLock();
 if(!opt.perf||hero)txt('perf','');
}
function clearKeys(){touch.reset();keys.clear();if(b){b.queue=null;b.tapGuard=false}}
function mode(v){clearKeys();breakaway=null;show('revelation',false);show('prompt',false);base=v;panel=null;updateLayers()}
function menus(){return [...$(base==='end'?'endmenu':'menu').querySelectorAll('button')].filter(x=>!x.hidden)}
function select(i){let m=menus();menuIndex=(i+m.length)%m.length;m.forEach((btn,j)=>btn.classList.toggle('sel',menuIndex===j))}
function button(node,label,callback){
 const x=document.createElement('button');x.textContent=label;x.onclick=()=>{sound('click');callback()};node.append(x);return x
}
function home(){
 mode('home');$('menu').classList.toggle('saved',!!checkpoint);show('continue',!!checkpoint);if(checkpoint)txt('continue',checkpoint.won?'再 战 陆 谦':'续 上 前 缘');select(0);vols();
}
for(let id of ['menu','endmenu'])$(id).addEventListener('pointerover',e=>{
 const i=menus().indexOf(e.target);if(i>=0&&i!==menuIndex){select(i);SFX.play('click')}
});
$('new').onclick=()=>{sound('click');if(checkpoint&&!checkpoint.won&&(checkpoint.cp>0||checkpoint.walk>1))confirmNew();else start(0,false)};
$('continue').onclick=()=>{sound('click');start(checkpoint.cp,true)};
let turnFolio;
function chronicle(){turnFolio=openChronicle(modal,back)}
$('codex').onclick=()=>{sound('page');chronicle()};
$('practice').onclick=()=>{sound('page');practiceMenu()};
function practiceMenu(){
 const cleared=get('lessons',0);
 let body='<div class="lessons">'+Training.lessons.map(([name,title],i)=>'<button class="lessonJump" data-lesson="'+i+'"><span>'+name+'</span>'+title+'<i>'+((cleared&(1<<i))?'已习':'')+'</i></button>').join('')+'</div>';
 let won=get('hero',false);
 body+='<p class="notes">可任选一式起练。演武期间不会倒下，也不会改写本回存档。'+(won?'':'通关后可在这里挑战「一命断义」。')+'</p>';
 const buttons=[['从头演练',()=>beginPractice(0)],['返回',close]];
 if(won)buttons.splice(1,0,['一命断义',challenge]);
 modal('雪 中 演 武',body,buttons,close,'practice');
 document.querySelectorAll('.lessonJump').forEach(el=>el.onclick=()=>{sound('click');beginPractice(+el.dataset.lesson)});
}
function beginPractice(i){
 mode('load');requestAnimationFrame(()=>requestAnimationFrame(()=>{
   if(!view)view=new SnowView($('stage'),opt);
   view.applySettings();b=new Training(event,opt.diff);preparePractice(i)
 }))
}
function preparePractice(i){
 b.begin(i);b.done=false;view.indoors(false);view.clear();view.fire=0;
 walk=stop=slow=acc=dying=clearedTime=walkT=0;sideScene=scene=null;fire=near=false;
 hud.clear();mode('play');hud.toast('第'+('一二三四五六'[i])+'式　·　'+b.challenge[0]);frameTime=performance.now();
}
function donePractice(){
 mode('end');SFX.play('victory');txt('endcaption','演 武 场　·　六 式');txt('endtitle','枪法入门');
 txt('epilogue','点、崩、挑、拨，收放自如。\\n记住那一闪的刀光，到雪地里试试身手。');
 txt('summary','已习 '+(get('lessons',0).toString(2).split('1').length-1)+' / 6 式　｜　弹反 '+b.stats.deflects+'　｜　完美闪避 '+b.stats.dodges);
 const nav=$('endmenu');nav.replaceChildren();button(nav,'返 回 题 页',home);button(nav,'重 练 六 式',()=>beginPractice(0));select(0);
}
function challenge(){
 mode('load');requestAnimationFrame(()=>requestAnimationFrame(()=>{
  if(!view)view=new SnowView($('stage'),opt);
  b=new Battle(event,2);b.trial=true;load(2,true);hud.toast('一命断义　·　一击即败',3.5)
 }))
}
$('manual').onclick=()=>{sound('page');manual()};
$('options').onclick=()=>{sound('page');settings()};
function modal(title,body,buttons,back,list=''){
 clearKeys();panel={back,list};$('sheet').dataset.list=list;txt('panelTitle',title);$('detail').innerHTML=body;$('actions').replaceChildren();
 for(let [key,fn] of buttons)button($('actions'),key,fn);
 $('actions').firstChild?.classList.add('accent');updateLayers();vols();
}
function close(){clearKeys();panel=null;updateLayers();vols();frameTime=performance.now()}
function confirmNew(){
 modal('重走沧州道','从头开始会替换「'+places[checkpoint.cp]+'」的进度。',[['保留进度',close],['从头开始',()=>start(0,false)]],close)
}
function pause(){
 if(base!=='play'&&base!=='story')return;
 modal('雪　歇',b.practice?'雪中演武　·　'+b.challenge[1]:b.trial?'一命断义　·　死战':'第 一 回　·　'+places[b.cp]+'　 /　 '+modes[opt.diff],
 [['继续',close],['枪法谱',manual],['人物志',chronicle],['设置',settings],[b.practice?'重练本式':walk?'重走序幕':'重试此战',retry],['返回题页',home]],close,'pause')
}
function back(){base==='home'?close():pause()}
function padHelp(atPause){
 const controls=[['移动 / 转动视角','左摇杆 / 右摇杆'],['轻击 / 蓄力重击','X / 按住 Y'],['格挡 / 闪避','LB / B'],['疾跑 / 饮酒','按住 LT 或 L3 / 十字键 ↑'],['回马枪 / 追击','RB / A'],['切换目标 / 锁定','RT / R3'],['交互 / 略过','A / 十字键 ↓'],['枪法谱 / 暂停','View / Menu']];
 modal('手 柄 操 作',controls.map(x=>'<div class="row"><span>'+x[0]+'</span><span>'+x[1]+'</span></div>').join('')+'<p class="notes">按任意键唤醒标准布局手柄。菜单用十字键选择，A 确认，B 返回。'+(pad.connected?'已连接手柄。':'尚未检测到手柄。')+'</p>',[['返回',atPause?pause:close]],atPause?pause:close,'manual')
}
function manual(){
 const returnTo=panel?.list==='pause'?pause:close;
 const pairs=mobile?[
 ['移动 / 疾跑','拖动左摇杆 / 推至外圈'],['转动视角 / 回正','滑动空白处 / 正'],
 ['轻击 / 蓄力','连点「枪」 / 长按「重」'],['格挡 / 弹反','按住「挡」 / 刀落前轻点'],
 ['完美闪避','刀将落时点「闪」，配合摇杆选方向'],['借力还击','弹反或完美闪避后点「重」'],
 ['破势追击 / 剧情互动','靠近后点「交」'],['温酒 / 回马枪','点「酒」 / 枪势满点「回」'],
 ['切换目标 / 暂停','切 / Ⅱ']
 ]:[
 ['移动 / 疾跑','W A S D　/　按住 Shift'],['轻击三连 / 重击','鼠标左键 或 Z　/　右键 或 X'],
 ['蓄力破阵 / 借力反击','长按右键或 X　/　反击按 X'],['格挡 / 弹反','按住 F　/　刀锋将至时轻按 F'],['闪避 / 完美闪避','Shift 或空格　/　刀锋将落时闪避'],
 ['破势追击 / 回马枪','E 或重击　/　枪势满时按 Q'],['温酒疗伤','R　·　每战三口，可被打断'],
 ['切换锁定 / 解除或锁定','鼠标中键 或 C　/　T'],['转动视角 / 回正','移动鼠标或 ← →　/　V'],
 ['对白 / 略过此段','点击 或 Enter　/　F'],['暂停 / 枪法谱 / 全屏','Esc　/　Tab　/　F11']
 ];
 modal('枪 法 谱',pairs.map(x=>'<div class="row"><span>'+x[0]+'</span><span>'+x[1]+'</span></div>').join('')+
 '<p class="notes">'+(mobile?'演武时「挡」和「闪」会在出招时机亮起。':'战斗中按 Shift 立即闪避，松键再按可再次闪避。旧键 J、K、L 仍可用。')+'命中、弹反或完美闪避能积攒金色枪势。敌人的金条耗尽后，贴近追击。红色重劈无法格挡，向侧面闪避。</p>',[['返回',returnTo],['手柄操作',()=>padHelp(returnTo===pause)]],returnTo,'manual');
}
function settings(){
 const choices=[
 ['diff','难度',modes],['quality','画质',['自动调整','流畅 · 1152','精细 · 2560','均衡 · 1680']],
 ['shadow','实时阴影',['关闭','开启']],['cinema','光影增强',['关闭','开启']],['shake','命中震动',['关闭','开启']],['perf','显示帧率',['关闭','开启']]
 ];
 const row=(id,label)=>'<div class="row"><span>'+label+'</span><button id="'+id+'"></button></div>';
 modal('游 戏 设 置',choices.map(([k,s])=>row('o'+k,s)).join('')+
 '<div class="row"><span>音量　<small id="vol"></small></span><input aria-label="音量" type="range" id="volume" max="100"></div>'+
 '<div class="notes">画质数字为渲染宽度上限。流畅档关闭实时阴影和光影增强。<br>当前设备　'+(view?view.gpu.replace('ANGLE (','').split(' Direct3D')[0].slice(0,65):'进入关卡后显示')+'</div>',
 [['返回',back],['切换全屏',full],...(base==='home'?[['存档管理',()=>SnowRecords.open({get,checkpoint,modal,settings,home,apply:c=>checkpoint=c})]]:[])],back,'settings');
 for(let [k,,sel] of choices){
  const update=()=>txt('o'+k,'‹　'+sel[+opt[k]]+'　›');
  update();$('o'+k).onclick=()=>{
   opt[k]=typeof opt[k]==='boolean'?!opt[k]:(opt[k]+1)%sel.length;update();sound('click');
   if(k==='quality'||k==='shadow')view?.applySettings();
   if(b&&!b.trial)b.mode=opt.diff;
   save('setup',opt);updateLayers()
  }
 }
 const volume=$('volume');volume.value=Math.round(opt.volume*100);txt('vol',volume.value+'%');
 volume.oninput=()=>{opt.volume=Number(volume.value)/100;txt('vol',volume.value+'%');vols();save('setup',opt)};
}
function full(){
 const promise=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();promise?.catch(()=>{});
}
const story=[
 [
  ['沧州　·　暮雪','店家','客官，这风雪紧了。再往前，便是军中草料场。',[4,2.14,39],[.1,1.09,34.8],44],
  ['','林冲','酒暖着，正好御寒。待明日天晴，须去唤个泥水匠，修修那间草屋。',[-2.18,1.57,33.7],[.05,1.39,36],37],
  ['','林冲','咦？方才出门时还好好的，那屋脊怎的不见了？',[1.4,2.22,39.3],[-5.71,1.17,35.3],46]
 ],
 [
  ['山神庙　·　狭路','差拨','这厮竟没死！富安，快来帮我！',[-.2,1.6,2.14],[-2.55,1.3,-1],38],
  ['','富安','庙后便是死路。他那杆枪只管得住一头，咱们两边上！',[.41,1.8,3.43],[2.72,1.37,.2],41],
  ['','陆谦','事到如今，谁也走漏不得风声。',[1.6,1.29,-4.45],[0,1.36,-7.7],38],
  ['','林冲','陆谦！我与你自幼相交，你却把我逼到这般田地！',[2.36,1.76,6.1],[0,1.32,9],36]
 ],
 [
  ['故人　·　断义','陆谦','太尉差遣，怎敢不来？林兄，今日你我只能活一个。',[-1.26,1.34,-1.43],[0,1.31,-4.65],35],
  ['','林冲','我自来又和你无甚么冤仇。你且看着我，把这话再说一遍！',[-1.4,1.72,2.32],[0,1.37,5.4],36]
 ]
];
const visits={
 1:[
  ['草厅　·　雪压','林冲','一间草厅，竟叫雪压塌了。天可怜见，我若睡在里头……',[-1.5,1.1,33.7],[-7.4,1.27,36.3],42],
  ['','林冲','火盆里一点火星也没了。那边有座山神庙，今晚且去安身。',[-3.6,1.76,34.48],[-5.43,.49,36.67],35]
 ],
 2:[
  ['山神庙　·　借宿','林冲','山神在上，容小人借宿一宵。待天晴，定来烧纸钱。',[1.1,1.85,3.85],[0,1.76,-3.3],50],
  ['','林冲','好一阵风！这门关不紧，且搬块石头来靠住。',[-1.24,1.49,-1.72],[0,1.22,3.85],50]
 ],
 3:[
  ['','林冲','这葫芦酒还温着。吃两口，等身上暖和些再睡。',[1.1,1.91,2.06],[0,1.51,-2.18],48],
  ['','林冲','噼噼剥剥，外头响的甚么？门缝里怎透出火光来！',[.8,1.53,-1.8],[0,1.52,4.34],39]
 ],
 4:[
  ['庙门外　·　夜话','差拨','十来处火头一齐点着，草厅又塌了。林冲便是插翅也飞不出。',[-1.1,1.69,.31],[0,1.31,3.95],44],
  ['','富安','逃得性命又怎样？烧了大军草料场，照样是死罪！',[1.62,1.56,1.11],[0,1.4,3.79],43],
  ['','陆谦','等火灭了，拾他一两块骨头回京，太尉面前也好交差。',[-.66,1.54,1.9],[0,1.25,4.17],39],
  ['','林冲','原来是陆谦！我处处退让，你们却连条活路也不肯留。',[1.49,1.67,3.74],[0,1.27,2.48],47]
 ]
};
function storyLine(){
 const [chapter,name,line,eye,at,fov]=(sideScene||story[b.cp])[scene.i];
 Object.assign(scene,{eye,at,fov,t:0});view.snap=true;
 $('skip').innerHTML=(walk?'直入战斗':'略过此段')+'　<kbd>F</kbd>';
 if(walk===3&&scene.i===1){fire=true;view.shake=.14;SFX.play('flame')}
 $('dialog').getAnimations().forEach(a=>a.cancel());$('dialog').animate([{opacity:.53},{opacity:1}],{duration:230});txt('chapter',chapter);txt('speaker',name);txt('line',line);txt('next',(scene.i+1)+' / '+(sideScene||story[b.cp]).length+(mobile?'　　轻触继续　◇':'　　　点击 或 Enter 继续　◇'));
 SFX.play('page');
}
function advance(skip=false){
 if(base!=='story'||panel)return;
 if(walk&&skip){load(0,true);return}
 if(!skip&&++scene.i<(sideScene||story[b.cp]).length){storyLine();return}
 if(walk&&sideScene){if(walk===4){load(0,true);return}walk++}
 sideScene=scene=null;mode('play');view.snap=true;near=false;
 if(walk){
   view.orbit=walk===4?PI:0;view.pitch=0;view.freeAim=false;
   if(walk===1)hud.toast('往左走，查看倒塌的草厅。');
   if(walk===2)hud.toast('酒葫芦、絮被、花枪……走罢。');
   if(walk===3)SFX.play('door');
   if(walk===4)hud.toast('草料场起火了！外头有人说话。');
   writeSave();
   return
 }
 if(b.cp===0){
  b.p.z=16.7;b.p.yaw=0;b.foes[0].z=23.7;b.foes[1].z=25.3;
  b.foes.forEach(a=>a.yaw=PI);view.orbit=PI;b.engage();fire=true;view.fire=1;
  hud.toast('推门追出　·　先破山门外的伏兵');SFX.play('flame')
 }
 else{b.engage();hud.toast(b.cp===1?'密谋已明　·　先破二人夹击':'红色重劈无法格挡，向侧面闪避',3.44);SFX.play(b.cp===1?'checkpoint':'boss')}
}
$('dialog').onclick=()=>advance();
$('skip').onclick=e=>{e.stopPropagation();advance(true)};
function writeSave(won=false){
 if(b.practice||b.trial)return true;
 if(won)save('hero',true);
 checkpoint={cp:b.cp,walk,won,stats:{...b.stats}};return save('checkpoint',checkpoint)
}
function load(cp,skip=false){
 b.mode=b.trial?2:opt.diff;b.load(cp);
 if(b.trial){b.p.hp=b.p.maxhp=1;b.wine=0}
 walk=cp===0&&!skip?1:0;
 view.indoors(false);sideScene=null;
 if(walk)b.foes=[];
 stop=slow=acc=dying=clearedTime=walkT=0;fire=cp>0;near=false;
 hud.clear();view.clear();view.fire=fire?1:0;scene={i:0};
 mode('story');storyLine();if(skip)advance(true);
 if(!writeSave())hud.toast('浏览器不允许本地存档，本次进度仅在窗口内有效');
 if(cp>0)SFX.play('checkpoint');
 frameTime=performance.now();
}
function resumeWalk(stage){
 const p=b.p;walk=stage;sideScene=scene=null;mode('play');view.snap=true;
 if(stage===2){p.x=-3.47;p.z=36.3;p.yaw=Math.PI}
 if(stage>=3){
  view.indoors(true);p.x=0;p.z=stage===3?1.34:-1.83;
  if(stage===4){fire=true;view.fire=1;view.orbit=Math.PI;p.yaw=0}
 }
 writeSave();hud.toast('已回到上次的落脚处')
}
function start(cp,fromSave){
 mode('load');
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  try{
   if(!view)view=new SnowView($('stage'),opt);
   view.applySettings();b=new Battle(event,opt.diff);
   if(fromSave&&checkpoint?.stats&&!checkpoint.won)Object.assign(b.stats,checkpoint.stats);
   let stage=fromSave&&cp===0?checkpoint?.walk:0;
   load(cp,fromSave&&!stage);if(stage)resumeWalk(stage);view.render(b,.016,fire?1:0,scene||(view.inside?insideCamera():null));frameTime=performance.now()
  }catch(err){show('loading',false);show('error',true);txt('error','启动失败，请检查 Chrome 硬件加速和游戏文件是否完整。\n'+err.message);console.error(err.stack)}
 }));
}
function retry(){if(b.practice)preparePractice(b.idx);else load(b.cp,!walk)}
function timeStr(t){return floor(t/60)+' 分 '+floor(t%60)+' 秒'}
function ending(win){
 mode('end');SFX.play(win?'victory':'defeat');
 if(!win)b.stats.falls++;
 writeSave(win);
 txt('endcaption',win?'第一回　·　完':'第 一 回　·　'+places[b.cp]);
 txt('endtitle',win?'雪夜上梁山':'饮恨风雪');
 txt('epilogue',win?'林冲提了花枪，投东便走。\n这一夜，沧州再无看守草料场的林教头。\n前路有柴进的庄院，再往后，便是八百里水泊。':
  ['出枪时留些体力。等刀将落，再按 F 弹反。','夹击时先对付富安。按 C 切换目标，留意差拨的重劈。','红色重劈要向侧面闪。弹反两三次，贴近按 E 追击。'][b.cp]);
 const s=b.stats;txt('summary','交手 '+timeStr(s.elapsed)+'　｜　弹反 '+s.deflects+'　｜　完美闪避 '+s.dodges+'　｜　最高 '+s.combo+' 连　｜　倒下 '+s.falls+' 次');
 const nav=$('endmenu');nav.replaceChildren();
 if(b.trial){
  let best=get('trialTime',0);if(win&&(!best||s.elapsed<best)){best=s.elapsed;save('trialTime',best)}
  txt('endcaption','一命断义　·　演武场');txt('endtitle',win?'片雪不沾':'一招之失');
  txt('epilogue',win?'一杆花枪，一身清白。风雪从此身后去。':'死战难度，仅一滴气血。红刀侧闪，金刀借力。');
  if(best)txt('summary','本次 '+timeStr(s.elapsed)+'　｜　最佳 '+timeStr(best)+'　｜　弹反 '+s.deflects+' 次');
  button(nav,'重 试 挑 战',challenge);button(nav,'返 回 题 页',home);select(0);return
 }
 button(nav,win?'重 走 此 回':'再 战 此 处',win?()=>start(0,false):retry);
 if(win)button(nav,'再 战 陆 谦',()=>start(2,false));
 button(nav,'返 回 题 页',home);select(0)
}
function event(id,a,data){
 if(id==='signal'){hud.signal(data);return}
 if(id==='hint'){hud.toast(data,1.32);return}
 if(id==='counter'){SFX.play('thrust');hud.white=.12}
 if(id==='rage'){
  hud.toast('陆谦攻势骤急　·　小心连招',2.28);SFX.play('boss');
  if(!b.trial&&opt.shake&&b.p.alive){
   const dx=Math.sign(a.x||.1),dz=Math.sign(a.z||1);
   let dir=a.yaw+(a.x>0?-.86:.86);
   // Put the camera toward the middle of the yard near a boundary.
   if(Math.hypot(a.x,a.z)>8.2)dir=Math.atan2(-dx*Math.abs(a.x),-dz*Math.abs(a.z))+.23;
   breakaway={a,t:0,dir};touch.show(false);show('revelation',true);show('hud',false);view.snap=true;clearKeys()
  }
 }
 view.event(id,a,data);
 if(pad.connected&&opt.shake){
  if(id==='parry'||id==='shatter')pad.rumble(.85,125);
  if(id==='cut')pad.rumble(data.critical?.62:.3,data.critical?83:48);
  if(id==='hurt')pad.rumble(.8,141);
  if(id==='perfect')pad.rumble(.27,69)
 }
 let pan=max(-.85,min(.85,(a.x-b.p.x)*.12));
 if(id==='cut'){hud.damage(a,data);stop=max(stop,data.critical?.079:.042);if(data.critical)SFX.play('enemyHurt',pan)}
 if(id==='hurt'){hud.red=.92;stop=.068}
 if(id==='perfect'){slow=.52;hud.white=.16}
 if(id==='shatter'||id==='parry'){hud.white=.35;stop=.104;slow=.22}
 if(id==='fall'&&a.kind==='lu'){slow=1.02;hud.white=.22}
 SFX.play(id==='warn'&&a.action==='slam'?'windup':id,pan)
}
function toggleLock(cycle){
 let other=cycle?b.closest(17,b.lock):b.lock?null:b.closest(17);
 b.lock=other||(cycle?b.closest(17):null);view.freeAim=false;view.pitch=0;SFX.play('click')
}
function doAction(id){
 if(base!=='play'||panel||!b.p.alive||breakaway)return;
 if(walk){
  if(id==='finish'&&near){
   const p=b.p;
   if(walk===1){p.x=-3.47;p.z=36.3;p.yaw=-PI/2}
   if(walk===2){view.indoors(true);p.x=0;p.z=1.34;p.yaw=PI}
   if(walk===3){p.x=0;p.z=-1.83;p.yaw=PI;SFX.play('heal')}
   if(walk===4){p.x=-.18;p.z=2.53;p.yaw=0}
   p.run=0;p.set('idle');sideScene=visits[walk];scene={i:0};mode('story');storyLine()
  }
  return
 }
 if(id==='finish'&&near){load(1);return}
 b.queueAction(id,id==='dodge'?input(0):null)
}
const mapping={KeyZ:'light',KeyX:'heavy',ShiftLeft:'dodge',ShiftRight:'dodge',KeyJ:'light',KeyK:'heavy',KeyE:'finish',KeyR:'heal',Space:'dodge',KeyQ:'skill'};
window.addEventListener('keydown',e=>{
 const k=e.code;
 if(k==='F11'){e.preventDefault();if(!e.repeat)full();return}
 if(panel){
  if(panel.list==='chronicle'&&['ArrowRight','ArrowLeft'].includes(k)){e.preventDefault();if(!e.repeat)turnFolio(k==='ArrowLeft'?-1:1);return}
  if(k==='Escape'||k==='Tab'&&panel.list==='manual'){e.preventDefault();if(!e.repeat)panel.back()}
  else if(k==='Enter'&&document.activeElement?.closest('#sheet')===null&&!e.repeat){e.preventDefault();$('actions').firstChild?.click()}
  return
 }
 if(['Space','Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter','AltLeft','AltRight'].includes(k))e.preventDefault();
 if(base==='load'||e.repeat)return;
 if(base==='home'||base==='end'){
  if(k==='ArrowDown'||k==='KeyS'){select(menuIndex+1);sound('click')}
  if(k==='ArrowUp'||k==='KeyW'){select(menuIndex-1);sound('click')}
  if(k==='Enter'||k==='Space')menus()[menuIndex]?.click();
  return
 }
 if(k==='Escape'||k==='KeyP'){pause();return}
 if(base==='story'){if(k==='KeyF')advance(true);else if(['Space','Enter','KeyE'].includes(k))advance();return}
 if(k==='Tab'){manual();return}
 if(breakaway){if(k==='KeyF'||k==='Enter')breakaway.t=1.76;return}
 if(walk&&k==='KeyF'){load(0,true);return}
 if(!walk&&(k==='KeyC'||k==='KeyT'))toggleLock(k==='KeyC');
 if(k==='KeyV'){view.freeAim=false;if(!b.lock)view.orbit=walk===4?PI:0;view.pitch=0}
 keys.add(k);if((k==='KeyL'||k==='KeyF')&&b&&!walk)b.tapGuard=true;if(mapping[k]&&(!k.startsWith('Shift')||b.fighting))doAction(mapping[k])
});
window.addEventListener('keyup',e=>{keys.delete(e.code)});
window.addEventListener('blur',()=>{clearKeys();if(!panel&&base==='play'&&b.p.alive)pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&base==='play'&&!panel)pause()});
window.addEventListener('contextmenu',e=>e.preventDefault());
// Free camera does not discard the selected combat target. V restores auto-framing.
function look(dx,dy){
 if(base!=='play'||panel||breakaway||!b?.p.alive||(!dx&&!dy))return;
 if(dx)view.freeAim=true;
 view.orbit=Battle.wrap(view.orbit+dx*.005);
 view.pitch=min(2.1,max(-.65,view.pitch+dy*.007));
}
window.addEventListener('mousedown',e=>{
 if(base!=='play'||panel||breakaway||e.target!==$('stage')||e.sourceCapabilities?.firesTouchEvents)return;
 e.preventDefault();
 if(!document.pointerLockElement&&!mobile){
  try{$('stage').requestPointerLock?.()?.catch(()=>{})}catch{}
 }
 if(walk)return;
 if(e.button===0)doAction('light');else if(e.button===2){keys.add('Mouse2');doAction('heavy')}else if(e.button===1)toggleLock(true)
});
let hadPointer=false;
document.addEventListener('pointerlockchange',()=>{
 const locked=document.pointerLockElement===$('stage');
 if(locked&&(panel||base!=='play'))document.exitPointerLock();
 if(!locked&&hadPointer&&!panel&&base==='play'&&!breakaway)pause();
 hadPointer=locked;
});
window.addEventListener('mouseup',e=>{if(e.button===2)keys.delete('Mouse2')});
window.addEventListener('mousemove',e=>{
 if(!e.sourceCapabilities?.firesTouchEvents&&(document.pointerLockElement||e.target===$('stage')))look(e.movementX,e.movementY)
});
function input(dt){
 const k=id=>+keys.has(id),axis=k('ArrowRight')-k('ArrowLeft');
 if(axis||pad.connected&&(pad.lookX||pad.lookY))look(dt*(axis*478+(pad.lookX||0)*680),dt*(pad.lookY||0)*274);
 let f=k('KeyW')-k('KeyS')+(pad.forward||0)+touch.forward,s=k('KeyD')-k('KeyA')+(pad.x||0)+touch.x,d=max(1,hypot(f,s));
 let a=view.orbit;
 return {x:(sin(a)*f+cos(a)*s)/d,z:(sin(a)*s-cos(a)*f)/d,guard:k('KeyF')||k('KeyL'),heavy:k('KeyX')||k('KeyK')||k('Mouse2'),sprint:k('ShiftLeft')||k('ShiftRight')||k('PadSprint')||touch.sprint}
}
function stroll(dt){
 const p=b.p,k=input(dt);b.time+=dt;p.step(dt);
 if(k.x||k.z){
  let old=p.phase;p.move(k.x,k.z,view.inside?2.33:k.sprint?6.9:4.65,dt);
  p.yaw+=Battle.wrap(Math.atan2(k.x,k.z)-p.yaw)*dt*17;
  if(floor(old/PI)!==floor(p.phase/PI)){
   if(!view.inside)view.event('step',p);SFX.play(view.inside?'wood':'step')
  }
 }
 let width=view.inside?2.48:walk===1?4.6:4.75;
 p.x=min(width,max(-width,p.x));p.z=min(view.inside?2.78:38.5,max(view.inside?-2.13:walk===1?33.2:8.7,p.z));
 near=walk===1?p.x<=-2.42:walk===2?p.z<12.6:walk===3?p.z<=-1.35:p.z>=1.82;
}
function insideCamera(){
 const x=b.p.x,z=b.p.z;
 if(view.freeAim||view.pitch){
  const a=view.orbit,s=sin(a),c=cos(a);
  const towardWall=(p,v,low,high)=>v>0?(high-p)/v:v<0?(low-p)/v:Infinity;
  const d=max(.34,min(2.85,towardWall(x,-s,-2.84,2.84),towardWall(z,c,-2.61,3.58)));
  return {eye:[x-s*d,1.89+view.pitch*.38,z+c*d],at:[x+s,1.47-view.pitch*.29,z-c],fov:62}
 }
 return walk===3?{eye:[.73+x*.57,2.12,3.94],at:[x*.84,1.47,min(z-.5,-1.3)],fov:55}:
 {eye:[-.81+x*.58,2.04,-2.98],at:[x*.78,1.27,max(z+.88,1.53)],fov:59}
}
function tick(dt){
 if(walk){stroll(dt);return}
 const controls=input(dt);if(b.tapGuard){controls.guard=true;b.tapGuard=false}
 b.update(dt,controls);
 if(b.practice){
  if(b.done){
   save('lessons',get('lessons',0)|(1<<b.idx));
   if(b.idx===5)donePractice();else preparePractice(b.idx+1)
  }
  return;
 }
 if(!b.p.alive){if((dying+=dt)>1.43)ending(false);return}
 if(b.cp===0){
  if(b.fighting&&!fire){fire=true;SFX.play('flame');hud.toast('火起！　纵火贼就在前头',2.86)}
  if(b.cleared){
   if(!walkT){view.orbit=0;view.pitch=0;view.freeAim=false;hud.toast('陆谦他们还在庙前，回身截住他们！',3.1)}
   walkT+=dt;near=b.p.z<=11.8;
  }
 }else if(b.cleared){
  clearedTime+=dt;
  if(b.cp===1&&clearedTime>1.3)load(2);
  else if(b.cp===2&&clearedTime>1.94)ending(true)
 }
}
function breakFrame(dt){
 const r=breakaway,a=r.a;r.t+=dt;
 const e=min(1,r.t/1.76),s=e*e*(3-2*e),q=r.dir+.45*(s-.5);
 a.t=.035+.93*s;a.run=0;
 view.render(b,dt,1,{eye:[a.x+sin(q)*(3.32-.66*s),1.66-.56*s,a.z+cos(q)*(3.32-.66*s)],at:[a.x,1.34,a.z],fov:43});
 if(e>=1){
  a.t=.98;a.cd=.72;b.p.ifr=max(b.p.ifr,.48);breakaway=null;view.snap=true;
  show('hud',true);show('revelation',false);clearKeys()
 }
}
function frame(ts){
 requestAnimationFrame(frame);
 let dt=min(.099,max(.001,(ts-frameTime)/1000));frameTime=ts;
 pad.update(dt,panel?'panel':base);
 if(base==='home'){snow(dt);return}
 if(panel||base==='end'||base==='load'||!view)return;
 if(breakaway){breakFrame(dt);return}
 let speed=1;
 if(base==='play'){
  if(stop>0){stop-=dt;speed=.035}else if(slow>0){slow-=dt;speed=.42}
  acc+=dt*speed;let step=1/90;
  while(acc>=step&&base==='play'&&!breakaway){acc-=step;tick(step)}
 }else if(scene){scene.t+=dt}
 if(base==='end'||breakaway)return;
 const shot=scene?{...scene,eye:[scene.eye[0]+.24*sin(scene.t*.36),scene.eye[1],scene.eye[2]-.15*sin(scene.t*.5)]}:null;
 view.render(b,dt*max(.32,speed),fire?1:0,shot||(view.inside?insideCamera():null));
 if(base==='play'){hud.update(b,view,dt,near,walk);touch.update(b,walk,near)}
 view.measure(dt);vols();
 if(opt.perf)txt('perf',view.fps+' FPS　'+view.canvas.width+' × '+view.canvas.height)
}
$('stage').addEventListener('webglcontextlost',e=>{e.preventDefault();pause();show('error',true);txt('error','渲染中断，请按 Ctrl + R 重载后续关。')});
// The separate web demo is not packaged in the first chapter Android app.
if(location.hostname==='yangchengzi920.github.io'&&!window.SnowAndroid){
 $('sideStory').href='./demo/';$('sideStory').hidden=false;
}
home();requestAnimationFrame(frame);
})();
