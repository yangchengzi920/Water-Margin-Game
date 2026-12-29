const assert=require('node:assert/strict');
module.exports=async p=>{
 p.setDefaultTimeout(18000);
 // Seed the last checkpoint in a fresh browser context. The trial must unlock only on victory.
 await p.evaluate(()=>{
  localStorage.setItem('snow-1-checkpoint',JSON.stringify({cp:2,won:false}));
  localStorage.setItem('snow-1-setup',JSON.stringify({diff:0,quality:3,shake:true}));
 });
 await p.reload();await p.locator('#continue').click();await p.waitForSelector('#hud');
 let phase=false;
 for(let i=0;i<300;i++){
  const state=await p.evaluate(()=>{const $=id=>document.getElementById(id);
   return {phase:!$('revelation').hidden,end:!$('over').hidden,prompt:$('prompt').hidden?'':$('prompt').innerText,skill:$('skill').className};
  });
  if(state.end)break;
  if(state.phase){
   phase=true;await p.waitForTimeout(640);await p.screenshot({path:'tests/output/phase2.jpg',quality:94});
   await p.keyboard.press('f');await p.waitForSelector('#hud');continue;
  }
  await p.keyboard.press(state.skill.includes('ready')?'q':state.prompt.includes('追击')?'e':i%6?'j':'k');
  await p.waitForTimeout(128)
 }
 assert.ok(phase,'应进入第二阶段');assert.equal(await p.locator('#endtitle').textContent(),'雪夜上梁山');
 const checkpoint=()=>p.evaluate(()=>localStorage.getItem('snow-1-checkpoint'));
 const saved=await checkpoint();assert.equal(JSON.parse(saved).won,true);
 await p.locator('#endmenu button').last().click();await p.locator('#practice').click();
 await p.getByRole('button',{name:'一命断义'}).click();await p.waitForSelector('#hud');
 await p.waitForFunction(()=>document.getElementById('hpvalue').textContent.trim()==='1 / 1');
 await p.waitForSelector('#over');assert.equal(await p.locator('#endtitle').textContent(),'一招之失');
 assert.equal(await checkpoint(),saved);console.log('陆谦转阶段、跳过近景、解锁一命挑战、挑战失败后保留通关存档通过');
};
