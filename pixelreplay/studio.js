'use strict';
const $=id=>document.getElementById(id);
const colors=['#29223f','#625879','#aaa4bd','#ffffff','#ffb797','#ef694b','#ed466e','#ff90bd','#ffcf68','#fff2a8','#92d86e','#32ad87','#31d2cc','#92e3ff','#4183e8','#633fd3','#a379f7','#e1bcff'];
const art=[
'................',
'..y.........w...',
'.yyy...vvvv.....',
'..y..vv....vv...',
'....k........k..',
'....kokkkkkkok..',
'...kooooooooook.',
'...kooyoooyooak.',
'...kokoooookook.',
'...kppwwkwwwppk.',
'....koowwwwook..',
'...v.kkkkkkkk.v.',
'....vvbbbbwvv...',
'......vvvv..yyy.',
'....w........y..',
'................'
];
const ink={k:colors[0],v:colors[15],w:colors[3],o:'#ff9b4a',p:colors[7],y:colors[8],a:colors[4],b:colors[12],'.':null};
const sprite=art.join('').split('').map(c=>ink[c]);
const grid=$('grid'),key='pixelreplay-v1';
const pixels=Array(256).fill(null), cells=[];
let undoStack=[],redoStack=[],active=null,tool='pen',color=colors[15],focusIndex=0;
let playback=null,frame=0;
const say=text=>$('status').textContent=text;
const validColor=c=>c===null || (typeof c==='string' && /^#[0-9a-f]{6}$/.test(c));
for(let i=0;i<256;i++){
  const cell=document.createElement('div');
  cell.dataset.index=i;cell.className='cell';cell.tabIndex=i===0?0:-1;
  cell.setAttribute('role','gridcell');
  cell.setAttribute('aria-label','Column '+(i%16+1)+', row '+(1+(i>>4)));
  cell.style.setProperty('--tile',(i+(i>>4))%2?'#f3f1f8':'#fff');
  cells.push(cell);grid.append(cell);
  const preview=document.createElement('span');
  preview.style.background=sprite[i]||'transparent';$('sprite').append(preview);
}
function display(i,c){
  if(c)cells[i].style.setProperty('--pixel',c);
  else cells[i].style.removeProperty('--pixel');
}
function write(i,c){pixels[i]=c;display(i,c)}
function select(t){
  if(playback||active)return;
  tool=t;
  for(const id of ['pen','eraser','fill'])$(id).setAttribute('aria-pressed',t===id);
}
function choose(c){
  if(playback||active)return;
  color=c;$('custom').value=c;$('hex').textContent=c.toUpperCase();
  for(const b of $('palette').children)b.setAttribute('aria-pressed',b.dataset.color===c);
  if(tool==='eraser')select('pen');
}
for(const c of colors){
  const b=document.createElement('button');
  b.dataset.color=c;b.style.background=c;b.title=c;b.setAttribute('aria-label','Paint '+c);
  b.onclick=()=>choose(c);
  $('palette').append(b);
}
for(const id of ['pen','eraser','fill'])$(id).onclick=()=>select(id);
$('custom').oninput=e=>choose(e.target.value);
$('lines').onchange=e=>grid.classList.toggle('plain',!e.target.checked);
function controls(){
  const locked=!!playback || !!active;
  for(const b of document.querySelectorAll('#kit button, #custom, #clear, #sample, #export'))b.disabled=locked;
  $('undo').disabled=locked || !undoStack.length;
  $('redo').disabled=locked || !redoStack.length;
  $('replay').disabled=!!active || !undoStack.length;
  $('replay').textContent=playback?'■  Stop':'▶  Replay';
  $('count').textContent=pixels.filter(Boolean).length+' pixels';
  $('strokes').textContent=undoStack.length+(undoStack.length===1?' stroke':' strokes');
  grid.classList.toggle('locked',!!playback);
}
function save(){
  try{
    localStorage.setItem(key,JSON.stringify({pixels,undoStack,redoStack}));
    $('saved').textContent='✓ Saved locally';
  }catch{
    $('saved').textContent='Memory only';
    say('Storage unavailable. Export before leaving.');
  }
}
function restore(){
  try{
    const raw=localStorage.getItem(key);
    if(!raw)return;
    const data=JSON.parse(raw), state=Array(256).fill(null);
    if(!Array.isArray(data.pixels)||data.pixels.length!==256||!Array.isArray(data.undoStack)||!Array.isArray(data.redoStack))throw Error();
    // Validate both branches against a scratch canvas before installing any data.
    const check=stroke=>{
      if(!Array.isArray(stroke)||!stroke.length||stroke.length>256)throw Error();
      const used=new Set();
      for(const {i,before,after} of stroke){
        if(!Number.isInteger(i)||i<0||i>255||used.has(i)||state[i]!==before||!validColor(after))throw Error();
        used.add(i);state[i]=after;
      }
    };
    data.undoStack.forEach(check);
    if(state.some((c,i)=>data.pixels[i]!==c))throw Error();
    data.redoStack.slice().reverse().forEach(check);
    undoStack=data.undoStack;redoStack=data.redoStack;
    data.pixels.forEach((c,i)=>write(i,c));
    $('saved').textContent='✓ Restored';
    say('Artwork and history restored.');
  }catch{say('Could not restore. Starting blank.')}
}
function commit(stroke){
  if(stroke.length){
    undoStack.push(stroke);redoStack=[];
    $('progress').style.width='0';
    say('Ready to replay.');save();
  }
  controls();
}
function travel(redo){
  if(active||playback)return;
  const stroke=(redo?redoStack:undoStack).pop();
  if(!stroke)return;
  for(const change of stroke)write(change.i,redo?change.after:change.before);
  (redo?undoStack:redoStack).push(stroke);
  $('progress').style.width='0';say(redo?'Stroke restored.':'Stroke undone.');controls();save();
}
$('undo').onclick=()=>travel(false);$('redo').onclick=()=>travel(true);
document.addEventListener('keydown',e=>{
  if(!(e.ctrlKey||e.metaKey))return;
  const k=e.key.toLowerCase();
  if(k==='z'||k==='y'){e.preventDefault();travel(k==='y'||e.shiftKey)}
});
function change(i,after){
  if(active.edits.has(i)||pixels[i]===after)return;
  active.edits.set(i,{i,before:pixels[i],after});
  write(i,after);
}
function flood(start){
  const old=pixels[start], queue=[start];
  if(old===color)return;
  while(queue.length){
    const i=queue.pop();
    if(pixels[i]!==old)continue;
    change(i,color);
    if(i%16)queue.push(i-1);
    if(i%16!==15)queue.push(i+1);
    if(i>=16)queue.push(i-16);
    if(i<240)queue.push(i+16);
  }
}
function paint(i){
  if(i===null){active.last=null;return}
  if(tool==='fill')return;
  const from=active.last??i, dx=i%16-from%16,dy=(i>>4)-(from>>4);
  const steps=Math.max(1,Math.abs(dx),Math.abs(dy));
  for(let j=0;j<=steps;j++){
    const x=Math.round(from%16+dx*j/steps), y=Math.round((from>>4)+dy*j/steps);
    change(y*16+x,tool==='eraser'?null:color);
  }
  active.last=i;
}
function begin(i,pointer){
  if(active||playback)return;
  active={edits:new Map(),pointer,last:null};
  controls();
  if(tool==='fill')flood(i);else paint(i);
}
function end(){
  if(!active)return;
  const edits=[...active.edits.values()];active=null;
  commit(edits);
}
function indexAt(e){
  const r=grid.getBoundingClientRect();
  const x=Math.floor((e.clientX-r.left)*16/r.width),y=Math.floor((e.clientY-r.top)*16/r.height);
  return x<0||x>=16||y<0||y>=16?null:y*16+x;
}
function cursor(i,focus=false){
  $('position').textContent=i===null?'X —   Y —':'X '+(i%16+1)+'   Y '+((i>>4)+1);
  if(focus){
    cells[focusIndex].tabIndex=-1;cells[i].tabIndex=0;cells[i].focus({preventScroll:true});focusIndex=i;
  }
}
grid.onpointerdown=e=>{
  const i=indexAt(e);
  if(i===null||playback||active||e.button!==0||!e.isPrimary)return;
  e.preventDefault();grid.setPointerCapture(e.pointerId);
  cursor(i,true);begin(i,e.pointerId);
};
grid.onpointermove=e=>{
  const i=indexAt(e);cursor(i);
  if(active?.pointer===e.pointerId)paint(i);
};
grid.onpointerleave=()=>cursor(null);
grid.onpointerup=e=>{
  if(active?.pointer===e.pointerId){paint(indexAt(e));end()}
};
grid.onpointercancel=grid.onlostpointercapture=e=>{if(active?.pointer===e.pointerId)end()};
window.addEventListener('blur',end);
window.addEventListener('pagehide',end);
grid.onkeydown=e=>{
  if(active||playback||e.ctrlKey||e.metaKey)return;
  const i=focusIndex;
  const next={ArrowLeft:i%16?i-1:i,ArrowRight:i%16<15?i+1:i,ArrowUp:i>=16?i-16:i,ArrowDown:i<240?i+16:i};
  if(Object.hasOwn(next,e.key)){e.preventDefault();cursor(next[e.key],true)}
  if(e.key===' '||e.key==='Enter'){e.preventDefault();begin(i,null);end()}
};
function clearBoard(){
  if(playback||active)return;
  const edits=[];
  pixels.forEach((before,i)=>{
    if(before){edits.push({i,before,after:null});write(i,null)}
  });
  commit(edits);
}
$('clear').onclick=clearBoard;
$('sample').onclick=()=>{
  if(playback||active)return;
  clearBoard();
  for(let row=0;row<16;row++){
    const edits=[];
    for(let i=row*16;i<row*16+16;i++){
      const after=sprite[i];
      if(after){edits.push({i,before:null,after});write(i,after)}
    }
    if(edits.length)undoStack.push(edits);
  }
  redoStack=[];controls();say('Orbit cat loaded. Press Replay.');save();
};
function finish(completed){
  cancelAnimationFrame(frame);playback=null;
  pixels.forEach((c,i)=>display(i,c));
  $('progress').style.width=completed?'100%':'0';
  controls();say(completed?'Replay complete.':'Replay stopped.');
}
function animate(time){
  const p=playback;
  if(!p)return;
  p.credit+=Math.min(100,time-p.last)*Number($('speed').value);p.last=time;
  while(p.credit>=p.delay && p.index<p.actions.length){
    p.credit-=p.delay;
    const {i,after}=p.actions[p.index++];display(i,after);
  }
  $('progress').style.width=100*p.index/p.actions.length+'%';
  if(p.index===p.actions.length)finish(true);
  else frame=requestAnimationFrame(animate);
}
$('replay').onclick=()=>{
  if(active||!undoStack.length)return;
  if(playback){finish(false);return}
  const actions=undoStack.flat();
  playback={actions,index:0,credit:0,last:performance.now(),delay:Math.max(8,Math.min(130,4000/actions.length))};
  cells.forEach((_,i)=>display(i,null));controls();say('Playing from the first stroke…');
  frame=requestAnimationFrame(animate);
};
$('export').onclick=()=>{
  if(playback||active)return;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');
  pixels.forEach((c,i)=>{
    if(c){ctx.fillStyle=c;ctx.fillRect((i%16)*32,(i>>4)*32,32,32)}
  });
  const a=document.createElement('a');
  a.download='pixel-replay.png';a.href=canvas.toDataURL();a.click();
};
choose(color);select('pen');restore();controls();
