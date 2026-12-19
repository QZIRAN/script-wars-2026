'use strict';
const $ = id=>document.getElementById(id);
const key='gatecraft.v1';
let graph=preset(0), playing=true, timer, selected, tool, pending, drag;
let history=[], future=[], samples=[], dirty=false;
const HIGH='#76f0bc', LOW='#8797b0';
const symbols={
  TOGGLE:'M3 18L20 6 M0 18h5 M21 18h9',
  CLOCK:'M0 18h6V5h17v13h7',
  LED:'M15 4a8 8 0 1 0 .1 0 M10 22h10',
  AND:'M2 3H14A9 9 0 0 1 14 21H2Z M23 12h7',
  OR:'M2 3Q9 12 2 21Q19 21 25 12Q19 3 2 3Z M25 12h5',
  NOT:'M3 3L21 12 3 21Z M21 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M27 12h3'
};
symbols.XOR=symbols.OR+' M-2 3Q5 12 -2 21';
symbols.NOR='M1 3Q8 12 1 21Q17 21 22 12Q17 3 1 3Z M22 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0';
const symbol=type=>`<path d="${symbols[type]}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>`;
const node=id=>graph.nodes.find(n=>n.id===id);
const hint=t=>$('hint').textContent=t;
const help='Click a switch to flip it. Connect output → input. Click a wire to remove it.';
const buttons=Object.keys(ports);
for(const type of buttons){
  const b=document.createElement('button');
  b.innerHTML=`<svg viewBox="-4 0 36 24">${symbol(type)}</svg>${type==='TOGGLE'?'Toggle':type==='CLOCK'?'Clock':type}`;
  b.onclick=()=>{
    const next=tool===type?null:type;
    cancel(); tool=next;
    b.classList.toggle('active',!!tool);
    if(tool)hint('Click an open grid point to place '+tool+' · Esc cancels');
  };
  $('tools').append(b);
}
titles.slice(0,4).forEach((title,index)=>{
  const b=document.createElement('button');
  b.textContent=title;
  b.onclick=()=>loadBoard(preset(index));
  $('examples').append(b);
});
function cancel(){
  tool=pending=selected=drag=null;
  $('del').disabled=true;
  document.querySelector('#tools .active')?.classList.remove('active');
  $('guide').removeAttribute('d');
  $('board').querySelectorAll('.selected,.armed').forEach(el=>el.classList.remove('selected','armed'));
  hint(help);
}
function persist(){
  try {
    localStorage.setItem(key,JSON.stringify(graph));
    $('saved').textContent='✓ Saved locally';
  }catch { $('saved').textContent='Memory only'; }
  dirty=false;
}
function snapshot(){
  history.push(JSON.stringify(graph));
  if(history.length>80)history.shift();
  future=[];
}
function edit(){
  graph.index=4;
  cancel(); samples=[]; render(); persist();
}
function loadBoard(next,remember=true){
  if(remember)snapshot();
  graph=next;
  cancel(); samples=[]; render(); persist(); schedule();
  if(graph.index===2)hint('Top = Reset · Bottom = Set. Pulse one input for at least two ticks, then release to hold.');
}
function travel(source,destination){
  if(!source.length)return;
  destination.push(JSON.stringify(graph));
  loadBoard(JSON.parse(source.pop()),false);
}
$('undo').onclick=()=>travel(history,future);
$('redo').onclick=()=>travel(future,history);
$('clear').onclick=()=>loadBoard(preset(4));
$('save').onclick=()=>{
  const a=document.createElement('a');
  a.download='gatecraft.json';
  a.href=URL.createObjectURL(new Blob([JSON.stringify(graph,null,2)],{type:'application/json'}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
};
$('load').onclick=()=>$('file').click();
$('file').onchange=async e=>{
  const f=e.target.files[0];
  if(!f)return;
  e.target.value='';
  try {
    if(f.size>65536)throw Error();
    const next=validate(JSON.parse(await f.text()));
    playing=false;loadBoard(next);
    hint('Imported and paused at tick '+graph.tick+'. Press Play to continue.');
  }catch {hint('Import rejected. Choose valid GateCraft JSON up to 64 KiB. Board unchanged.');}
};
function removeNode(){
  if(!selected)return;
  snapshot();
  graph.nodes=graph.nodes.filter(n=>n.id!==selected);
  graph.wires=graph.wires.filter(w=>w.from!==selected && w.to!==selected);
  edit();
}
$('del').onclick=removeNode;
function pinY(n,i){return ports[n.type]===2? i?20:-20 :0}
function pinMarkup(n,i){
  const out=i===-1, x=out?60:-60, y=out?0:pinY(n,i);
  return `<g class="pin" data-pin="${i}" role="button" tabindex="0" aria-label="${n.type} ${n.id} ${out?'output':'input '+(i+1)}" transform="translate(${x} ${y})">
   <circle r="14" fill="transparent"/><circle class="contact" r="6" stroke-width="2.5" fill="#101217"/></g>`;
}
function component(n){
  const body=n.type==='TOGGLE'?
    '<g class="switch" tabindex="0" role="switch" aria-label="Toggle input '+n.id+'"><rect x="-24" y="-7" rx="12" width="48" height="24" fill="#0b1018"/><circle cy="5" r="9"/></g>':
    n.type==='LED'?'<circle class="lamp" cy="5" r="13" stroke-width="3"/>':
    `<g transform="translate(-18 -8) scale(1.2)">${symbol(n.type)}</g>`;
  return `<g class="node" id="n${n.id}" data-id="${n.id}" tabindex="0" role="group" aria-label="${n.type} ${n.id}" transform="translate(${n.x} ${n.y})">
    <rect class="plate" x="-60" y="-40" width="120" height="80" rx="11"/>
    <text x="-42" y="-18">${n.type}</text><text class="bit" x="32" y="-18"></text>
    ${body}${Array.from({length:ports[n.type]},(_,i)=>pinMarkup(n,i)).join('')}
    ${n.type==='LED'?'':pinMarkup(n,-1)}</g>`;
}
// Give simple fan-outs and feedback loops their own lanes. If a new
// placement blocks a lane, look for a clear corridor on the finer 10-unit grid.
function directPath(a,b,pin){
  const x=a.x+60,y=a.y,X=b.x-60,Y=b.y+pinY(b,pin);
  if(X-x>=40){
    const mid=(X+x)/2+(X-x>=120?(pin?26:-26):0);
    return [[x,y],[mid,y],[mid,Y],[X,Y]];
  }
  const sign=b.y>=a.y?1:-1;
  const turn=Math.abs(b.y-a.y)>=120?(a.y+b.y)/2+sign*10:y+(y>240?-64:64);
  const d=(x<=950 && X>=50)?24+pin*20:16+pin*3;
  return [[x,y],[x+d,y],[x+d,turn],[X-d,turn],[X-d,Y],[X,Y]];
}
function obstructed(points){
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1], [u,v]=points[i];
    for(const n of graph.nodes){
      if(Math.max(x,u)>n.x-60 && Math.min(x,u)<n.x+60 &&
         Math.max(y,v)>n.y-40 && Math.min(y,v)<n.y+40)return true;
    }
  }
  return false;
}
function corridorMap(){
  // Sentinel borders keep the queue inside the board without wrapping rows.
  const blocked=new Uint8Array(101*49);
  for(let i=0;i<blocked.length;i++){
    if(i<101||i>=101*48||i%101===0||i%101===100)blocked[i]=1;
  }
  for(const n of graph.nodes){
    for(let y=n.y/10-4;y<=n.y/10+4;y++){
      const row=y*101+n.x/10;
      blocked.fill(1,row-6,row+7);
    }
  }
  return blocked;
}
function detour(points,blocked){
  const first=points[0], last=points.at(-1);
  const start=first[1]/10*101+first[0]/10+1;
  const end=last[1]/10*101+last[0]/10-1;
  const previous=new Int16Array(blocked.length),queue=new Int16Array(blocked.length);
  previous[start]=start;
  queue[0]=start;
  let head=0,tail=1;
  while(head<tail && !previous[end]){
    const at=queue[head++];
    for(const d of [1,-1,101,-101]){
      const next=at+d;
      if(blocked[next]||previous[next])continue;
      previous[next]=at;queue[tail++]=next;
    }
  }
  if(!previous[end])return points;
  const path=[last];
  let next=end+1;
  for(let at=end;at!==start;at=previous[at]){
    if(next-at!==at-previous[at])path.push([at%101*10,Math.floor(at/101)*10]);
    next=at;
  }
  if(next-start!==1)path.push([first[0]+10,first[1]]);
  path.push(first);
  return path.reverse();
}
function drawLinks(){
  let blocked;
  graph.wires.forEach((w,i)=>{
    let points=directPath(node(w.from),node(w.to),w.pin);
    if(obstructed(points))points=detour(points,blocked??=corridorMap());
    const path='M'+points.map(pair=>pair.join(' ')).join('L');
    $('links').children[i].querySelectorAll('path').forEach(p=>p.setAttribute('d',path));
  });
}
function render(){
  $('name').textContent=titles[graph.index];
  $('counts').textContent=graph.nodes.length+' nodes  /  '+graph.wires.length+' wires';
  $('speed').value=graph.hz;
  $('undo').disabled=!history.length;
  $('redo').disabled=!future.length;
  $('del').disabled=!selected;
  $('nodes').innerHTML=graph.nodes.map(component).join('');
  $('links').innerHTML=graph.wires.map((w,i)=>`<g class="wire" tabindex="0" role="button" data-wire="${i}" aria-label="Remove wire ${w.from} to ${w.to}" fill="none" stroke-linejoin="round">
  <path stroke="transparent" stroke-width="14"/><path class="line" stroke-width="3"/></g>`).join('');
  drawLinks(); update(true);
}
function update(record){
  const color=bit=>bit?HIGH:LOW;
  graph.wires.forEach((w,i)=>{
    $('links').children[i].querySelector('.line').setAttribute('stroke',color(node(w.from).value));
  });
  for(const n of graph.nodes){
    const el=$('n'+n.id);
    el.classList.toggle('on',!!n.value);
    el.style.color=color(n.value);
    const bit=el.querySelector('.bit');
    bit.textContent=n.value;
    bit.style.fill=color(n.value);
    for(const p of el.querySelectorAll('.pin')){
      const index=Number(p.dataset.pin);
      const w=graph.wires.find(w=>w.to===n.id && w.pin===index);
      const value=index===-1?n.value:w?node(w.from).value:0;
      const dot=p.querySelector('.contact');
      dot.setAttribute('stroke',color(value));
      dot.setAttribute('fill',value?HIGH:'#101217');
    }
    if(n.type==='TOGGLE'){
      el.querySelector('.switch').setAttribute('aria-checked',!!n.value);
      const thumb=el.querySelector('.switch circle');
      thumb.setAttribute('cx',n.value?12:-12);thumb.setAttribute('fill',color(n.value));
    }
    if(n.type==='LED'){
      const lamp=el.querySelector('.lamp');
      lamp.setAttribute('fill',n.value?HIGH:'#131b26');
      lamp.setAttribute('stroke',color(n.value));
      lamp.style.filter=n.value?'drop-shadow(0 0 9px #76f0bc88)':'';
    }
  }
  $('tick').textContent='TICK '+String(graph.tick).padStart(5,'0');
  if(record){
    samples.push(new Map(graph.nodes.map(n=>[n.id,n.value])));
    if(samples.length>48)samples.shift();
  }
  scope();
}
function scope(){
  const channels=graph.nodes.slice(0,4);
  if(selected && !channels.includes(node(selected)))channels[3]=node(selected);
  $('trace').innerHTML=channels.map((n,i)=>{
    const col=[HIGH,'#c1a4ff','#ffce82','#80caff'][i];
    const points=samples.map((s,j)=>`${j?'V':'M'+(48-samples.length)*20+' '}${s.get(n.id)?5:21}h20`).join('');
    return `<div class="row" style="color:${col}"><span>${n.type} ·${n.id}</span><svg viewBox="0 0 960 26" preserveAspectRatio="none"><path d="${points}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>${n.value}</div>`;
  }).join('')||'Place a component to trace its signal.';
}
function tick(){
  stepSimulation(graph); update(true); dirty=true;
  if(graph.tick===0)hint('Tick counter wrapped to 0. The clock phase and all circuit state continue.');
  if(graph.tick%graph.hz===0)persist();
}
function schedule(){
  clearInterval(timer);
  if(playing)timer=setInterval(tick,1000/graph.hz);
  $('run').textContent=playing?'Ⅱ  Pause':'▶  Play';
  $('range').textContent=(playing?'LIVE':'PAUSED')+'   /   48 ticks';
}
$('run').onclick=()=>{playing=!playing;schedule();persist()};
$('step').onclick=()=>{playing=false;schedule();tick();persist()};
$('speed').onchange=e=>{graph.hz=Number(e.target.value);schedule();persist()};
window.addEventListener('pagehide',()=>{if(dirty)persist()});

const board=$('board');
function coords(e){
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(board.getScreenCTM().inverse());
  return {x:p.x,y:p.y};
}
function snap(x,y){
  return {x:Math.min(920,Math.max(80,Math.round(x/20)*20)),y:Math.min(420,Math.max(60,Math.round(y/20)*20))};
}
function choose(id){
  cancel();selected=id;
  $('n'+id).classList.add('selected');
  $('del').disabled=false; scope();
  hint(node(id).type+' ·'+id+' selected. Drag to move or press Delete to remove.');
}
function connect(id,pin){
  if(pin===-1){
    cancel();pending=id;
    $('n'+id).querySelector('[data-pin="-1"]').classList.add('armed');
    hint('Choose an input pin. A new wire replaces its previous connection. Esc cancels.');
  }else if(pending){
    snapshot();
    graph.wires=graph.wires.filter(w=>w.to!==id||w.pin!==pin);
    graph.wires.push({from:pending,to:id,pin});
    edit();
  }else hint('Choose an output pin on the right of a component first.');
}
function action(e,keyboard=false){
  const el=e.target.closest('.node'), id=Number(el?.dataset.id);
  const pin=e.target.closest('.pin'), line=e.target.closest('.wire');
  if(pin)return connect(id,Number(pin.dataset.pin));
  if(line){
    snapshot(); graph.wires.splice(Number(line.dataset.wire),1);edit();return;
  }
  if(e.target.closest('.switch')){
    snapshot(); node(id).value^=1; samples.pop();update(true);persist();
    $('undo').disabled=false;$('redo').disabled=true;
    return;
  }
  if(keyboard){if(id)choose(id);return}
  const p=coords(e);
  if(tool){
    const {x,y}=snap(p.x,p.y);
    if(!free(graph.nodes,x,y))return hint('Space occupied. Pick another point or press Esc.');
    snapshot();
    const ids=new Set(graph.nodes.map(n=>n.id));
    let fresh=1;while(ids.has(fresh))fresh++;
    graph.nodes.push({id:fresh,type:tool,x,y,value:0});
    edit();choose(fresh);return;
  }
  if(!el){cancel();$('del').disabled=true;scope();return}
  choose(id);
  drag={id,pointer:e.pointerId,dx:p.x-node(id).x,dy:p.y-node(id).y};
  board.setPointerCapture(e.pointerId);
}
board.addEventListener('pointerdown',e=>{
  if(e.button===0 && e.isPrimary)action(e);
});
board.addEventListener('pointermove',e=>{
  const p=coords(e);
  if(pending){
    const n=node(pending);
    $('guide').setAttribute('d',`M${n.x+60} ${n.y}L${p.x} ${p.y}`);
  }
  if(!drag||drag.pointer!==e.pointerId)return;
  const {x,y}=snap(p.x-drag.dx,p.y-drag.dy);
  const n=node(drag.id);
  if(!free(graph.nodes,x,y,n.id)||(n.x===x&&n.y===y))return;
  if(!drag.moved){snapshot();drag.moved=true;}
  n.x=x;n.y=y;
  $('n'+n.id).setAttribute('transform',`translate(${x} ${y})`);
  drawLinks();dirty=true;
});
function release(e){
  if(drag?.pointer!==e.pointerId)return;
  if(drag.moved){
    graph.index=4;$('name').textContent=titles[4];$('undo').disabled=false;$('redo').disabled=true;persist();
  }
  drag=null;
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])board.addEventListener(type,release);
document.addEventListener('keydown',e=>{
  if(e.target.matches('input,select'))return;
  const k=e.key.toLowerCase();
  if(e.ctrlKey||e.metaKey){
    if(k==='z'||k==='y'){e.preventDefault();travel(...(k==='y'||e.shiftKey?[future,history]:[history,future]));}
    return;
  }
  if(k==='escape'){cancel();$('del').disabled=true;scope();}
  if(k==='delete'||k==='backspace')removeNode();
  if((k==='enter'||k===' ') && board.contains(e.target)){e.preventDefault();action(e,true)}
});
let restored=false;
try{
  const saved=localStorage.getItem(key);
  if(saved){graph=validate(JSON.parse(saved));playing=false;restored=true}
}catch { $('saved').textContent='Save unavailable'; }
if(!restored)for(let i=0;i<48;i++){
  stepSimulation(graph);
  samples.push(new Map(graph.nodes.map(n=>[n.id,n.value])));
}
render();schedule();
hint(restored?'Restored locally and paused. Press Play to resume.':help);

