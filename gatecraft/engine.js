'use strict';
// Positions are node centers in the SVG's logical coordinates.
const ports = {TOGGLE:0,CLOCK:0,LED:1,AND:2,OR:2,NOT:1,XOR:2,NOR:2};
// Exact multiple of the eight-tick clock period. The counter is a ring.
const TICK_PERIOD=1_000_000_000_000;
const rates = [1,2,4,8,16,32];
const titles = ['Pulse adder','Half adder','SR latch','Ring oscillator','Custom circuit'];
const examples = [
  [['CLOCK',140,140],['TOGGLE',140,340,1],['XOR',500,140],['AND',500,340],['LED',860,140],['LED',860,340]],
  [['TOGGLE',140,140,1],['TOGGLE',140,340,1],['XOR',500,140],['AND',500,340],['LED',860,140],['LED',860,340]],
  [['TOGGLE',140,120],['TOGGLE',140,360],['NOR',500,120,1],['NOR',500,360],['LED',860,120,1],['LED',860,360]],
  [['NOT',200,240],['NOT',500,240],['NOT',800,240],['LED',800,80]]
];
const edges = [
  [[1,3,0],[1,4,0],[2,3,1],[2,4,1],[3,5,0],[4,6,0]],
  [[1,3,0],[1,4,0],[2,3,1],[2,4,1],[3,5,0],[4,6,0]],
  [[1,3,0],[2,4,1],[3,4,0],[4,3,1],[3,5,0],[4,6,0]],
  [[1,2,0],[2,3,0],[3,1,0],[3,4,0]]
];
function preset(index) {
  const nodes = (examples[index]||[]).map(([type,x,y,value=0],i)=>({id:i+1,type,x,y,value}));
  const wires = (edges[index]||[]).map(([from,to,pin])=>({from,to,pin}));
  return {version:1,index,tick:0,hz:4,nodes,wires};
}
function stepSimulation(graph) {
  const old = new Map(graph.nodes.map(n=>[n.id,n.value]));
  const inputs = new Map(graph.nodes.map(n=>[n.id,[0,0]]));
  for (const w of graph.wires) inputs.get(w.to)[w.pin] = old.get(w.from);
  const nextStates = new Map();
  for (const n of graph.nodes) {
    const [a,b] = inputs.get(n.id);
    let result;
    switch (n.type) {
      case 'TOGGLE': result = n.value; break;
      case 'CLOCK': result = Math.floor((graph.tick+1)/4)%2; break;
      case 'LED': result = a; break;
      case 'AND': result = a & b; break;
      case 'OR': result = a | b; break;
      case 'XOR': result = a ^ b; break;
      case 'NOT': result = 1-a; break;
      case 'NOR': result = 1-(a|b); break;
    }
    nextStates.set(n.id,result);
  }
  for (const n of graph.nodes) n.value = nextStates.get(n.id);
  graph.tick=(graph.tick+1)%TICK_PERIOD;
}
function free(nodes,x,y,except) {
  return !nodes.some(n=>n.id!==except && Math.abs(n.x-x)<160 && Math.abs(n.y-y)<100);
}
function validate(data) {
  function check(ok) { if(!ok) throw Error('Invalid GateCraft circuit'); }
  const {version,index,tick,hz,nodes,wires} = data;
  check(version===1 && Number.isInteger(index) && index>=0 && index<titles.length);
  check(Number.isSafeInteger(tick) && tick>=0 && tick<TICK_PERIOD && rates.includes(hz));
  check(Array.isArray(nodes) && nodes.length<=50 && Array.isArray(wires) && wires.length<=100);
  const clean=[], ids=new Map(), used=new Set();
  for (const {id,type,x,y,value} of nodes) {
    check(Number.isInteger(id) && id>0 && id<1e9 && !ids.has(id));
    check(typeof type==='string' && Object.hasOwn(ports,type) && [0,1].includes(value));
    check(Number.isInteger(x) && Number.isInteger(y) && x%20===0 && y%20===0);
    check(x>=80 && x<=920 && y>=60 && y<=420 && free(clean,x,y));
    ids.set(id,type);
    clean.push({id,type,x,y,value});
  }
  const links=wires.map(({from,to,pin})=>{
    const key=to+':'+pin;
    check(ids.has(from) && ids.get(from)!=='LED' && ids.has(to));
    check(Number.isInteger(pin) && pin>=0 && pin<ports[ids.get(to)] && !used.has(key));
    used.add(key);
    return {from,to,pin};
  });
  return {version,index,tick,hz,nodes:clean,wires:links};
}
