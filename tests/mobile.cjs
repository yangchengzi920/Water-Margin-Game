// node tests/mobile.cjs — use Chromium's touch input pipeline, including simultaneous fingers.
'use strict';
const {strict:assert}=require('node:assert');
const fs=require('node:fs'),path=require('node:path'),url=require('node:url'),os=require('node:os');
let chromium;
for(const name of ['playwright',path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')]){
 try{chromium=require(name).chromium;break}catch{}
}
if(!chromium)throw Error('触屏回归测试需要 Playwright');
const output=path.join(__dirname,'output');
fs.mkdirSync(output,{recursive:true});
(async()=>{
 const browser=await chromium.launch({
  executablePath:process.env.CHROME_PATH||(process.platform==='win32'?'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe':undefined),
  headless:true,args:['--enable-webgl','--use-angle=default']
 });
 const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390},deviceScaleFactor:2});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.stack||e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 page.setDefaultTimeout(18000);
 const input=await page.context().newCDPSession(page);
 const finger=(type,...touchPoints)=>input.send('Input.dispatchTouchEvent',{type,touchPoints});
 const shot=name=>page.screenshot({path:path.join(output,'mobile-'+name+'.jpg'),quality:92});
 const button=name=>page.getByRole('button',{name,exact:true});
 const center=async(selector,id)=>{
  const r=await page.locator(selector).boundingBox();
  assert.ok(r,selector+' is not visible');
  return {id,x:r.x+r.width/2,y:r.y+r.height/2};
 };
 const panel=list=>page.waitForSelector('#sheet:not([hidden])[data-list="'+list+'"]');
 const released=()=>page.waitForFunction(()=>!window.probe.SnowTouch.active.size&&!window.probe.SnowTouch.sprint&&
   !window.probe.SnowTouch.forward&&!window.probe.SnowTouch.x&&!document.querySelector('#touch .pressed'));
 try{
  // Observe the real in-game instances; inputs still originate in Chromium.
  await page.addInitScript(()=>{
   window.probe={};
   for(const name of ['SnowTouch','Training','SnowView']){
    let ctor;
    Object.defineProperty(window,name,{configurable:true,get:()=>ctor,set:Base=>{
     ctor=class extends Base{constructor(...args){super(...args);window.probe[name]=this}};
    }});
   }
  });
  await page.goto(url.pathToFileURL(path.resolve(__dirname,'../index.html')).href);
  assert.deepEqual(await page.evaluate(()=>[innerWidth,innerHeight,document.body.classList.contains('mobile')]),[844,390,true]);
  await shot('home');
  for(const [id,list] of [['manual','manual'],['options','settings'],['codex','chronicle']]){
   await page.locator('#'+id).tap();
   await panel(list);
   if(list==='settings'){
    assert.match(await page.locator('#oquality').innerText(),/流畅/);
    await shot('settings');
   }
   await button(list==='chronicle'?'合卷':'返回').tap();
   await page.waitForSelector('#sheet',{state:'hidden'});
  }
  await page.locator('#practice').tap();await panel('practice');
  assert.equal(await page.locator('.lessonJump').count(),6);
  await shot('lessons');
  await page.locator('[data-lesson="0"]').tap();
  await page.waitForSelector('#touch:not([hidden])');
  await page.waitForFunction(()=>window.probe.Training?.idx===0);
  const bad=await page.locator('#touch button:visible').evaluateAll(buttons=>buttons.filter(el=>{
   const r=el.getBoundingClientRect();
   return r.x<0||r.y<0||r.right>innerWidth||r.bottom>innerHeight||document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)!==el;
  }).map(el=>el.dataset.code));
  assert.deepEqual(bad,[]);
  assert.equal(await page.locator('#touch button:visible').count(),10);
  await shot('practice');
  const stick=await center('#stick',1),pan={id:2,x:380,y:156},roll=await center('[data-code="Space"]',3);
  const from=await page.evaluate(()=>({x:probe.Training.p.x,z:probe.Training.p.z,orbit:probe.SnowView.orbit}));
  await finger('touchStart',stick,pan);
  const moved={...stick,x:stick.x+55},panned={...pan,x:pan.x+82,y:pan.y+25};
  await finger('touchMove',moved,panned);
  await page.waitForFunction(({x,z})=>probe.SnowTouch.active.size===2&&probe.SnowTouch.x>.9&&probe.SnowTouch.sprint&&
      Math.hypot(probe.Training.p.x-x,probe.Training.p.z-z)>.18,from);
  const aim=await page.evaluate(()=>[probe.SnowView.freeAim,probe.SnowView.orbit,probe.SnowView.pitch]);
  assert.ok(aim[0]&&Math.abs(aim[1]-from.orbit)>.4&&aim[2]>.1,JSON.stringify(aim));
  await finger('touchStart',moved,panned,roll);
  await page.waitForFunction(()=>probe.SnowTouch.active.size===3&&probe.Training.p.action==='dodge');
  assert.equal(await page.evaluate(()=>probe.Training.foes[0].x===0&&probe.Training.foes[0].z===-1.1),true);
  await shot('three-fingers');
  await finger('touchEnd');await released();
  await page.locator('[data-code="KeyV"]').tap();
  await page.waitForFunction(()=>!probe.SnowView.freeAim&&probe.SnowView.pitch===0);
  await finger('touchStart',moved,pan);await finger('touchCancel');await released();
  await finger('touchStart',moved,await center('[data-code="KeyP"]',4));
  await panel('pause');await finger('touchEnd');await released();
  assert.equal(await page.locator('#touch').isVisible(),false);
  const pausedTime=await page.evaluate(()=>probe.Training.time);
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(()=>probe.Training.time),pausedTime);
  await button('继续').tap();await page.waitForFunction(t=>probe.Training.time>t,pausedTime);
  await page.locator('[data-code="KeyP"]').tap();await button('返回题页').tap();
  await page.locator('#practice').tap();await page.locator('[data-lesson="3"]').tap();
  await page.waitForSelector('#touch:not([hidden])');
  const dodge=await center('[data-code="Space"]',5);
  await page.waitForFunction(()=>probe.Training.cue==='dodge'&&document.querySelector('[data-code="Space"].lit'));
  await finger('touchStart',dodge);await finger('touchEnd');
  await page.waitForFunction(()=>probe.Training.stats.dodges===1);
  await shot('perfect');
  await page.waitForFunction(()=>probe.Training.idx===4);
  assert.equal(await page.evaluate(()=>localStorage.getItem('snow-1-checkpoint')),null);
  await page.locator('[data-code="KeyP"]').tap();await button('返回题页').tap();
  await page.locator('#new').tap();await page.waitForSelector('#dialog');
  await page.locator('#skip').tap();await page.waitForSelector('#touch:not([hidden])');
  await shot('chapter');
  assert.equal(await page.locator('#error').isVisible(),false);
  assert.deepEqual(errors,[]);
  console.log('844×390 横屏触控通过：菜单、演武、三指移动/视角/闪避、取消触摸、暂停/恢复、完美闪避、故事开场与跳过');
 }catch(err){
  await shot('error');console.error(await page.locator('body').innerText(),errors);throw err
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

