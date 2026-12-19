'use strict';
// Local deterministic fixture. Replace this adapter if an official file becomes available.
const generator=(()=>{
  const templates=[
    ['edge','GET /api/products?limit=40  200 OK'],
    ['orders','Committed order transaction on primary'],
    ['cdn','GET /assets/catalog.webp  304 Not Modified'],
    ['worker','Batch completed • 128 jobs acknowledged'],
    ['auth','Session renewed • token rotated'],
    ['search','Query complete • product index v4'],
    ['database','Released read connection to pool'],
    ['gateway','POST /v2/checkout  201 Created'],
    ['cache','Cache hit • inventory snapshot'],
    ['queue','Event delivered • order.updated']
  ];
  const errors=[['edge','Upstream timeout • 504 Gateway Timeout'],['database','Connection refused on read replica'],['worker','Job failed • retry budget exhausted'],['auth','Access denied • 403 Forbidden']];
  const warnings=[['cache','Cache miss • fetching from origin'],['gateway','Slow request • latency above target'],['queue','Backpressure detected • retry in 500 ms']];
  const debug=[['worker','Scheduling next heartbeat'],['database','Query plan loaded • index scan'],['edge','Routing request to healthy replica'],['cache','Evicting stale inventory keys']];
  const epoch=Date.now()-50000*40;
  let seed=1317;
  function random(max){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return Math.floor(seed/4294967296*max);
  }
  function make(id,time){
    const roll=random(100);
    const [level,pool]=roll<5?['ERROR',errors]:roll<18?['WARN',warnings]:roll<40?['DEBUG',debug]:['INFO',templates];
    const [service,message]=pool[random(pool.length)];
    return {id,time:new Date(time).toISOString().slice(11,23),level,service,message:message+'  ·  '+(level==='WARN'?520+random(700):1+random(130))+' ms'};
  }
  let count=0,handle=null,sink=null,last=0,credit=0,frozen=false;
  function pump(){
    handle=null;
    if(!sink || document.hidden || frozen)return;
    const now=performance.now(),elapsed=now-last;
    last=now;
    // A suspended process can skip visibility events. Never replay a long gap.
    if(elapsed>1000)credit=0;
    else credit+=elapsed;
    let batch=Math.min(5,Math.floor(credit/40));
    while(batch-- && sink){
      credit-=40;
      sink(make(++count,Date.now()));
    }
    if(sink)handle=setTimeout(pump,Math.max(4,40-credit));
  }
  function sync(){
    clearTimeout(handle);handle=null;
    last=performance.now();credit=0;
    if(sink && !document.hidden && !frozen)handle=setTimeout(pump,40);
  }
  document.addEventListener('visibilitychange',sync);
  document.addEventListener('freeze',()=>{frozen=true;sync()});
  document.addEventListener('resume',()=>{frozen=false;sync()});
  return {
    initial:()=>Array.from({length:50000},()=>make(++count,epoch+count*40)),
    start(fn){if(!sink){sink=fn;sync()}},
    pause(){sink=null;sync()}
  };
})();
