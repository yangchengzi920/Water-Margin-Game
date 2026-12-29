module.exports=async(p)=>{
 const err=[];p.on('pageerror',e=>err.push(e.message));p.setDefaultTimeout(14000);
 const shot=async n=>{await p.waitForTimeout(195);await p.screenshot({path:'tests/output/'+n+'.jpg',quality:92})};
 const key=async x=>p.keyboard.press(x);
 async function hold(k){await p.keyboard.down(k); await p.waitForSelector('#prompt:not([hidden])',{timeout:9000}); await p.keyboard.up(k)}
 const lines=async (n,base)=>{for(let j=0;j<n;j++){await p.waitForSelector('#dialog');await shot(base+j);await key('Enter')}await p.waitForSelector('#hud')};
 await p.locator('#options').click();await p.locator('#operf').click();await p.locator('#odiff').click();await p.locator('#odiff').click();await key('Escape');await p.locator('#new').click();
 await lines(3,'intro');await shot('walk');await hold('a');await key('e');await lines(2,'ruins');await p.keyboard.down('Shift');await hold('w');await p.keyboard.up('Shift');await shot('gate');await key('e');await lines(2,'inside');
 await shot('room');await hold('w');await key('e');await lines(2,'wine');await shot('roomdoor');await hold('w');await key('e');await lines(4,'conspire');await shot('chase');await key('Escape');console.log('Prologue done',JSON.stringify(err),await p.locator('#detail').textContent());
 await key('Escape');let turn=0,last='';for(let i=0;i<550;i++){
 let s=await p.evaluate(()=>[document.querySelector('#task').textContent,document.querySelector('#remaining').textContent,document.querySelector('#hpvalue').textContent,document.querySelector('#perf').textContent,document.querySelector('#dialog').hidden,document.querySelector('#over').hidden,document.querySelector('#prompt').hidden?'':document.querySelector('#prompt').innerText,document.querySelector('#skill').className,document.querySelector('#error').innerText,document.querySelector('#bosshp').style.transform]);
 if(i%40===0||last!==s[0])console.log(i,JSON.stringify(s));
 if(last!==s[0]){last=s[0];await shot('flow'+(turn++))}
 if(!s[5])break;
 if(!s[4]){await shot('scene'+turn);await key('f');await p.waitForTimeout(150);continue}
 if(s[0].includes('山门')){await key('v');await hold('w');await key('e');continue}
 if(s[7].includes('ready'))await key('q');else if(s[6].includes('追击'))await key('e');else await key(i%6?'j':'k');
 if(s[2].split(' ')[0]<59&&i%4===0)await key('r');
 if(i%38===3)await shot('combat'+i);
 await p.waitForTimeout(128);
 }
 await shot('finish');
 console.log('Ending',await p.locator('#endtitle').textContent(),await p.locator('#summary').textContent(),JSON.stringify(err));if(!((await p.locator('#endtitle').textContent()).includes('雪夜')))throw Error('没有通关');await p.reload();await p.locator('#continue').click();await p.waitForSelector('#hud');await shot('rematch');
 console.log('continue test',await p.locator('#task').textContent());if(err.length)throw Error(err.join(','));if(!(await p.locator('#task').textContent()).includes('陆谦'))throw Error('无法续关');
}
