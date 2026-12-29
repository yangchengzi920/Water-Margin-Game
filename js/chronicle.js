// Biographical text is written for this adaptation. Combat notes describe in-game behaviour.
(function(){
'use strict';
const cast=[
 {name:'林冲',rank:'豹子头',type:'丈八花枪',line:'教了半辈子的枪棒，今晚却得拿来对付故人。',
 story:'东京八十万禁军枪棒教头。高衙内觊觎林娘子，高俅又设下白虎堂的圈套。林冲刺配沧州，一心只想挨过刑期，回京与妻子相见。接下草料场这份差事时，他甚至想好了来日怎样修屋。',note:'花枪能打到刀锋之外。轻击接重击，留半条体力应变。弹反或完美闪避后，可立刻用重击还手。'},
 {name:'陆谦',rank:'陆虞候',type:'长刀',line:'一个能叫出林冲小名的人，千里迢迢，来取他的性命。',
 story:'与林冲自幼相交，后来投在高太尉门下。先替高衙内支开林冲，又从东京追到沧州。山神庙外，他说起太尉交代的差事时，全没想到隔着一道木门，故人正在听。',note:'留神刀尖的闪光。架刀时用重击破防。半血后，突刺常接横扫，别急着还手。举刀泛红时往侧面闪开。'},
 {name:'富安',rank:'干鸟头',type:'双短刀',line:'京城里的闲汉，最会替衙内出主意。',
 story:'高衙内身边的帮闲，平日惯于穿针引线。林冲妻子遭人调戏，富安便在其中出谋划策。此番他随陆谦来到沧州，想把一场大火变成林冲的死罪。',note:'短刀出手快，常从侧面贴近。让两名敌人都留在视野里，先锁定富安，用长枪拦住他。'},
 {name:'差拨',rank:'牢城营',type:'军刀',line:'一处看起来能避风雪的差事，偏偏是他递来的。',
 story:'沧州牢城营里管束配军的差役。收了京中来客的好处，便与管营一起将林冲调去草料场。小酒店里的一席密谈，早叫李小二记在心上。',note:'他会扛住轻击，蓄力挥刀。红光重劈不可硬接，闪到身侧，等刀落地再蓄力破阵。'}
];
const $=id=>document.getElementById(id);
function openPage(i){
 i=(i+cast.length)%cast.length;
 const c=cast[i],panel=$('folio');
 panel.innerHTML='<div class="paperArt" aria-label="'+c.name+'画像" style="background-position:'+((i%2)*100)+'% '+(i>1?100:0)+'%"></div><div class="life"><small>沧州人物志　　　〇'+['一','二','三','四'][i]+'</small><h3>'+c.name+'<em>'+c.rank+'</em></h3><div class="ruling"></div><p class="verse">'+c.line+'</p><p>'+c.story+'</p><div class="method"><b>'+c.type+'</b>'+c.note+'</div></div>';
 document.querySelectorAll('#folioList button').forEach((k,n)=>k.classList.toggle('chosen',i===n));
}
window.openChronicle=function(modal,back){
 let page=0;
 const content='<div id="folio"></div><div id="folioList">'+cast.map(a=>'<button>'+a.name+'</button>').join('')+'</div>';
 function turn(n){page=(n+4)%4;openPage(page);SFX.play('page')}
 modal('',content,[['上页',()=>turn(page-1)],['合卷',back],['下页',()=>turn(page+1)]],back,'chronicle');
 document.querySelectorAll('#folioList button').forEach((k,n)=>k.onclick=()=>turn(n));openPage(0);
 return n=>turn(page+n)
};
})();
