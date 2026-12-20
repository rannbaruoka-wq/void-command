// Presentation/control transients are not required to read a version-1 save.
let flightAux=new WeakMap(),flightView=null;
function flightState(s){
 let a=flightAux.get(s);
 if(!a){a={turn:0,pull:0,bank:0,v:null,dragYaw:0,dragPitch:0,manualRoll:0,trail:[],trailTime:-Infinity,plan:0,side:s.id%2?-1:1};flightAux.set(s,a)}
 return a;
}
const smoothResponse=(x,y,dt,hz)=>lerp(x,y,1-Math.exp(-Math.max(0,dt)*hz));
const wrapAngle=x=>Math.atan2(Math.sin(x),Math.cos(x));
function fighterBasis(s,bank=flightState(s).bank){
 const f=fighterForward(s),r=V(Math.cos(s.yaw),0,-Math.sin(s.yaw)),u=cross(f,r),a=Math.cos(bank),b=Math.sin(bank);
 return {f,r:add(mul(r,a),mul(u,b)),u:add(mul(u,a),mul(r,-b))};
}
function accumulateFlightDrag(s,dx,dy,w,h){
 const a=flightState(s);
 a.dragYaw=clamp(a.dragYaw+dx/Math.max(240,w)*2.4,-.49,.49);
 a.dragPitch=clamp(a.dragPitch-dy/Math.max(165,h)*1.75,-.40,.40);
}
function updateFlight(s,dt,k,field){
 const a=flightState(s),brake=k.has('s')||k.has('arrowdown'),thrust=k.has('w')||k.has('arrowup');
 const yawKey=Number(k.has('d')||k.has('arrowright'))-Number(k.has('a')||k.has('arrowleft'));
 const pitchKey=Number(k.has('q'))-Number(k.has('e'));
 const yd=a.dragYaw*(1-Math.exp(-dt*14)),pd=a.dragPitch*(1-Math.exp(-dt*14));a.dragYaw-=yd;a.dragPitch-=pd;
 a.turn=smoothResponse(a.turn,clamp(yawKey+(yd/Math.max(dt,1e-5))*.40,-1,1),dt,9);
 a.pull=smoothResponse(a.pull,pitchKey,dt,10);
 s.boost=clamp(Number.isFinite(s.boost)?s.boost:100,0,100);
 s.evadeCool=Math.max(0,(s.evadeCool||0)-dt);s.evadeTime=Math.max(0,(s.evadeTime||0)-dt);
 const boost=k.has('b')&&s.boost>1&&!brake;
 s.boost=clamp(s.boost+dt*(boost?-32:18),0,100);
 if(k.has('x')&&s.evadeCool<=0){s.evadeCool=2.4;s.evadeTime=.35;s.evadeDir=Math.abs(a.turn)>.16?Math.sign(a.turn):1}
 const speed=approachSpeed(s.flightSpeed||s.speed*.82,s.speed*(boost?2.65:brake?.39:thrust?1.48:.82),dt);
 s.flightSpeed=speed;
 const agility=brake?2.30:boost?1.16:1.83;
 s.yaw=wrapAngle(s.yaw+a.turn*dt*agility+yd*.48);
 s.pitch=clamp((s.pitch||0)+a.pull*dt*(brake?1.43:1.1)+pd,-1.04,1.04);
 const rollKey=Number(k.has('c'))-Number(k.has('z'));
 if(rollKey)a.manualRoll=wrapAngle(a.manualRoll+rollKey*dt*2.5);
 else a.manualRoll=smoothResponse(a.manualRoll,0,dt,2.6);
 const rollTarget=wrapAngle(a.manualRoll-a.turn*(brake?.56:.74)-(s.evadeTime||0)*1.7*(s.evadeDir||1));
 a.bank=wrapAngle(a.bank+wrapAngle(rollTarget-a.bank)*(1-Math.exp(-dt*9)));
 const axes=fighterBasis(s,0),want=mul(axes.f,speed);
 a.v=(a.v||want).map((v,i)=>smoothResponse(v,want[i],dt,brake?12:7.4));
 const dodge=s.evadeTime>0?mul(axes.r,(s.evadeDir||1)*s.speed*2.5*Math.sin(Math.PI*s.evadeTime/.35)):V();
 s.p=add(s.p,mul(add(a.v,dodge),dt));
 for(let i=0;i<3;i++){
  const f=i===1?380:field;
  if(Math.abs(s.p[i])>f){s.p[i]=clamp(s.p[i],-f,f);if(Math.sign(a.v[i])===Math.sign(s.p[i]))a.v[i]=0}
 }
}
function clearFlightInput(){if(!pilotShip?.wing)return;const a=flightState(pilotShip);a.dragYaw=0;a.dragPitch=0;a.turn=0;a.pull=0}
function fighterEligibility(s,t){
 if(!t?.alive||t.team===s.team)return false;
 const d=sub(t.p,s.p),r=len(d);
 if(!r||r>s.range*(t.wing?1.84:2.08))return false;
 const cone=t.wing?.84:Math.max(.61,.88-Math.atan2(t.size*.56,r)*.9);
 return dot(fighterForward(s),mul(d,1/r))>=cone;
}
// AI approaches an intercept forward instead of translating sideways or stopping in range.
function flyNPC(s,dt){
 const a=flightState(s),retarget=elapsed>=a.plan;
 if(s.order==='hold'){s.flightSpeed=0;a.v=null;return}
 if(retarget||!s.target?.alive){
  a.plan=elapsed+.54+(s.id%6)*.083;
  if(s.order!=='attack'||!s.target?.alive){
   let best=null,score=Infinity;
   for(const t of ships)if(t.alive&&t.team!==s.team){
    const d=dist(s.p,t.p),priority=t.wing?((s.id%3===0)?65:-100):((s.id%3===0)?-115:25);
    const v=d+priority-(s.target===t?70:0)+(t.hp/t.maxHP)*35;
    if(v<score){score=v;best=t}
   }s.target=best;
  }
 }
 const t=s.target;
 let goal=(s.order==='move'&&s.dest)?s.dest:null;
 if(!goal&&t?.alive){
  const d=dist(s.p,t.p),weak=s.hp/s.maxHP<.46&&s.shield<12;
  if((weak||d<(t.wing?43:88))&&!(a.breakUntil>elapsed))a.breakUntil=elapsed+1.14+(s.id%4)*.11;
  if(a.breakUntil>elapsed){
   const xy=fighterBasis(s,0);
   goal=add(s.p,add(mul(xy.f,139),add(mul(xy.r,a.side*104),V(0,s.p[1]>145?-72:72,0))));
  }else{
   const lead=t.wing?mul(fighterForward(t),Math.min(.52,d/560)*(t.flightSpeed||t.speed*.82)):V();
   const side=t.wing?0:a.side*clamp(d*.15,0,69);
   const ox=Math.cos(t.yaw)*side,oz=-Math.sin(t.yaw)*side;
   goal=add(add(t.p,lead),V(ox,t.wing?0:((s.id%5)-2)*12,oz));
  }
 }
 if(!goal)return;
 const d=sub(goal,s.p),l=len(d);
 if(s.order==='move'&&s.dest&&l<=20){s.dest=null;s.order='hold';return}
 const wantY=Math.atan2(d[0],d[2]),err=wrapAngle(wantY-s.yaw);
 const autoBoundary=270;
 const wantP=Math.atan2(d[1],Math.max(1,Math.hypot(d[0],d[2])));
 s.yaw=wrapAngle(s.yaw+clamp(err,-dt*2.05,dt*2.05));s.pitch=clamp((s.pitch||0)+clamp(wantP-(s.pitch||0),-dt*1.22,dt*1.22),-.96,.96);
 const vGoal=s.speed*(a.breakUntil>elapsed?1.28:Math.abs(err)>1.04?.65:1.03);
 s.flightSpeed=smoothResponse(s.flightSpeed||s.speed*.8,vGoal,dt,5.1);
 a.bank=smoothResponse(a.bank,clamp(-err*.8,-.69,.69),dt,7);
 s.p=add(s.p,mul(fighterForward(s),s.flightSpeed*dt));
 s.p=s.p.map((v,i)=>clamp(v,-(i===1?autoBoundary:FIELD),i===1?autoBoundary:FIELD));
 if(t&&fighterEligibility(s,t))fire(s,t);
}
// Spatially bin capital hulls; only local pairs can overlap. Buckets are built per simulation step.
function separateCapitals(dt){
 const hulls=ships.filter(s=>s.alive&&!s.wing),cell=384,grid=new Map();
 const key=(x,y)=>x+','+y,coord=p=>Math.floor(p/cell);
 for(const s of hulls){const k=key(coord(s.p[0]),coord(s.p[2]));if(!grid.has(k))grid.set(k,[]);grid.get(k).push(s)}
 for(const s of hulls){
  const ix=coord(s.p[0]),iy=coord(s.p[2]),near=[];
  for(let x=ix-1;x<=ix+1;x++)for(let y=iy-1;y<=iy+1;y++)for(const t of grid.get(key(x,y))||[])if(t.id>s.id)near.push(t);
  near.sort((a,b)=>a.id-b.id);
  for(const t of near){
   let d=sub(s.p,t.p),l=len(d),min=(s.size+t.size)*.67+32;
   if(l<min&&l>.01){const off=mul(d,Math.min(45,(min-l)*1.3)*dt/l);if(s.type!=='station')s.p=add(s.p,off);if(t.type!=='station')t.p=sub(t.p,off)}
  }
 }
}
function sampleFlightTrails(){
 for(const s of ships)if(s.alive&&s.wing){
  const a=flightState(s);if(elapsed-a.trailTime<.053)continue;
  a.trailTime=elapsed;const {f,u}=fighterBasis(s);
  a.trail.push({p:add(add(s.p,mul(f,-s.size*.58)),mul(u,-s.size*.025)),t:elapsed});
  while(a.trail.length>14||a.trail[0]?.t<elapsed-.74)a.trail.shift();
 }
}
function drawFlightTrails(){
 if(qualityName()==='low')return;
 ctx.save();ctx.lineCap='round';
 const limit=mobileDevice?23:54,active=ships.filter(s=>s.alive&&s.wing);
 for(const s of active.slice(0,limit)){
  if(s===pilotShip&&bridgeActive())continue;
  const a=flightState(s),h=a.trail;if(h.length<2)continue;
  let color=s.team?'#ff9966':'#63d3ff';
  for(let i=1;i<h.length;i++){
   const age=elapsed-h[i].t;
   if(age>.70)continue;
   const seg=clipSegmentNear(h[i-1].p,h[i].p,cam.eye,cam.f);if(!seg)continue;
   const [x,y]=seg.map(project);if(!x||!y)continue;
   if((x.x<-30&&y.x<-30)||(x.x>W+30&&y.x>W+30)||(x.y<-30&&y.y<-30)||(x.y>H+30&&y.y>H+30))continue;
   const fade=clamp(1-age/.70,0,1),r=clamp(y.k*s.size*.20,1,12);
   ctx.globalAlpha=fade*.16;line(x,y,color,r*1.5);ctx.globalAlpha=fade*.55;line(x,y,color,Math.max(1,r*.40))
  }
 }ctx.restore();
}
function drawPilotInstrumentation(){
 if(!fighterPilot()||!started)return;
 const s=pilotShip,a=flightState(s),depth=clamp(s.flightSpeed/Math.max(1,s.speed),0,3),{f}=fighterBasis(s,0);
 const p=project(add(s.p,mul(f,320)));if(!p)return;
 ctx.save();ctx.lineWidth=1;ctx.strokeStyle='#9bdff1';ctx.globalAlpha=.72;
 for(const i of [-1,1]){line({x:p.x+i*13,y:p.y},{x:p.x+i*26,y:p.y},'#9bdff1');line({x:p.x,y:p.y+i*11},{x:p.x,y:p.y+i*19},'#9bdff1')}
 if(locked?.alive){
  const q=project(locked.p),hot=fighterEligibility(s,locked);
  if(q&&q.x>14&&q.x<W-14&&q.y>14&&q.y<H-14){
   ctx.strokeStyle=hot?'#fff2b7':'#e1ab93';ctx.globalAlpha=hot?.88:.44;
   ctx.beginPath();ctx.arc(q.x,q.y,clamp(locked.size*q.k*.65,12,53),0,Math.PI*2);ctx.stroke();
  }
 }
 if(depth>1.5&&!reduceBridgeMotion()){
  ctx.globalAlpha=clamp((depth-1.50)*.14,0,.16);
  for(let i=0;i<14;i++){const th=i*.449+elapsed*.06;const d=.76+((i*.29+elapsed*1.7)%1)*.54;const x=Math.cos(th)*W*.56,y=Math.sin(th)*H*.56;line({x:p.x+x*d,y:p.y+y*d},{x:p.x+x*(d+.12),y:p.y+y*(d+.12)},'#b0edff',i%3===0?1.3:.7)}
 }
 ctx.restore();
}
let explosionFlash=[];
function addExplosionFlash(s){
 const power=s.wing?.46:1;explosionFlash.push({p:[...s.p],age:0,power,size:s.size,id:s.id});
 if(explosionFlash.length>24)explosionFlash.shift();
}
function updateExplosionFlash(dt){for(const f of explosionFlash)f.age+=dt;explosionFlash=explosionFlash.filter(f=>f.age<1.55)}
function drawExplosionFlash(){
 for(const f of explosionFlash){
  const p=project(f.p);if(!p)continue;
  if(p.x<-140||p.x>W+140||p.y<-140||p.y>H+140)continue;
  const r=clamp(f.size*p.k*(.19+f.age*1.72),3,145),a=1-f.age/1.55;
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=f.power*a*.66;
  let g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
  g.addColorStop(0,'#fff2c6');g.addColorStop(.19,'#ffc65e');g.addColorStop(.52,'#ef843d76');g.addColorStop(1,'#ee471500');
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(p.x,p.y,r,0,2*Math.PI);ctx.fill();
  if(qualityName()!=='low'){
   const sparks=f.power>.7?10:5;
   for(let i=0;i<sparks;i++){
    const th=(f.id*.54+i*.61803)*2*Math.PI,factor=.67+(i%4)*.18,d=r*factor,p1={x:p.x+Math.cos(th)*d*.63,y:p.y+Math.sin(th)*d*.58},p2={x:p.x+Math.cos(th)*d,y:p.y+Math.sin(th)*d*.92};
    ctx.globalAlpha=a*(.37-i%3*.07);line(p1,p2,i%3===0?'#ffeeac':'#ffae54',Math.max(.8,2.1-f.age));
   }
  }ctx.restore();
 }
}
