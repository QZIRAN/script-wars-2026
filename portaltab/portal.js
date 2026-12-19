'use strict';
const $=id=>document.getElementById(id);
const canvas=$('court'), ctx=canvas.getContext('2d');
const id=crypto.randomUUID(), birth=performance.timeOrigin;
let box=bounds(), gate=null, peer=null, seen=0;
let ball=spawn(box), aim=null, trail=[], trips=0, revision=0, writer=id;
let channel, pulse, frame, watchdog, previous=0, backdrop, lastView='';
let mutedIntro=false;
function post(kind,fields={}){
  channel?.postMessage({kind,id,birth,...fields});
}
function announce(){
  box=bounds();
  gate=aperture(box,peer?.box);
  post('pulse',{box});
  refresh();
}
function refresh(){
  const state=gate?'connected':peer?'align':'solo';
  const signature=[state,gate?.side,gate?.vertical,peer?.id,!!ball,mutedIntro].join();
  if(signature===lastView)return;
  lastView=signature;
  $('identity').textContent='ID '+id.slice(0,5)+(peer?' / '+peer.id.slice(0,5):'');
  const arrow=gate?.vertical?(gate.side===1?'Linked ↓':'↑ Linked'):(gate?.side===1?'Linked →':'← Linked');
  $('status').textContent=gate?arrow:peer?'Peer detected':'● Solo';
  $('status').classList.toggle('active',!!gate);
  $('intro').hidden=!!gate || mutedIntro;
  $('transit').hidden=!!ball || !gate;
  $('open').hidden=!!peer;
  $('title').textContent=peer?'Align the windows':'Open a second court';
  $('help').textContent=peer?'Place windows side by side or stack them vertically, with the edges nearly touching.':'Place two windows side by side to connect their edges.';
  $('tip').textContent=ball?'Drag anywhere to launch':'Reset to bring the ball here';
}
function lost(){
  gate=peer=aim=null;revision=trips=0;writer=id;
  if(!ball)ball=spawn(box);
  ball.x=limit(ball.x,radius,box.w-radius);
  mutedIntro=false;refresh();
}
function accept(message){
  if(message.revision<revision || (message.revision===revision && message.id<=writer))return false;
  revision=message.revision;writer=message.id;
  trips=message.trips;trail=[];aim=null;
  return true;
}
function message({data:m}){
  if(!m || m.id===id || (peer && peer.id!==m.id))return;
  if(m.kind==='pulse'){
    const fresh=!peer;
    peer={id:m.id,box:m.box};
    seen=performance.now();
    gate=aperture(box,peer.box);
    if(fresh){
      // Both pages elect the older court, irrespective of message order.
      const first=birth<m.birth || (birth===m.birth && id<m.id);
      ball=first?(ball||spawn(box)):null;
      aim=null;trail=[];revision=trips=0;writer=first?id:m.id;mutedIntro=false;
      announce();
    }
  }else if(peer && m.kind==='bye')lost();
  else if(peer && m.to===id && (m.kind==='cross'||m.kind==='reset') && accept(m)){
    if(m.kind==='reset')ball=null;
    else{
      box=bounds();
      ball=receive(m,box);
      // Advance the remainder of the sender frame exactly once.
      advance(ball,m.remaining,box,null);
      previous=performance.now();
    }
  }
  refresh();
}
function transfer(hit){
  const outgoing=ball;
  ball=null;trail=[];aim=null;
  revision++;trips++;writer=id;
  post('cross',{to:peer.id,revision,trips,direction:hit.direction,over:hit.over,
    remaining:hit.remaining,vertical:gate.vertical,screenX:box.x+outgoing.x,screenY:box.y+outgoing.y,vx:outgoing.vx,vy:outgoing.vy});
  refresh();
}
function reset(){
  ball=spawn(box);aim=null;trail=[];trips=0;
  if(peer)post('reset',{to:peer.id,revision:++revision,trips});
  writer=id;mutedIntro=false;
  refresh();
}
$('reset').onclick=reset;
$('open').onclick=()=>{
  const width=Math.max(350,Math.min(850,screen.availWidth-outerWidth-16));
  const left=screenX+outerWidth+width<=screen.availWidth?screenX+outerWidth:Math.max(0,screenX-width);
  const other=window.open(location.href,'_blank',`popup,width=${width},height=${Math.max(400,innerHeight)},left=${left},top=${screenY}`);
  if(!other)$('help').textContent='Popup blocked. Open this same URL in another window and place it beside this one.';
};
canvas.onpointerdown=e=>{
  if(!ball||e.button!==0||!e.isPrimary)return;
  canvas.setPointerCapture(e.pointerId);
  const start={x:limit(e.clientX,radius,box.w-radius),y:limit(e.clientY,radius,box.h-radius)};
  aim={start,end:start,pointer:e.pointerId};trail=[];
};
canvas.onpointermove=e=>{
  if(aim?.pointer===e.pointerId)aim.end={x:e.clientX,y:e.clientY};
};
canvas.onpointerup=e=>{
  if(aim?.pointer!==e.pointerId)return;
  const next=launch(aim.start,{x:e.clientX,y:e.clientY});
  if(next){ball=next;mutedIntro=!gate;refresh()}
  aim=null;
};
canvas.onpointercancel=canvas.onlostpointercapture=()=>{aim=null};
function resize(){
  box=bounds();
  const scale=Math.min(2,devicePixelRatio);
  canvas.width=box.w*scale;canvas.height=box.h*scale;
  ctx.setTransform(scale,0,0,scale,0,0);
  if(ball){
    ball.x=limit(ball.x,radius,box.w-radius);
    ball.y=limit(ball.y,radius,box.h-radius);
  }
  makeBackdrop();announce();
}
function start(){
  if(channel)return;
  channel=new BroadcastChannel('portaltab-twincourts-v1');
  channel.onmessage=message;
  resize();
  pulse=setInterval(()=>{
    if(peer&&performance.now()-seen>1350)lost();
    announce();
  },180);
  previous=performance.now();frame=requestAnimationFrame(loop);
  // Some browsers throttle an unfocused popup's animation frames to 1 Hz.
  // Use the same physics clock for both callbacks to avoid double advances.
  watchdog=setInterval(()=>{
    const now=performance.now();
    if(!document.hidden && now-previous>48)simulate(now);
  },32);
}
function stop(){
  if(!channel)return;
  post('bye');channel.close();channel=null;
  clearInterval(pulse);clearInterval(watchdog);cancelAnimationFrame(frame);
  lost();
}
window.addEventListener('resize',resize);
window.addEventListener('beforeunload',stop);
window.addEventListener('pagehide',stop);
window.addEventListener('pageshow',start);
function makeBackdrop(){
  const {w,h}=box;
  backdrop=document.createElement('canvas');
  backdrop.width=canvas.width;backdrop.height=canvas.height;
  const bg=backdrop.getContext('2d');
  bg.scale(canvas.width/w,canvas.height/h);
  const fill=bg.createRadialGradient(w*.45,h*.48,0,w*.5,h*.5,Math.max(w,h)*.72);
  fill.addColorStop(0,'#1b2a58');fill.addColorStop(.6,'#101936');fill.addColorStop(1,'#080c1c');
  bg.fillStyle=fill;bg.fillRect(0,0,w,h);
  bg.fillStyle='#859fe535';
  for(let x=w/2%28;x<w;x+=28)for(let y=h/2%28;y<h;y+=28)bg.fillRect(x,y,1.6,1.6);
  bg.strokeStyle='#91b3ff2d';bg.lineWidth=1.4;
  const unit=Math.min(w,h);
  for(const x of [0,w]){
    bg.beginPath();bg.arc(x,h/2,unit*.28,0,Math.PI*2);bg.stroke();
    bg.beginPath();bg.arc(x,h/2,unit*.18,0,Math.PI*2);bg.stroke();
  }
  bg.beginPath();bg.arc(w/2,h/2,unit*.19,0,Math.PI*2);bg.stroke();
  bg.setLineDash([5,10]);bg.beginPath();bg.moveTo(w/2,0);bg.lineTo(w/2,h);bg.stroke();
  bg.setLineDash([]);bg.strokeStyle='#819ee950';bg.strokeRect(6,6,w-12,h-12);
}
function threshold(){
  if(!gate)return;
  ctx.save();
  if(gate.vertical)ctx.transform(0,1,1,0,0,0);
  if(gate.side===1){ctx.translate(gate.vertical?box.h:box.w,0);ctx.scale(-1,1)}
  const gradient=ctx.createLinearGradient(0,0,90,0);
  gradient.addColorStop(0,'#42f5ff52');gradient.addColorStop(1,'#188fff00');
  ctx.fillStyle=gradient;
  ctx.fillRect(0,gate.top,90,gate.bottom-gate.top);
  ctx.fillStyle='#76faff';ctx.shadowColor='#38edff';ctx.shadowBlur=18;
  ctx.fillRect(2,gate.top,5,gate.bottom-gate.top);
  ctx.strokeStyle='#a4fdff';ctx.lineWidth=2;
  const gutter=gate.vertical?Math.min(165,box.w*.27):Math.min(98,box.h*.22);
  const axis=gate.vertical?box.w:box.h;
  for(let y=Math.max(gate.top+38,gutter);y<Math.min(gate.bottom-20,axis-gutter);y+=54){
    ctx.beginPath();ctx.moveTo(23,y-7);ctx.lineTo(16,y);ctx.lineTo(23,y+7);ctx.stroke();
  }
  ctx.restore();
}
function disk(x,y){
  ctx.save();
  ctx.shadowColor='#ff8247';ctx.shadowBlur=30;
  const grad=ctx.createRadialGradient(x-6,y-7,2,x,y,radius);
  grad.addColorStop(0,'#fffff4');grad.addColorStop(.36,'#ffe4b4');
  grad.addColorStop(.8,'#ff9f57');grad.addColorStop(1,'#ff753b');
  ctx.fillStyle=grad;ctx.beginPath();ctx.arc(x,y,radius,0,2*Math.PI);ctx.fill();
  ctx.strokeStyle='#fff1c6';ctx.lineWidth=1.3;ctx.stroke();ctx.restore();
}
function draw(){
  ctx.drawImage(backdrop,0,0,box.w,box.h);threshold();
  if(aim){
    const {start,end}=aim;
    ctx.save();ctx.strokeStyle='#ffd69b';ctx.lineWidth=2;ctx.setLineDash([6,5]);
    ctx.beginPath();ctx.moveTo(start.x,start.y);ctx.lineTo(end.x,end.y);ctx.stroke();
    ctx.restore();disk(start.x,start.y);
  }else if(ball){
    trail.forEach((t,i)=>{
      const k=(i+1)/trail.length;
      ctx.fillStyle='rgba(255,142,68,'+k*k*.46+')';
      ctx.beginPath();ctx.arc(t.x,t.y,radius*k*.9,0,2*Math.PI);ctx.fill();
    });
    disk(ball.x,ball.y);
  }
  const v=ball?Math.round(Math.hypot(ball.vx,ball.vy))+' px/s':'—';
  if($('speed').textContent!==v)$('speed').textContent=v;
  const count=String(trips).padStart(2,'0');
  if($('trips').textContent!==count)$('trips').textContent=count;
}
function loop(){
  simulate(performance.now());
  frame=requestAnimationFrame(loop);
}
function simulate(time){
  const dt=limit((time-previous)/1000,0,.2);
  previous=time;
  if(ball&&!aim){
    trail.push({x:ball.x,y:ball.y});
    if(trail.length>22)trail.shift();
    const hit=advance(ball,dt,box,gate);
    if(hit)transfer(hit);
  }
  draw();
}
start();
