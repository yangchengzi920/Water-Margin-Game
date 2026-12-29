// From project root use node tests/run.cjs or node tests/run.cjs retry
const fs=require('node:fs'),path=require('node:path'),url=require('node:url');
let playwright;
for(const id of ['playwright',path.join(process.env.USERPROFILE||'', '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')]){
 try{playwright=require(id);break}catch{}
}
if(!playwright)throw new Error('自动化测试需要本机 Playwright，运行游戏不需要。');
(async()=>{
 const chrome=process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
 const browser=await playwright.chromium.launch({executablePath:chrome,headless:true,args:['--enable-webgl','--use-angle=default']});
 try{
  fs.mkdirSync('tests/output',{recursive:true});
  const p=await browser.newPage({viewport:{width:1440,height:810}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.stack));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await p.goto(url.pathToFileURL(path.resolve('index.html')).href);
  await require(process.argv[2]==='retry'?'./retry.cjs':'./chapter.cjs')(p);
  if(errors.length)throw Error(errors.join('\n'));
 }finally{await browser.close()}
})().catch(e=>{console.log(e);process.exitCode=1})
