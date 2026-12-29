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
 for(let i=0;i<7;i++){await key('j');await p.waitForTimeout(195)}
 await lesson(2);await p.keyboard.down('k');await p.waitForTimeout(800);await shot('charge');await p.keyboard.up('k');
 await lesson(3);
 const cue=()=>p.waitForFunction(()=>document.querySelector('.warn')?.style.transform.includes('1.21'));
 await cue();await p.keyboard.down('l');await p.waitForFunction(()=>document.getElementById('prompt').innerText.includes('借力'));await p.keyboard.up('l');await key('k');
 await lesson(4);await cue();await p.waitForTimeout(38);await p.keyboard.down('d');await key('Space');await p.keyboard.up('d');
 await lesson(5);await key('k');await p.waitForSelector('#prompt:not([hidden])');await key('e');
 await lesson(6);await key('q');await p.waitForTimeout(317);await shot('return-spear');await p.waitForSelector('#over');
 assert.equal(await p.locator('#endtitle').textContent(),'枪法入门');await shot('practice-clear');
 assert.equal(await p.evaluate(()=>localStorage.getItem('snow-1-checkpoint')),null);
 console.log('场内六式操作、结算及主线存档隔离通过')
}
