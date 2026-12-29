// Observe the real camera after each rendered frame. Input comes from Chrome
// through Playwright, without changing the game or replacing its event handlers.
const assert=require('node:assert/strict');
module.exports=async p=>{
 p.setDefaultTimeout(20000);
 await p.evaluate(()=>{
  const original=SnowView.prototype.camera;
  const probe=window.cameraProbe={frame:0,light:false,lock:'not requested'};
  SnowView.prototype.camera=function(b,...args){
   const result=original.call(this,b,...args);
   Object.assign(probe,{
    frame:probe.frame+1,orbit:this.orbit,pitch:this.pitch,free:this.freeAim,
    x:this.cam.position.x,y:this.cam.position.y,target:b.lock?.id,px:b.p.x,pz:b.p.z,
    action:b.p.action,light:probe.light||b.p.action==='light'
   });
   return result;
  };
  const stage=document.getElementById('stage');
  if(!stage.requestPointerLock)probe.lock='unsupported';
  else{
   const lock=stage.requestPointerLock;
   stage.requestPointerLock=function(...args){
    probe.lock='requested';return lock.apply(this,args);
   };
   document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement===stage)probe.lock='locked'});
   document.addEventListener('pointerlockerror',()=>{probe.lock='denied'});
  }
 });
 const sample=()=>p.evaluate(()=>window.cameraProbe),key=k=>p.keyboard.press(k);
 const frames=async n=>p.waitForFunction(end=>window.cameraProbe.frame>=end,(await sample()).frame+n);
 const center=async()=>{
  await key('v');
  await p.waitForFunction(()=>!cameraProbe.free&&Math.abs(cameraProbe.orbit)<.01&&Math.abs(cameraProbe.pitch)<.01);
 };
 await p.locator('#practice').click();await p.locator('.lessonJump').first().click();
 await p.waitForSelector('#hud');await p.mouse.move(670,400);await center();await frames(4);
 const start=await sample();
 assert.ok(Number.isInteger(start.target),'initial combat lock');
 assert.equal(await p.evaluate(()=>document.elementFromPoint(670,400)?.id),'stage');
 // Move the mouse without clicking or holding Alt. The camera should leave
 // auto-framing while the weapon still has a target.
 await p.mouse.move(880,400);
 await p.waitForFunction(x=>cameraProbe.free&&cameraProbe.orbit>.1&&Math.abs(cameraProbe.x-x)>.2,start.x);
 const horizontal=await sample();assert.equal(horizontal.target,start.target);
 assert.equal(horizontal.pitch,0);
 await p.mouse.move(880,535);
 await p.waitForFunction(y=>cameraProbe.pitch>.1&&Math.abs(cameraProbe.y-y)>.1,horizontal.y);
 const vertical=await sample();assert.equal(vertical.target,start.target);
 assert.ok(Math.abs(vertical.orbit-horizontal.orbit)<.01);
 await center();assert.equal((await sample()).target,start.target);
 await p.mouse.click(880,535);
 await p.waitForFunction(()=>cameraProbe.light&&['locked','unsupported','denied'].includes(cameraProbe.lock));
 const clicked=await sample();
 await key('p');await p.waitForSelector('#sheet[data-list="pause"]');
 await p.waitForFunction(()=>!document.pointerLockElement);
 const paused=await sample();
 await p.mouse.move(490,230);await p.waitForTimeout(150);
 assert.deepEqual(await sample(),paused,'pause must stop rendering and release mouse capture');
 await key('Escape');await p.waitForFunction(()=>cameraProbe.action==='idle');
 assert.equal((await sample()).free,false,'pause movement must not rotate the camera');
 await key('t');await p.waitForFunction(()=>cameraProbe.target==null);
 await p.mouse.move(690,380);
 await p.waitForFunction(()=>cameraProbe.free&&cameraProbe.orbit>.1&&cameraProbe.pitch>.1);
 await center();assert.equal((await sample()).target,undefined,'V must not select a target');
 await key('t');await p.waitForFunction(id=>cameraProbe.target===id,start.target);
 // Simulate focus loss during a held movement key. Keep it down through
 // resume so the assertion detects missing key cleanup rather than keyup.
 await p.keyboard.down('d');await frames(4);
 await p.evaluate(()=>window.dispatchEvent(new Event('blur')));
 await p.waitForSelector('#sheet[data-list="pause"]');const before=await sample();
 await key('Escape');await frames(6);const after=await sample();await p.keyboard.up('d');
 assert.equal(after.px,before.px,'horizontal movement stuck after blur');
 assert.equal(after.pz,before.pz,'forward movement stuck after blur');
 assert.ok(after.frame>before.frame);
 console.log('鼠标水平、垂直转向，保留目标，锁定与自由视角 V 回正，首击、暂停及失焦清键通过。Pointer Lock',clicked.lock);
};
