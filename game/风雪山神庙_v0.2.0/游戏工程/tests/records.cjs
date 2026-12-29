const assert=require('node:assert/strict'),fs=require('node:fs');
module.exports=async p=>{
 p.setDefaultTimeout(9000);
 const click=name=>p.getByRole('button',{name,exact:true}).click();
 const menu=async()=>{await p.locator('#options').click();await click('存档管理')};
 await p.evaluate(()=>{
  localStorage.setItem('snow-1-checkpoint',JSON.stringify({cp:0,walk:4,won:false}));
  localStorage.setItem('snow-1-lessons','15');localStorage.setItem('snow-1-hero','true');
  localStorage.setItem('snow-1-trialTime','48.25')
 });await p.reload();await menu();
 await p.screenshot({path:'tests/output/records.jpg'});
 const [download]=await Promise.all([p.waitForEvent('download'),click('导出存档')]);
 const data=fs.readFileSync(await download.path());
 assert.equal(JSON.parse(data).checkpoint.walk,4);
 await p.evaluate(()=>{
  localStorage.setItem('snow-1-checkpoint',JSON.stringify({cp:1,walk:0,won:false}));
  localStorage.setItem('snow-1-lessons','48');localStorage.setItem('snow-1-trialTime','38.54');
  localStorage.setItem('snow-1-hero','false')
 });await p.reload();await menu();
 async function pick(buffer){
  const [chooser]=await Promise.all([p.waitForEvent('filechooser'),click('导入存档')]);
  await chooser.setFiles({name:'save.json',mimeType:'application/json',buffer})
 }
 const cp=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('snow-1-checkpoint')).cp);
 await pick(Buffer.from('{"format":"snow-chapter-1","hero":false,"checkpoint":{"cp":99}}'));
 await p.getByText(/原进度已保留/).waitFor();assert.equal(await cp(),1);
 await pick(data);await click('取消');assert.equal(await cp(),1);
 await pick(data);await click('确认导入');assert.equal(await cp(),0);
 assert.deepEqual(await p.evaluate(()=>['lessons','trialTime','hero'].map(k=>localStorage.getItem('snow-1-'+k))),['63','38.54','true']);
 await p.reload();await p.locator('#continue').click();await p.waitForSelector('#hud');
 await p.waitForTimeout(400);assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('snow-1-checkpoint')).walk),4);
 console.log('存档导出、无效文件保护、取消导入、合并进度、恢复听计节点通过',await p.locator('#task').textContent())
}
