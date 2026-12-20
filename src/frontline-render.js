function brDraw(){
 const s=brGround;if(!s||!brCtx)return;
 const w=brView.clientWidth,h=brView.clientHeight,dpr=Math.min(devicePixelRatio||1,mobileDevice?1.25:1.65),c=brCtx;
 if(!w||!h)return;
 if(brView.width!==Math.round(w*dpr)||brView.height!==Math.round(h*dpr)){brView.width=Math.round(w*dpr);brView.height=Math.round(h*dpr)}
 c.setTransform(dpr,0,0,dpr,0,0);
 const horizon=h*.42,fl=Math.min(w*.99,h*.95),sin=Math.sin(s.a),cos=Math.cos(s.a),ex=s.x-sin*3.8,ez=s.z-cos*3.8,ey=2.5;
 const cameraP=([x,y,z])=>[(x-ex)*cos-(z-ez)*sin,y-ey,(x-ex)*sin+(z-ez)*cos];
 const toScreen=([x,y,z])=>[w/2+x*fl/z,horizon-y*fl/z];
 const point=p=>{const a=cameraP(p);return a[2]>.22?toScreen(a):null};
 let g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#030712');g.addColorStop(.50,'#132842');g.addColorStop(1,'#101922');c.fillStyle=g;c.fillRect(0,0,w,h);
 // The hangar window is formed by leaving the upper half of the right bay wall open.
 for(let i=0;i<90;i++){const x=(i*79.826+(sin+1)*109)%w,y=(i*41.317)%Math.max(1,h*.72);c.fillStyle=i%5?'#8fb2c578':'#e0f7ff';c.fillRect(x,y,i%5?1:2,1)}
 for(let i=0;i<7;i++){
  let x=((s.t*(12+i*3)+w*(.40+i*.097)-(sin+1)*80)%(w+190))-45,y=h*(.27+i*.031),k=9+i*2.5;
  c.fillStyle=i%2?'#688da8':'#a2c7d8';c.beginPath();c.moveTo(x+k,y);c.lineTo(x-k*1.75,y-k*.31);c.lineTo(x-k*1.2,y+k*.33);c.closePath();c.fill();
  c.strokeStyle=i%2?'#ef7f6a':'#77d8fa';c.beginPath();c.moveTo(x+k*2+(s.t*88)%60,y+4);c.lineTo(x+k*3+(s.t*88)%60,y+3);c.stroke();
 }
 const polys=[];
 function face(verts,color,stroke){
  const vp=verts.map(cameraP),clip=[];
  for(let i=0;i<vp.length;i++){let a=vp[i],b=vp[(i+1)%vp.length],pa=a[2]>.23,pb=b[2]>.23;if(pa)clip.push(a);if(pa!==pb){let t=(.23-a[2])/(b[2]-a[2]);clip.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,.23])}}
  if(clip.length<3)return;
  polys.push({p:clip.map(toScreen),color,stroke,depth:vp.reduce((n,v)=>n+v[2],0)/vp.length});
 }
 function block(x,z,ww,dd,lo,hi,color){
  const a=x-ww/2,b=x+ww/2,f=z-dd/2,k=z+dd/2;
  face([[a,hi,f],[b,hi,f],[b,hi,k],[a,hi,k]],color[0],'#9ab6cc55');
  face([[a,lo,f],[b,lo,f],[b,hi,f],[a,hi,f]],color[1],'#9ab6cc55');
  face([[a,lo,k],[b,lo,k],[b,hi,k],[a,hi,k]],color[1]);
  for(const p of [a,b])face([[p,lo,f],[p,lo,k],[p,hi,k],[p,hi,f]],color[2]);
 }
 function body(u,x,y,z,sx,sy,sz,palette,bevel=.18){
  const a=u.player?s.a:u.a||0,ss=Math.sin(a),cc=Math.cos(a);
  const p=(v,h,d)=>[u.x+(v+x)*cc+(d+z)*ss,y+h,u.z-(v+x)*ss+(d+z)*cc];
  const ring=(r,h)=>[[-1+bevel,-1],[1-bevel,-1],[1,-1+bevel],[1,1-bevel],[1-bevel,1],[-1+bevel,1],[-1,1-bevel],[-1,-1+bevel]].map(([x,z])=>p(x*sx*r*.5,h,z*sz*r*.5));
  const lo=ring(1,0),hi=ring(1,sy*.76),top=ring(.78,sy);
  face(top,palette[0]);for(let i=0;i<8;i++){const j=(i+1)%8,ink=i%2===0?palette[1]:palette[2];face([lo[i],lo[j],hi[j],hi[i]],ink);face([hi[i],hi[j],top[j],top[i]],i%2?palette[1]:palette[0])}
 }
 for(let z=0;z<53;z++){
  const b=brWidth(z+.5),k=z+1,wall=z<17?5:z<34?3.7:4.50;
  face([[-b,0,z],[b,0,z],[b,0,k],[-b,0,k]],z<17?(z%2?'#304752':'#3b5460'):z<34?(z%2?'#233548':'#2a4051'):(z%2?'#3c4c53':'#465b5e'),'#8bb4c119');
  for(const x of [-b+.32,b-.32])face([[x,0.019,z],[x+.07,0.019,z],[x+.07,.019,k],[x,.019,k]],z%4===0?'#d2a25e':'#705036');
  face([[-b,0,z],[-b,wall,z],[-b,wall,k],[-b,0,k]],z%4===0?'#3e5666':'#273d4d','#7d99ae30');
  const window=z>3&&z<14,sideTop=window?1.02:wall;
  face([[b,0,z],[b,sideTop,z],[b,sideTop,k],[b,0,k]],z%4===0?'#426276':'#2b4658','#7d99ae30');
  if(window)face([[b,3.75,z],[b,wall,z],[b,wall,k],[b,3.75,k]],'#2b4658');
  face([[-b,wall,z],[b,wall,z],[b,wall,k],[-b,wall,k]],z%4?'#172c3a':'#334e61');
  if(z%4===0)for(const side of [-1,1]){
    const x=side*(b-.035),mark=z<17?'#6bdef0':z<34?'#f0b874':'#bed8e1';
    face([[x,1.31,z+.08],[x,1.57,z+.08],[x,1.57,z+.54],[x,1.31,z+.54]],mark);
  }
  if(z%4===1)face([[-2,wall-.035,z],[2,wall-.035,z],[2,wall-.035,z+.23],[-2,wall-.035,z+.23]],'#99e4fd');
 }
 for(const [z,tint] of [[17,'#566d7d'],[34,'#4e6d7e']]){
  for(const side of [-1,1])block(side*(brWidth(z)-.46),z,.78,1.0,0,3.85,[tint,'#324a5e','#263949']);
  block(0,z,brWidth(z)*2,1.1,3.52,3.91,[tint,'#243c4c','#293e4e']);
 }
 face([[-8,0,53],[8,0,53],[8,5,53],[-8,5,53]],'#294454');
 face([[-8,0,0],[8,0,0],[8,5,0],[-8,5,0]],'#1d3346');
 for(const b of s.cover){
  const reactor=b.h>2.5;
  block(b.x,b.z,b.w,b.d,0,b.h,reactor?['#3b7e8d','#244657','#20394a']:['#6b8090','#425563','#354653']);
  if(reactor){
   for(const sign of [-1,1]){
     const x=b.x+sign*(b.w/2+.016);
     for(let k=0;k<4;k++)face([[x,1.08,b.z-3+k*1.7],[x,1.68,b.z-3+k*1.7],[x,1.68,b.z-2.65+k*1.7],[x,1.08,b.z-2.65+k*1.7]],'#70e2fd');
   }
  }
 }
 for(const p of s.posts){
  const color=p.own===0?'#79dcff':p.own===1?'#f59c81':'#d4d1aa',fill=p.own===0?'#287f9a85':p.own===1?'#ae5e5477':'#b6b38b44';
  face(Array.from({length:24},(_,i)=>[p.x+Math.cos(i/24*Math.PI*2)*p.r,.034,p.z+Math.sin(i/24*Math.PI*2)*p.r]),fill,color);
  const strength=Math.abs(p.p)/100;
  for(let i=0;i<24*strength;i++){
   const a=i/24*Math.PI*2,b=(i+.72)/24*Math.PI*2,pt=(v,r)=>[p.x+Math.cos(v)*r,.05,p.z+Math.sin(v)*r];
   face([pt(a,p.r-.10),pt(a,p.r-.25),pt(b,p.r-.25),pt(b,p.r-.10)],color);
  }
 }
 for(const u of [...s.units,{x:s.x,z:s.z,hp:s.hp,ally:true,player:true,hit:-1}]){
  if(u.hp<=0)continue;
  const role=u.player?brRole:((u.id-1)%4===2?'heavy':'assault');
  const ally=u.ally?(role==='scout'?['#c1ddf7','#527084','#3f4965']:['#b7e4f4','#538ca3','#30556c']):['#ffc5aa','#a56054','#643d39'];
  const moving=u.player?(brDown('w')||brDown('s')||brDown('a')||brDown('d')):!!u.route?.length;
  const phase=s.t*(role==='heavy'?12:14)+(u.id||0),step=moving?Math.sin(phase)*.14:0,bob=Math.abs(step)*.23;
  const size=role==='heavy'?1.18:role==='scout'?.92:1;
  body(u,-.145,.04,step,.19,.63,.25,ally,.40);body(u,.145,.04,-step,.19,.63,.25,ally,.40);
  body(u,0,.55,0,.50*size,.72+bob,.38,ally,.35);
  for(const side of [-1,1])body(u,side*.32*size,.75,side*step*.45,.17*size,.46+bob,.29,ally,.36);
  body(u,0,1.23+bob,0,.36,.36,.36,ally,.49);
  body(u,0,1.34+bob,.172,.25,.078,.057,u.ally?['#6de6fc','#162f42','#35647c']:['#ffad87','#382c34','#633c3f']);
  body(u,.29,.82+bob,.21,.14,.17,role==='scout'?.93:.67,['#687c8e','#2b3c49','#172530'],.16);
  if(u.player||role==='heavy')body(u,-.065,.69,-.25,.31,.42,.165,['#688c9c','#2c4353','#293d4c'],.22);

 }
 polys.sort((a,b)=>b.depth-a.depth);
 for(const {p,color,stroke} of polys){c.beginPath();c.moveTo(...p[0]);for(let i=1;i<p.length;i++)c.lineTo(...p[i]);c.closePath();c.fillStyle=color;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.stroke()}}
 for(const r of s.rays){
  const a=point([r.x,1.08,r.z]),b=point([r.tx,1.03,r.tz]);if(!a||!b)continue;
  c.strokeStyle=r.enemy?'#ff7c61':'#79e7ff';c.shadowColor=c.strokeStyle;c.shadowBlur=8;c.lineWidth=r.player?2.6:1.65;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();c.shadowBlur=0;
 }
 for(const p of s.posts){
  const slot=point([p.x,2.7,p.z]);if(!slot||slot[0]<0||slot[0]>w||slot[1]<30||slot[1]>h-30)continue;
  const d=Math.floor(brDist(s,p)),live=d<50,ink=p.own===0?'#a7efff':p.own===1?'#ffc5ad':'#f6edbb',sz=Math.min(14,Math.max(10,16-d/5));
  if(!live)continue;c.textAlign='center';c.font='700 '+sz+'px system-ui';c.fillStyle='#071623df';c.fillRect(slot[0]-35,slot[1]-14,70,20);c.strokeStyle=ink;c.strokeRect(slot[0]-35,slot[1]-14,70,20);c.fillStyle=ink;c.fillText(p.id+' · '+d+' m',slot[0],slot[1]);
 }

 // Crosshair is projected onto the same horizontal line used for aim.
 const aim=point([s.x+sin*10,1.03,s.z+cos*10]);
 if(aim&&s.hp>0){const [x,y]=aim;c.strokeStyle=s.flash>0?'#f6f2c7':'#d4efff';c.lineWidth=1.5;c.beginPath();c.moveTo(x-8,y);c.lineTo(x+8,y);c.moveTo(x,y-8);c.lineTo(x,y+8);c.stroke()}
 if(s.hit>0){c.strokeStyle='#fc6859aa';c.lineWidth=7;c.strokeRect(0,0,w,h)}
 brDrawRadar(s);
}
function brDrawRadar(s){
 const c=$('brRadar').getContext('2d'),w=152,h=106;
 const sx=x=>w/2+x*5.2,sy=z=>h-5-z*1.82;
 c.clearRect(0,0,w,h);c.fillStyle='#102638';c.fillRect(0,0,w,h);
 c.fillStyle='#243f50';c.fillRect(sx(-7.5),5,78,96);
 for(const b of BR_COVER){c.fillStyle='#5c7181';c.fillRect(sx(b.x-b.w/2),sy(b.z+b.d/2),b.w*5.2,b.d*1.82)}
 for(const p of s.posts){
  const ink=p.own===0?'#81e3ff':p.own===1?'#ff9c7d':'#f6e8a0',x=sx(p.x),y=sy(p.z);
  c.strokeStyle=ink;c.beginPath();c.arc(x,y,8,0,Math.PI*2);c.stroke();
  c.font='bold 10px system-ui';c.textAlign='center';c.fillStyle=ink;c.fillText(p.id,x,y+3);
 }
 for(const u of s.units)if(u.hp>0){c.fillStyle=u.ally?'#86ddff':'#f5a187';c.fillRect(sx(u.x)-1,sy(u.z)-1,2,2)}
 if(s.hp>0){c.fillStyle='#fff';c.beginPath();c.arc(sx(s.x),sy(s.z),2.8,0,Math.PI*2);c.fill();c.strokeStyle='#fff';c.beginPath();c.moveTo(sx(s.x),sy(s.z));c.lineTo(sx(s.x+Math.sin(s.a)*1.1),sy(s.z+Math.cos(s.a)*2.4));c.stroke()}
}
let brPaintTime=-Infinity;
function brFrame(t){requestAnimationFrame(brFrame);
 const dt=Math.min(.055,(t-brPrev)/1000||0);brPrev=t;
 if(document.hidden)return;
 if(brFlying)brTickFlight();
 if(brGround&&!brRoom.hidden){brStep(dt);if(t-brPaintTime>=(mobileDevice?28:15)){brDraw();brPaintTime=t}}
}
const brOriginalReset=$('reset').onclick, brOriginalAssault=$('gassault').onclick;
$('reset').onclick=()=>{if(brFlying){brLaunch();return}brOriginalReset()};
$('gassault').onclick=()=>{brFlying=false;brFlight.hidden=true;brMark.hidden=true;brOriginalAssault()};
brStart.onclick=brLaunch;
brQuick.onclick=()=>{if(saveModal)return;brFlying=false;brFlight.hidden=true;brMark.hidden=true;paused=true;keys.clear();brResetGround()};
$('brMute').onclick=async()=>{await toggleSound();$('brMute').textContent=soundEnabled?'音 ON':'音 OFF'};
$('brDock').onclick=brDock;$('brAbort').onclick=brLeave;$('boardingExit').onclick=brLeave;$('brGalaxy').onclick=brLeave;$('brRetry').onclick=brResetGround;
for(const b of brRoom.querySelectorAll('[data-br]')){
 b.onpointerdown=e=>{e.preventDefault();brPointers.set(e.pointerId,b.dataset.br);b.setPointerCapture(e.pointerId)};
 b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>brPointers.delete(e.pointerId);
}
brView.onpointerdown=e=>{if(brDrag||e.button!==0)return;brDrag={id:e.pointerId,x:e.clientX};brView.setPointerCapture(e.pointerId)};
brView.onpointermove=e=>{if(brGround?.hp>0&&brDrag?.id===e.pointerId){brGround.a+=(e.clientX-brDrag.x)*.009;brDrag.x=e.clientX}};
brView.onpointerup=brView.onpointercancel=brView.onlostpointercapture=e=>{if(brDrag?.id===e.pointerId)brDrag=null};
const brControl=new Set(['w','a','s','d','q','e',' ','arrowleft','arrowright','arrowup','arrowdown']);
window.addEventListener('keydown',e=>{const k=e.key.toLowerCase();
 if(brFlying&&k==='j'&&!e.repeat){e.preventDefault();e.stopImmediatePropagation();brDock();return}
 if(!brGround||brRoom.hidden)return;
 if(k==='escape'){e.preventDefault();e.stopImmediatePropagation();brLeave();return}
 if(!brGround.done&&!brGround.awaiting&&brControl.has(k)&&!(e.key===' '&&e.target.matches?.('#boardingExit'))){e.preventDefault();e.stopImmediatePropagation();brKeys.add(k)}
},true);
window.addEventListener('keyup',e=>{if(!brGround)return;const k=e.key.toLowerCase();brKeys.delete(k);if(brControl.has(k)&&!brGround.done&&!brGround.awaiting)e.stopImmediatePropagation()},true);
window.addEventListener('blur',brClear);document.addEventListener('visibilitychange',brClear);
requestAnimationFrame(brFrame);
