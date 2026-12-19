'use strict';
const radius=17;
const limit=(x,min,max)=>Math.max(min,Math.min(x,max));
function bounds(){
  const border=Math.max(0,(outerWidth-innerWidth)/2);
  return {
    x:screenX+border,y:screenY+Math.max(0,outerHeight-innerHeight-border),
    w:innerWidth,h:innerHeight,outerX:screenX,outerW:outerWidth,outerY:screenY,outerH:outerHeight
  };
}
function aperture(a,b){
  if(!b)return null;
  // Resolve left/right first. For stacked windows rotate the coordinate system.
  return gapAlong(a,b,false) || gapAlong(transposeBox(a),transposeBox(b),true);
}
function transposeBox(b){
  return {w:b.h,h:b.w,x:b.y,y:b.x,outerX:b.outerY,outerW:b.outerH};
}
function gapAlong(a,b,vertical){
  const side=b.outerX>a.outerX?1:-1;
  const gap=side===1?b.outerX-a.outerX-a.outerW:a.outerX-b.outerX-b.outerW;
  const top=Math.max(0,b.y-a.y), bottom=Math.min(a.h,b.y+b.h-a.y);
  return gap>=-36 && gap<=110 && bottom-top>radius*2+4 ? {side,top,bottom,vertical} : null;
}
function spawn(box){
  return {x:box.w*.24,y:box.h*.26,vx:352,vy:167};
}
function launch(start,end){
  const dx=end.x-start.x,dy=end.y-start.y;
  const d=Math.hypot(dx,dy);
  if(d<4)return null;
  const speed=limit(d*4,120,1250);
  return {x:start.x,y:start.y,vx:dx*speed/d,vy:dy*speed/d};
}
// Use short substeps for stable corners. A portal crosses at the center plane.
// Wall reflections preserve any overshoot, even at low refresh rates.
function advance(ball,seconds,box,gate){
  if(!gate?.vertical)return alongX(ball,seconds,box,gate);
  const rotated={x:ball.y,y:ball.x,vx:ball.vy,vy:ball.vx};
  const hit=alongX(rotated,seconds,transposeBox(box),gate);
  ball.x=rotated.y;ball.y=rotated.x;ball.vx=rotated.vy;ball.vy=rotated.vx;
  return hit;
}
function alongX(ball,seconds,box,gate){
  const r=Math.min(radius,box.w/2,box.h/2);
  let remaining=seconds;
  while(remaining>0){
    const dt=Math.min(remaining,1/240);
    remaining-=dt;
    ball.x+=ball.vx*dt;ball.y+=ball.vy*dt;
    if(ball.y<r && ball.vy<0){ball.y=2*r-ball.y;ball.vy=-ball.vy}
    if(ball.y>box.h-r && ball.vy>0){ball.y=2*(box.h-r)-ball.y;ball.vy=-ball.vy}
    const direction=Math.sign(ball.vx);
    const open=gate && gate.side===direction && ball.y>=gate.top+r && ball.y<=gate.bottom-r;
    if(open){
      const over=direction===1?ball.x-box.w:-ball.x;
      if(over>=0)return {direction,over,remaining};
    }else if(ball.x<r && ball.vx<0){
      ball.x=2*r-ball.x;ball.vx=-ball.vx;
    }else if(ball.x>box.w-r && ball.vx>0){
      ball.x=2*(box.w-r)-ball.x;ball.vx=-ball.vx;
    }
  }
  return null;
}
function receive(payload,box){
  if(payload.vertical){
    return {x:limit(payload.screenX-box.x,radius,box.w-radius),
      y:payload.direction===1?payload.over:box.h-payload.over,vx:payload.vx,vy:payload.vy};
  }
  return {x:payload.direction===1?payload.over:box.w-payload.over,
    y:limit(payload.screenY-box.y,radius,box.h-radius),vx:payload.vx,vy:payload.vy};
}
