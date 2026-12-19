'use strict';
// All keyboard, clipboard and composition handlers belong to one visible practice field.
const $=id=>document.getElementById(id);
const field=$('practice'), key='cadence-practice-v1';
let active=false, busy=false, generation=0, timestamps=[];
let profile=null, draft=null, takes=0, scores=[], latest=null;
const note=text=>$('note').textContent=text;
const gapList=times=>times.slice(1).map((t,i)=>Math.max(1,t-times[i]));
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
function similarity(expected,actual,relative){
  if(!expected.length || expected.length!==actual.length)return 0;
  const scale=relative?mean(expected)/mean(actual):1;
  const parts=expected.map((gap,i)=>Math.max(0,1-Math.abs(actual[i]*scale-gap)/gap));
  return Math.round(1000*mean(parts))/10;
}
async function digest(text){
  const bytes=new TextEncoder().encode(text);
  const result=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(result),b=>b.toString(16).padStart(2,'0')).join('');
}
function plot(actual=[]){
  const expected=profile?.average ?? draft?.average ?? [];
  const idle=!expected.length && !actual.length;
  const count=idle?12:Math.max(expected.length,actual.length);
  const max=Math.max(300,...expected,...actual);
  const wrap=$('bars');wrap.replaceChildren();wrap.classList.toggle('idle',idle);
  for(let i=0;i<count;i++){
    const beat=document.createElement('div');beat.className='beat';
    for(const value of [expected[i],actual[i]]){
      const bar=document.createElement('i');
      const percent=idle?12+Math.abs(Math.sin((i+1)*1.3))*35:value?Math.max(2,92*value/max):0;
      bar.style.height=percent.toFixed(1)+'%';beat.append(bar);
    }
    wrap.append(beat);
  }
  const caption=idle?'Gaps appear here as you type.':actual.length+' gaps this take · scale to '+Math.ceil(max)+' ms';
  wrap.setAttribute('aria-label',caption);$('caption').textContent=caption;
}
function sync(){
  $('phase').textContent=profile?'Check your rhythm':'Learn a phrase';
  $('step').textContent=profile?profile.length+' characters':takes+' of 3';
  [...$('steps').children].forEach((el,i)=>el.classList.toggle('done',!!profile||i<takes));
  $('instructions').textContent=profile?'Type your public phrase at the learned rhythm. Press Enter to check. Leaving the field clears this take.':'Repeat one phrase three times using a physical keyboard. Only this field listens while focused. Leaving it clears the current take.';
  $('save').disabled=!profile;
  $('begin').hidden=active;$('reset').hidden=$('submit').hidden=!active;
  $('begin').textContent=profile?'Start check →':'Start practice →';
  $('submit').textContent=profile?'Check rhythm ↵':'Submit take ↵';
  field.disabled=!active;
  field.placeholder=active?'Type here':'Press Start to begin';
  $('size').textContent=field.value.length+' / 32';
}
function wipe(){
  timestamps.length=0;field.value='';$('size').textContent='0 / 32';plot();
}
function disengage(){
  generation++;busy=false;active=false;wipe();sync();
}
function settings(){
  const limit=100-Number($('tolerance').value);
  $('percent').textContent=$('tolerance').value+'%';
  $('threshold').textContent='Match at '+limit+'% similarity or higher.';
  if(!latest)return;
  const relative=document.querySelector('[name=mode]:checked').value==='relative';
  const score=relative?latest.relative:latest.strict;
  const success=latest.same && score>=limit;
  $('result').hidden=false;$('result').classList.toggle('denied',!success);
  $('result').textContent=(success?'Demo unlocked':'Denied')+' · '+score+'% similarity'+(!latest.same?' · Phrase differs':'');
  return {score,success};
}
$('tolerance').oninput=settings;
for(const input of document.querySelectorAll('[name=mode]'))input.onchange=settings;
function recordScore(){
  scores.unshift(settings());scores.length=Math.min(scores.length,5);
  $('history').replaceChildren();$('empty').hidden=true;
  for(const {score,success} of scores){
    const li=document.createElement('li');
    li.textContent=score+'%';li.classList.toggle('denied',!success);
    li.setAttribute('aria-label',(success?'Matched ':'Denied ')+score+'%');
    $('history').append(li);
  }
}
function begin(){
  if(!crypto.subtle){note('Open via localhost or HTTPS for Web Crypto.');return}
  active=true;sync();field.focus();note('Type only a public practice phrase. Press Enter to submit.');
}
$('begin').onclick=begin;
for(const id of ['submit','reset']){
  $(id).onpointerdown=e=>e.preventDefault();
}
$('reset').onclick=()=>{if(active){wipe();field.focus();note('Take cleared.')}};
field.onblur=()=>{
  if(active){disengage();note('Take discarded on blur. Press Start to continue.')}
};
field.onkeydown=e=>{
  if(!active || document.activeElement!==field || e.key==='Tab')return;
  e.preventDefault();
  if(busy || e.repeat || e.isComposing)return;
  if(e.key==='Escape'){disengage();note('Take discarded.');return}
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='Enter'){submitTake();return}
  if(e.key==='Backspace'){
    timestamps.pop();field.value=field.value.slice(0,-1);
  }else if(e.key==='Delete'){
    wipe();return;
  }else if(/^[ -~]$/.test(e.key) && field.value.length<32){
    timestamps.push(performance.now());field.value+=e.key;
  }else return;
  $('size').textContent=field.value.length+' / 32';
  plot(gapList(timestamps));
};
for(const name of ['paste','drop','beforeinput','copy','cut']){
  field.addEventListener(name,e=>{e.preventDefault();if(active)note('Use the keyboard. Clipboard and drop are disabled.')});
}
field.oninput=()=>{wipe();note('Unexpected edit cleared. Type directly with the keyboard.')};
field.form.onsubmit=e=>{e.preventDefault();submitTake()};
async function submitTake(){
  if(!active||busy||document.activeElement!==field)return;
  const length=field.value.length;
  if(length<4 || length>32 || !field.value.trim() || length!==timestamps.length){
    note('Use 4–32 printable characters including at least one non-space.');return;
  }
  busy=true;
  const token=generation;
  const gaps=gapList(timestamps);
  const pending=digest(field.value);
  field.value='';timestamps.length=0;$('size').textContent='0 / 32';
  try{
    const hash=await pending;
    if(generation!==token)return;
    if(!profile){
      if(draft && draft.digest!==hash){
        takes=0;draft=null;wipe();note('Phrase differs. Start three matching takes again.');
      }else{
        const average=gaps.map((g,i)=>((draft?.average[i]??0)*takes+g)/(takes+1));
        draft={length,digest:hash,average};takes++;
        if(takes===3){
          profile=draft;draft=null;
          note('Three takes complete. Type again to check, or choose Save for this browser.');
        }else note('Take '+takes+' accepted. Repeat the same phrase.');
        plot(gaps);
      }
    }else{
      const same=profile.digest===hash;
      latest={same,strict:same?similarity(profile.average,gaps,false):0,relative:same?similarity(profile.average,gaps,true):0};
      recordScore();plot(gaps);note('Check complete. Type again to retry.');
    }
    sync();
  }catch{
    if(generation===token){wipe();note('Could not process this take. Try localhost or HTTPS.')}
  }finally{if(generation===token)busy=false}
}
function valid(p){
  return p && Object.keys(p).length===3 && Number.isInteger(p.length) && p.length>=4 && p.length<=32 &&
    typeof p.digest==='string' && /^[a-f0-9]{64}$/.test(p.digest) && Array.isArray(p.average) &&
    p.average.length===p.length-1 && p.average.every(n=>Number.isFinite(n)&&n>=1&&n<1e12);
}
$('save').onclick=()=>{
  if(!profile)return;
  try{
    localStorage.setItem(key,JSON.stringify(profile));
    $('storage').textContent='Saved locally';$('saved').textContent='Saved to this browser. Clear all removes this profile.';
  }catch{$('saved').textContent='Storage blocked or full. Practice continues in memory.'}
};
$('clear').onclick=()=>{
  profile=draft=latest=null;takes=0;scores=[];disengage();
  $('result').hidden=true;$('result').textContent='';$('history').replaceChildren();$('empty').hidden=false;
  $('storage').textContent='Session only';
  try{
    localStorage.removeItem(key);$('saved').textContent='Local profile and session data cleared.';
  }catch{$('saved').textContent='Session cleared. Browser storage was inaccessible. Check site data.'}
  note('Ready for a new public practice phrase.');
};
try{
  const data=JSON.parse(localStorage.getItem(key));
  if(valid(data)){
    profile=data;takes=3;$('storage').textContent='Saved locally';
    $('saved').textContent='Restored on this browser. Clear all removes this profile.';
    note('Saved averages loaded. Start a check or clear all.');
  }else if(data)throw Error();
}catch{$('saved').textContent='Could not load storage. Practice continues in memory.'}
settings();sync();plot();
