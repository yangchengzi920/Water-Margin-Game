// W3C standard gamepad layout. One local player, no dependencies or polling timer.
(function (global) {
  'use strict';
  const bit=i=>1<<i;
  const playKeys=[
    ['KeyE',bit(0)],['Space',bit(1)],['KeyJ',bit(2)],['KeyK',bit(3)],
    ['KeyL',bit(4)],['KeyQ',bit(5)],['PadSprint',bit(6)|bit(10)],
    ['KeyC',bit(7)|bit(14)],['KeyT',bit(11)],['KeyR',bit(12)],
    ['KeyF',bit(13)],['KeyV',bit(15)]
  ];
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,Number(n)||0));
  function stick(x,y,dead,curve){
    x=clamp(x,-1,1);y=clamp(y,-1,1);
    const length=Math.hypot(x,y);
    if(length<=dead)return [0,0];
    const k=Math.min(1,(length-dead)/(.965-dead))**curve/length;
    return [x*k,y*k];
  }
  function buttons(pad,before){
    let mask=0;
    for(let i=0;i<16;i++){
      const b=pad.buttons[i];
      if(!b)continue;
      const v=typeof b==='number'?b:b.value;
      const triggerThreshold=(before&bit(i)) ? .34 : .53;
      const down=(i===6||i===7)&&v>0 ? v>=triggerThreshold : b.pressed||v>=.5;
      if(down)mask|=bit(i);
    }
    return mask;
  }
  function key(code,down){
    global.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{
      code,key:code==='Space'?' ':code==='PadSprint'?'Shift':
        code.startsWith('Key')?code.slice(3).toLowerCase():code,
      bubbles:true,cancelable:true
    }));
  }
  function tap(code){key(code,true);key(code,false)}
  const background=()=>document.hidden||!document.hasFocus();
  const usable=p=>p&&p.connected!==false&&p.mapping==='standard';
  class SnowPad {
    constructor(){
      this.x=this.forward=this.lookX=this.lookY=0;
      this.connected=false;
      this.pad=null;this.mode='';this.held=new Set();
      this.before=0;this.direction='';this.repeat=0;
      this.sleeping=false;this.panelRoot=null;this.cursor=null;
      global.addEventListener('blur',()=>this.rest());
      document.addEventListener('visibilitychange',()=>{if(document.hidden)this.rest()});
      global.addEventListener('gamepaddisconnected',e=>{
        if(e.gamepad.index===this.pad?.index)this.disconnect();
      });
    }
    release(){
      for(const code of this.held)key(code,false);
      this.held.clear();
      this.x=this.forward=this.lookX=this.lookY=0;
      this.direction='';this.repeat=0;
      this.unmark();this.panelRoot=null;
    }
    rest(){
      if(this.sleeping)return;
      this.release();this.sleeping=true;
      try{this.pad?.vibrationActuator?.reset?.()?.catch?.(()=>{})}catch{}
    }
    disconnect(){
      this.rest();this.pad=null;this.connected=false;this.before=0;
    }
    rumble(strength,durationMs){
      if(!this.connected||this.sleeping||background())return;
      const level=clamp(strength,0,1),time=clamp(durationMs,0,500);
      if(!level||!time)return;
      try{
        const motor=this.pad.vibrationActuator||this.pad.hapticActuators?.[0];
        const effect=motor?.playEffect?motor.playEffect('dual-rumble',{
          duration:time,startDelay:0,strongMagnitude:level,weakMagnitude:.84*Math.sqrt(level)
        }):motor?.pulse?.(level,time);
        effect?.catch?.(()=>{});
      }catch{} // Optional hardware, including controllers that deny haptics.
    }
    unmark(){
      if(this.cursor){
        this.cursor.style.outline=this.prevOutline;
        this.cursor.style.outlineOffset=this.prevOffset;
        this.cursor=null;
      }
    }
    mark(node){
      if(!node)return;
      if(this.cursor!==node){
        this.unmark();this.cursor=node;
        this.prevOutline=node.style.outline;this.prevOffset=node.style.outlineOffset;
        node.style.outline='2px solid #f0cf8f';node.style.outlineOffset='3px';
      }
      node.focus({preventScroll:true});
      node.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    panel(dir,pressed){
      if(pressed&(bit(1)|bit(9))){tap('Escape');return}
      const sheet=document.getElementById('sheet');
      if(!sheet||sheet.hidden)return;
      const root=sheet.querySelector('#actions button');
      const changed=this.panelRoot!==root;
      if(!changed&&!pressed&&!dir)return;
      this.panelRoot=root;
      const items=Array.from(sheet.querySelectorAll('button,input[type=range]'))
        .filter(n=>!n.disabled&&n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden');
      if(!items.length)return;
      const book=sheet.dataset.list==='chronicle';
      let current=items.includes(document.activeElement)?document.activeElement:
        (book?sheet.querySelector('#folioList .chosen'):null)||items[0];
      if(changed)this.mark(current);
      if(book){
        const page=pressed&bit(4)?'Left':pressed&bit(5)?'Right':dir;
        if(page==='Left'||page==='Right'){
          tap('Arrow'+page);
          this.mark(sheet.querySelector('#folioList .chosen'));
          return;
        }
      }
      if(pressed&bit(0)){current.click();return}
      if(!dir)return;
      const horizontal=dir==='Left'||dir==='Right';
      const sign=dir==='Up'||dir==='Left'?-1:1;
      if(horizontal&&current.type==='range'){
        this.mark(current);
        current.value=String(+current.value+sign*5);
        current.dispatchEvent(new Event('input',{bubbles:true}));
        return;
      }
      // Navigate the actual button grid, including narrow layouts that wrap.
      const center=n=>{
        const r=n.getBoundingClientRect();
        return horizontal?[r.left+r.width/2,r.top+r.height/2]:[r.top+r.height/2,r.left+r.width/2];
      };
      const [x,y]=center(current);
      let dest,best=Infinity;
      for(const item of items){
        if(item===current)continue;
        const [a,b]=center(item),d=(a-x)*sign;
        if(d<3)continue;
        const cross=Math.abs(b-y);
        if(horizontal&&cross>22)continue;
        const score=d+cross*(horizontal?4:.85);
        if(score<best){dest=item;best=score}
      }
      this.mark(dest||items[(items.indexOf(current)+sign+items.length)%items.length]);
    }
    navigate(dt,bits,axes){
      let d=bits&bit(12)?'Up':bits&bit(13)?'Down':
        bits&bit(14)?'Left':bits&bit(15)?'Right':'';
      if(!d){
        const x=axes[0]||0,y=axes[1]||0,a=Math.abs(x)>Math.abs(y);
        if(Math.abs(a?x:y)>(this.direction ? .34 : .57))d=a?(x<0?'Left':'Right'):(y<0?'Up':'Down');
      }
      if(d!==this.direction){
        this.direction=d;this.repeat=.4;
        return d;
      }
      if(d&&(this.repeat-=clamp(dt,0,.1))<=0){this.repeat=.127;return d}
      return '';
    }
    update(dt,mode){
      let list;
      try{list=navigator.getGamepads?.()}catch{}
      let p=this.pad&&list?.[this.pad.index];
      if(!usable(p)){
        p=null;
        for(let i=0;list&&i<list.length;i++)if(usable(list[i])){p=list[i];break}
      }
      if(!p){if(this.connected)this.disconnect();return}
      if(this.connected&&(p.index!==this.pad.index||p.id!==this.pad.id))this.disconnect();
      this.pad=p;this.connected=true;
      if(background()){this.rest();return}
      const bits=buttons(p,this.before),pressed=this.sleeping?0:bits&~this.before;
      this.sleeping=false;this.before=bits;
      if(this.mode!==mode){this.release();this.mode=mode}
      if(mode==='load')return;
      if(mode==='panel'||mode==='home'||mode==='end'){
        const dir=this.navigate(dt,bits,p.axes);
        if(mode==='panel')this.panel(dir,pressed);
        else if(pressed&bit(0))tap('Enter');
        else if(dir)tap(dir==='Up'||dir==='Left'?'ArrowUp':'ArrowDown');
        return;
      }
      if(pressed&bit(9)){this.release();tap('Escape');return}
      if(mode==='story'){
        if(pressed&(bit(3)|bit(13)))tap('KeyF');
        else if(pressed&bit(0))tap('Enter');
        return;
      }
      if(mode!=='play')return;
      if(pressed&bit(8)){this.release();tap('Tab');return}
      const [x,y]=stick(p.axes[0],p.axes[1],.18,1.09);
      this.x=x;this.forward=-y;
      [this.lookX,this.lookY]=stick(p.axes[2],p.axes[3],.153,1.43);
      // Only a fresh edge presses a key. A held button cannot leak across a
      // dialogue, pause screen, reconnection or focus change into gameplay.
      for(const [code,mask] of playKeys){
        if((pressed&mask)&&!this.held.has(code)){
          this.held.add(code);key(code,true);
        }else if(!(bits&mask)&&this.held.delete(code))key(code,false);
      }
    }
  }
  global.SnowPad=SnowPad;
})(window);
