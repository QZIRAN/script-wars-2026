'use strict';
const $=id=>document.getElementById(id);
const view=$('view'), pool=$('pool'), spacer=$('spacer');
const ROW=34, CAP=60, KEEP=250000;
const levels=['All','INFO','WARN','ERROR','DEBUG'];
const columns=['id','time','level','service','message'];
const fmt=n=>n.toLocaleString('en-US');
let records=generator.initial(), total=records.length;
let visible=[], hits=[], level='All', term='', cursor=-1, current=null;
let following=true, running=true, frame=0, lastTop=0, destination=null;
const rows=Array.from({length:CAP},()=>{
  const row=document.createElement('div');
  row.className='log-row';
  for(const col of columns)row.append(document.createElement('span'));
  return row;
});
function matches(r){
  return term && columns.some(k=>String(r[k]).toLowerCase().includes(term));
}
function indexRecord(record){
  if(level!=='All' && level!==record.level)return;
  if(matches(record))hits.push(visible.length);
  visible.push(record);
}
function rebuild(){
  visible=[];hits=[];
  for(const r of records)indexRecord(r);
  cursor=-1;current=null;
}
function schedule(){
  if(!frame)frame=requestAnimationFrame(paint);
}
function append(record){
  total++;
  records.push(record);
  indexRecord(record);
  // Drop old data in chunks instead of splicing the head on every tick.
  if(records.length>KEEP){
    const anchor=visible[Math.floor(view.scrollTop/ROW)]?.id;
    const selected=current;
    records.splice(0,10000);
    rebuild();
    if(!following && anchor!==undefined){
      const i=visible.findIndex(r=>r.id===anchor);
      destination=Math.max(0,i)*ROW+view.scrollTop%ROW;
    }
    if(selected!==null){
      cursor=hits.findIndex(i=>visible[i].id===selected);
      if(cursor>=0)current=selected;
    }
    $('total').title='Last '+fmt(records.length)+' events retained';
  }
  schedule();
}
function field(el,text){
  el.textContent='';
  const lower=text.toLowerCase();
  let start=0, pos;
  while(term && (pos=lower.indexOf(term,start))>=0){
    el.append(text.slice(start,pos));
    const mark=document.createElement('mark');
    mark.textContent=text.slice(pos,pos+term.length);
    el.append(mark);start=pos+term.length;
  }
  el.append(text.slice(start));
}
function drawRow(row,r,i){
  row.className='log-row '+r.level+(r.id===current?' target':'');
  row.dataset.index=i;
  if(row.record===r && row.term===term)return;
  row.record=r;row.term=term;
  columns.forEach((col,j)=>field(row.children[j],String(r[col])));
  row.title=r.message;
}
function setFollow(value){
  following=value;
  $('latest').hidden=value;
  $('follow').textContent=value?'● Following':'○ History';
  $('follow').style.color=value?'':'#ffce73';
}
function paint(){
  frame=0;
  const height=view.clientHeight;
  const length=visible.length;
  const max=Math.max(0,length*ROW-height);
  // Observe native scrolling even when a stream callback beats the scroll event.
  if(destination===null && view.scrollTop<lastTop) setFollow(false);
  spacer.style.height=length*ROW+'px';
  if(destination!==null || following){
    view.scrollTop=following?max:Math.min(max,destination);
    destination=null;
  }
  const top=lastTop=view.scrollTop;
  const first=Math.floor(top/ROW);
  const count=Math.min(length,CAP,Math.ceil(height/ROW)+6);
  const start=Math.max(0,Math.min(first-3,length-count));
  while(pool.childElementCount>count)pool.lastElementChild.remove();
  for(let j=0;j<count;j++){
    drawRow(rows[j],visible[start+j],start+j);
    if(!rows[j].isConnected)pool.append(rows[j]);
  }
  pool.style.transform='translateY('+start*ROW+'px)';
  $('empty').hidden=!!length;
  $('pos').textContent=(length?fmt(first+1):'0')+' – '+fmt(Math.min(length,Math.ceil((top+height)/ROW)))+' of '+fmt(length);
  $('total').textContent=fmt(total);
  $('filtered').textContent=fmt(length);
  $('active').textContent=count;
  $('matches').textContent=term?(hits.length?(cursor+1)+' / '+fmt(hits.length):'No matches'):'';
  $('next').disabled=$('prev').disabled=!hits.length;
  if(total%25===0 || !plotted)plot();
}
function go(delta){
  if(!hits.length)return;
  cursor=cursor<0?(delta<0?hits.length-1:0):(cursor+delta+hits.length)%hits.length;
  const i=hits[cursor];
  current=visible[i].id;
  destination=Math.max(0,i*ROW-Math.floor(view.clientHeight/ROW/2)*ROW);
  setFollow(false);
  schedule();
}
function find(){
  term=$('query').value.toLowerCase();
  hits=[];current=null;cursor=-1;
  if(term)visible.forEach((r,i)=>{if(matches(r))hits.push(i)});
  if(hits.length)go(1);
  else schedule();
}
for(const name of levels){
  const b=document.createElement('button');
  b.className=name;b.textContent=name;
  b.setAttribute('aria-pressed',name===level);
  b.onclick=()=>{
    level=name;
    for(const el of $('levels').children)el.setAttribute('aria-pressed',el===b);
    rebuild();setFollow(true);destination=0;
    if(hits.length)go(1);
    else schedule();
  };
  $('levels').append(b);
}
view.addEventListener('scroll',()=>{
  const y=view.scrollTop;
  if(destination===null && y!==lastTop){
    setFollow(y>lastTop && view.scrollHeight-view.clientHeight-y<1);
    lastTop=y;
  }
  schedule();
});
view.addEventListener('wheel',e=>{
  if(e.deltaY<0 && view.scrollTop>0)setFollow(false);
},{passive:true});
$('latest').onclick=()=>{destination=0;current=null;cursor=-1;setFollow(true);schedule()};
$('pause').onclick=()=>{
  running=!running;
  if(running)generator.start(append);else generator.pause();
  $('state').textContent=running?'● LIVE':'Ⅱ PAUSED';
  $('state').style.color=running?'':'#ffce73';
  $('speed').textContent=running?'25 logs/s':'0 logs/s';
  $('pause').textContent=running?'Ⅱ  Pause stream':'▶  Resume stream';
};
$('query').oninput=find;
$('next').onclick=()=>go(1);
$('prev').onclick=()=>go(-1);
document.addEventListener('keydown',e=>{
  if($('detail').open)return;
  if(e.key==='/' && e.target!==$('query')){e.preventDefault();$('query').focus()}
  if(e.target===$('query') && e.key==='Enter')go(e.shiftKey?-1:1);
});
pool.onclick=e=>{
  const record=e.target.closest('.log-row')?.record;
  if(!record)return;
  $('detail').querySelector('pre').textContent=JSON.stringify(record,null,2);
  $('detail').showModal();
};
let plotted=false;
function plot(){
  const canvas=$('spark'), ctx=canvas.getContext('2d');
  const bucket=new Array(60).fill(0);
  records.slice(-1500).forEach((r,i)=>{if(r.level==='ERROR')bucket[Math.floor(i/25)]++});
  $('rate').textContent=(bucket.reduce((a,b)=>a+b,0)/15).toFixed(1)+'%';
  ctx.clearRect(0,0,380,90);
  ctx.beginPath();
  bucket.forEach((n,i)=>ctx.lineTo(i*380/59,85-n*78/Math.max(...bucket,5)));
  ctx.strokeStyle='#ff958c';ctx.lineWidth=2.5;ctx.stroke();
  ctx.lineTo(380,90);ctx.lineTo(0,90);
  const fill=ctx.createLinearGradient(0,0,0,90);
  fill.addColorStop(0,'#ff938861');fill.addColorStop(1,'#ff938802');
  ctx.fillStyle=fill;ctx.fill();plotted=true;
}
new ResizeObserver(schedule).observe(view);
rebuild();setFollow(true);paint();
generator.start(append);
window.addEventListener('pagehide',()=>generator.pause());
window.addEventListener('pageshow',e=>{if(e.persisted && running)generator.start(append)});
