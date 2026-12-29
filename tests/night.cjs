const fs=require('node:fs'),url=require('node:url'),path=require('node:path'),assert=require('node:assert/strict');
let pw;
for(const name of ['playwright',path.join(require('node:os').homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')]){
 try{pw=require(name);break}catch{}
}
(async()=>{
 const browser=await pw.chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-webgl','--use-angle=default']});
 try{
 const page=await browser.newPage({viewport:{width:1440,height:810}});
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e)});
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,500))}});
 page.setDefaultTimeout(25000);
 const snap=async name=>page.screenshot({path:'tests/output/night-'+name+'.jpg',quality:95});
 await page.addInitScript(()=>{let C;Object.defineProperty(window,'Duel',{set(Base){C=class extends Base{constructor(...a){super(...a);window.observe=this}}},get(){return C}})});
 await page.goto(process.argv[2]||url.pathToFileURL(path.resolve('demo/index.html')).href);
 await page.waitForSelector('#start:enabled');await page.waitForTimeout(900);await snap('title');
 await page.click('#guide');await page.click('#resume');
 await page.waitForSelector('#play');await page.waitForTimeout(900);await snap('duel');
 await page.keyboard.press('Escape');await page.waitForSelector('#note');await page.click('#resume');
 await page.waitForFunction(()=>window.observe.b.state==='attack'&&window.observe.b.age>.41*window.observe.b.dur);
 await page.keyboard.press('f');await page.waitForTimeout(340);await snap('parry');
 console.log('parry',await page.evaluate(()=>window.observe.stats));
 for(let i=0;i<340;i++){
  const [over,done,d,hp,hp2,action,eta,reward]=await page.evaluate(()=>{
   const {p,b,riposte,done}=window.observe;
   return [!document.querySelector('#note').hidden,done,Math.hypot(p.x-b.x,p.z-b.z),p.hp,b.hp,b.state,b.dur*(b.state==='heavy'?.65:.58)-b.age,riposte]
  });
  if(i%20===0)console.log(i,done,hp,hp2);
  if(over)break;
  if(!done){
   if(action==='heavy'&&eta<.19&&eta>0)await page.keyboard.press('Shift');
   else if(action==='attack'&&eta<.15&&eta>0)await page.keyboard.press('f');
   else if(hp<52&&i%15===0)await page.keyboard.press('r');
   else if(d<3.55||reward)await page.keyboard.press(reward?'x':'z');
   if(d>2.4)await page.keyboard.down('w');else await page.keyboard.up('w')
  }
  await page.waitForTimeout(118)
 }
 await snap('finish');
 const outcome=await page.evaluate(()=>[window.observe.done,document.querySelector('#caption').textContent]);
 console.log('result',outcome);assert.ok(outcome[0]);assert.match(outcome[1],/开|葬/);assert.deepEqual(errors,[]);
 await page.click('#resume');await page.waitForSelector('#play');await page.keyboard.press('p');await page.click('#leave');await page.waitForSelector('#front');console.log('Retry, pause, return OK')
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
