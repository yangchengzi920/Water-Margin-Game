// A portable snapshot of story and training progress. Graphics and bindings stay on this PC.
(function(){
 'use strict';
 const fields=['kills','deflects','dodges','combo','falls','elapsed'];
 function check(ok){if(!ok)throw Error('存档无效')}
 function number(n,last=1e9,fraction=false){
  check((fraction?Number.isFinite(n):Number.isInteger(n))&&n>=0&&n<=last);return n
 }
 function stage(c){
  if(!c)return null;
  const cp=number(c.cp,2),walk=number(c.walk??0,cp?0:4),stats={};
  check(typeof c.won==='boolean'&&(!c.won||cp===2));
  for(const key of fields)stats[key]=number(c.stats?.[key]??0,1e9,key==='elapsed');
  return {cp,walk,won:c.won,stats}
 }
 function read(d){
  check(d?.format==='snow-chapter-1'&&typeof d.hero==='boolean');
  const checkpoint=stage(d.checkpoint),lessons=number(d.lessons,63),trialTime=number(d.trialTime,1e9,true);
  check(checkpoint||lessons||d.hero);
  return {checkpoint,lessons,trialTime,hero:d.hero||!!checkpoint?.won};
 }
 function download(data){
  if(window.SnowAndroid?.exportSave){window.SnowAndroid.exportSave(JSON.stringify(data,null,2));return}
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);
  a.download='风雪山神庙_存档_'+new Date().toISOString().slice(0,10)+'.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 function merge(current,next){
  const best=Math.min(current.trialTime||Infinity,next.trialTime||Infinity);
  const combined={hero:!!(next.hero||current.hero),lessons:next.lessons|current.lessons,trialTime:best===Infinity?0:best,checkpoint:next.checkpoint||current.checkpoint};
  const old=[];
  try{
   for(const [key,value] of Object.entries(combined)){
    const name='snow-1-'+key;old.push([name,localStorage.getItem(name)]);localStorage.setItem(name,JSON.stringify(value))
   }
  }catch(e){
   for(const [key,val] of old.reverse())try{if(val===null)localStorage.removeItem(key);else localStorage.setItem(key,val)}catch{}
   throw e
  }
  return combined.checkpoint
 }
 function open({get,checkpoint,modal,settings,home,apply}){
  const current={format:'snow-chapter-1',checkpoint,hero:get('hero',false),lessons:get('lessons',0),trialTime:get('trialTime',0)};
  function describe(data){
   const c=data.checkpoint;
   const name=!c?'尚未入关':c.won?'第一回已通关':c.walk?['','雪压草厅','上山借宿','庙中饮酒','隔门听计'][c.walk]:['草料场伏兵','差拨与富安','决战陆谦'][c.cp];
   return name+'　·　演武 '+(data.lessons.toString(2).split('1').length-1)+' / 6'
  }
  function menu(msg=''){
   const body='<p>'+describe(current)+'</p><p class="notes">'+(msg||'迁移游戏前，先导出存档。在新目录启动游戏后，选择导入存档，读回上次的落脚处。')+'</p>';
   modal('风 雪 行 记',body,[['返回',settings],['导出存档',()=>{
    if(!current.checkpoint&&!current.hero&&!current.lessons)return menu('暂时没有进度。入关或完成一次演武后即可导出。');
    download(current)
   }],['导入存档',pick]],settings,'records')
  }
  function pick(){
   const input=document.createElement('input');input.type='file';input.accept='.json,application/json';
   input.onchange=async()=>{
    const file=input.files?.[0];if(!file)return;
    try{
     check(file.size<16384);
     const next=read(JSON.parse((await file.text()).replace(/^\uFEFF/,'')));
     modal('读 取 行 记','<p>'+describe(next)+'</p><p class="notes">'+(next.checkpoint?'将替换当前剧情落脚处。':'保留当前剧情落脚处。')+'已习招式和通关解锁会合并，一命挑战保留更快的纪录。</p>',
      [['取消',menu],['确认导入',()=>{
       try{apply(merge(current,next));home()}catch{menu('无法保存。请检查 Chrome 是否允许本地存储。')}
      }]],menu,'records')
    }catch{menu('无法识别此文件，原进度已保留。请选用本作导出的 JSON 存档。')}
   };
   input.click()
  }
  menu()
 }
 window.SnowRecords={open,stage}
})();
