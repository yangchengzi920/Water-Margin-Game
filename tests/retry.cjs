const assert=require('node:assert/strict');
module.exports=async p=>{
 p.setDefaultTimeout(30000);
 const key=k=>p.keyboard.press(k);
 await key('Enter');await p.waitForSelector('#dialog');
 for(let i=0;i<3;i++)await key('Enter');
 await p.waitForSelector('#hud');await p.keyboard.down('a');await p.waitForSelector('#prompt:not([hidden])');await p.keyboard.up('a');await key('e');
 await key('Enter');await key('Enter');
 await p.waitForFunction(()=>document.getElementById('task').textContent.includes('借宿'));
 await p.reload();await p.locator('#continue').click();await p.waitForSelector('#hud');
 await p.waitForFunction(()=>document.getElementById('task').textContent.includes('借宿'));
 console.log('序幕续读通过');
 await key('f');await p.waitForFunction(()=>document.getElementById('task').textContent.includes('纵火贼'));
 await key('Tab');await p.waitForSelector('#sheet');await key('Tab');await key('Escape');await p.waitForSelector('#sheet');
 await p.getByText('设置',{exact:true}).filter({visible:true}).click();await p.locator('#odiff').click();await p.locator('#oquality').click();await key('Escape');await key('Escape');
 await p.waitForSelector('#over');assert.equal(await p.locator('#endtitle').innerText(),'饮恨风雪');
 await key('Enter');await p.waitForSelector('#hud');
 await p.waitForFunction(()=>document.getElementById('hpvalue').textContent.startsWith('150 / 150'));
 console.log('暂停、设置、战败、重试通过')
};
