// Run from game root with node tests/pad.cjs. No physical gamepad is needed.
// --preflight verifies the local dependencies without starting the browser.
'use strict';
const path=require('node:path'),url=require('node:url'),fs=require('node:fs');
const entry=path.resolve(__dirname,'../index.html');
const chrome=process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
let playwright;
for(const id of ['playwright',path.join(process.env.USERPROFILE||'', '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')]){
  try{playwright=require(id);break}catch{}
}
if(!playwright)throw new Error('测试需要本机 Playwright，运行游戏不需要。');
for(const file of [entry,path.resolve(__dirname,'../js/pad.js'),chrome])fs.accessSync(file,fs.constants.R_OK);
if(process.argv.includes('--preflight')){console.log('Controller test dependencies OK');process.exit(0)}
(async()=>{
 const browser=await playwright.chromium.launch({executablePath:chrome,headless:true});
 try{
   for(const [width,height] of [[1440,810],[960,540]]){
    const page=await browser.newPage({viewport:{width,height}});
    const errors=[];page.on('pageerror',e=>errors.push(e.stack||e.message));
    // Capture the in-game instance. Do not attach another input listener.
    await page.addInitScript(()=>{
      let Controller;
      Object.defineProperty(window,'SnowPad',{get(){return Controller},set(C){
        Controller=class extends C{constructor(){super();window.testController=this}};
      }});
    });
    await page.goto(url.pathToFileURL(entry).href);
    const results=await page.evaluate(()=>{
      let count=0;
      function assert(ok,...info){if(!ok)throw new Error(JSON.stringify(info));count++}
      const $=s=>document.querySelector(s);
      const testpad={mapping:'standard',index:1,id:'Gamepad TEST',connected:true,
        axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false,value:0}))};
      let pads=[null,testpad];
      Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>pads});
      const c=window.testController;
      const frame=(mode='home',dt=1/60)=>c.update(dt,mode);
      const raw=(i,v)=>{testpad.buttons[i].value=v;testpad.buttons[i].pressed=v>.5};
      const hold=(i,m)=>{raw(i,1);frame(m)};
      const up=(i,m)=>{raw(i,0);frame(m)};
      const tap=(i,m)=>{hold(i,m);up(i,m)};
      frame();
      assert(c.connected,'connection');
      tap(12);assert($('#options.sel'),'menu navigation',$('#menu .sel')?.id);
      tap(0);frame('panel');assert($('#sheet').dataset.list==='settings','settings');
      assert(document.activeElement.id==='odiff','focus',document.activeElement.id);
      const old=$('#odiff').innerText;
      tap(0,'panel');assert($('#odiff').innerText!==old,'change settings');
      for(let j=0;j<6;j++)tap(13,'panel');
      assert(document.activeElement.id==='volume','volume',document.activeElement.id);
      const value=+$('#volume').value;tap(14,'panel');
      assert(+$('#volume').value===value-5,'volume down');
      tap(15,'panel');assert(+$('#volume').value===value,'volume up');
      tap(1,'panel');frame();assert($('#sheet').hidden,'back');
      tap(12);tap(0);frame('panel');
      assert($('#sheet').dataset.list==='chronicle','chronicle');
      const prev=$('#folioList .chosen').innerText;
      tap(5,'panel');assert($('#folioList .chosen').innerText!==prev,'next');
      tap(14,'panel');assert($('#folioList .chosen').innerText===prev,'previous');
      tap(1,'panel');frame();assert($('#sheet').hidden,'close chronicle');
      tap(12);tap(12);tap(0);frame('panel');
      assert($('#sheet').dataset.list==='practice','practice');
      assert(document.activeElement.dataset.lesson==='0','practice focus');
      tap(15,'panel');assert(document.activeElement.dataset.lesson==='1','practice right');
      tap(1,'panel');frame();
      const seen=[];
      for(const type of ['keyup','keydown'])window.addEventListener(type,e=>{seen.push((type==='keyup'?'-':'+')+e.code);e.stopImmediatePropagation()},true);
      frame('play');
      const expected=['KeyE','Space','KeyJ','KeyK','KeyL','KeyQ','ShiftLeft','KeyC','Tab','Escape','ShiftLeft','KeyT','KeyR','KeyF','KeyC','KeyV'];
      for(let i=0;i<16;i++){
        seen.length=0;hold(i,'play');frame('play');frame('play');up(i,'play');
        assert(seen.join(' ')==='+'+expected[i]+' -'+expected[i],'play mapping',i,seen);
      }
      testpad.axes=[.1,-.08,-.12,.03];frame('play');
      assert(!c.x&&!c.forward&&!c.lookX&&!c.lookY,'deadzone');
      testpad.axes=[.8,-.8,-.9,.5];frame('play');
      assert(c.x>.6&&c.forward>.6&&c.lookX<-.7&&c.lookY>.4&&Math.hypot(c.x,c.forward)<=1.00001,'analog');
      testpad.axes.fill(0);
      seen.length=0;hold(6,'play');hold(10,'play');up(6,'play');up(10,'play');
      assert(seen.join(' ')==='+ShiftLeft -ShiftLeft','sprint dedup',seen);
      seen.length=0;hold(0,'story');frame('play');up(0,'play');
      assert(seen.join(' ')==='+Enter -Enter','story A bleed',seen);
      seen.length=0;tap(3,'story');assert(seen.join(' ')==='+KeyF -KeyF','story skip');
      seen.length=0;hold(3,'play');hold(4,'play');pads=[];frame('play');
      assert(!c.connected&&seen.join(' ')==='+KeyK +KeyL -KeyK -KeyL','disconnect',seen);
      seen.length=0;pads=[null,testpad];frame('play');up(3,'play');up(4,'play');assert(!seen.length,'reconnect bleed');
      let active=true;
      Object.defineProperty(document,'hasFocus',{value:()=>active});
      hold(2,'play');active=false;frame('play');hold(3,'play');active=true;frame('play');up(2,'play');up(3,'play');
      assert(seen.join(' ')==='+KeyJ -KeyJ','blur',seen);
      let rumble;
      testpad.vibrationActuator={playEffect(type,options){rumble=[type,options];return Promise.resolve()}};
      c.rumble(.7,100);assert(rumble[0]==='dual-rumble'&&rumble[1].duration===100&&rumble[1].strongMagnitude===.7,'rumble');
      active=false;c.rumble(.9,80);assert(rumble[1].duration===100,'background rumble');
      return count;
    });
    if(errors.length)throw new Error(errors.join('\n'));
    console.log(width+'x'+height+' '+results+' tests OK');
    await page.close();
   }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

