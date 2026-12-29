const assert=require('node:assert/strict');
module.exports=async p=>{
 p.setDefaultTimeout(16000);
 let shot=async n=>{await p.waitForTimeout(180);await p.screenshot({path:'tests/output/'+n+'.jpg',quality:93})};
 const key=async k=>p.keyboard.press(k);
 await shot('title');
 await p.locator('#codex').click();await p.waitForTimeout(350);await shot('lin');await key('ArrowRight');await shot('lu');await key('Escape');
 await p.locator('#manual').click();await shot('keys');await key('Escape');
 await p.locator('#practice').click();await shot('lessons');await p.locator('.lessonJump').first().click();
 await p.waitForSelector('#hud');await shot('lesson1');
 const lesson=async n=>p.waitForFunction(i=>document.getElementById('remaining').textContent.includes('第 '+i+' /'),n);
 for(let i=0;i<14;i++){
  await key('z');await p.waitForTimeout(168);
  if((await p.locator('#guide').innerText()).includes('已掌握'))break;
 }
 await lesson(2);await p.keyboard.down('x');
 await p.waitForFunction(()=>document.querySelector('#prompt:not([hidden])')?.innerText.includes('蓄'));
 await shot('charge');await lesson(3);await p.keyboard.up('x');
 const cue=word=>p.waitForFunction(s=>document.querySelector('#guide.timing')?.innerText.includes(s),word);
 await cue('弹反');await key('f');
 await p.waitForFunction(()=>document.querySelector('#prompt:not([hidden])')?.innerText.includes('借力'));await key('x');
 await lesson(4);await cue('现在闪');await p.keyboard.down('d');await key('Shift');await p.keyboard.up('d');
 await p.waitForFunction(()=>document.querySelector('#guide')?.innerText.includes('已掌握')&&document.querySelector('#task')?.textContent.includes('完美闪避'));
 await lesson(5);await key('x');await p.waitForSelector('#prompt:not([hidden])');await key('e');
 await lesson(6);await key('q');await p.waitForTimeout(317);await shot('return-spear');await p.waitForSelector('#over');
 assert.equal(await p.locator('#endtitle').textContent(),'枪法入门');await shot('practice-clear');
 assert.equal(await p.evaluate(()=>localStorage.getItem('snow-1-checkpoint')),null);
 assert.match(await p.locator('#summary').innerText(),/弹反 1.*完美闪避 1/);
 assert.equal(await p.evaluate(()=>localStorage.getItem('snow-1-lessons')),'63');
 console.log('Z、X、F、D + Shift、E 和 Q 六式、弹反与完美闪避结算及主线存档隔离通过')
}
