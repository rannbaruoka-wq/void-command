const BR_ROLES={
 assault:{label:'突撃兵',hp:110,speed:5.7,dmg:31,cool:.22,range:20,note:'連射と機動のバランス型'},
 heavy:{label:'重装兵',hp:170,speed:4.65,dmg:24,cool:.15,range:16,note:'耐久が高く近距離で強い'},
 scout:{label:'偵察兵',hp:85,speed:6.25,dmg:67,cool:.62,range:30,note:'速く、長距離の一撃が強い'},
};
const BR_NAMES=['格納庫','中央連絡路','管制室'];
const BR_COVER=[
 {x:-3.8,z:9.5,w:2.0,d:1.7,h:1.23},{x:4.4,z:13,w:2.1,d:2.6,h:1.42},
 {x:0,z:23,w:4.8,d:8,h:2.9},{x:-5.7,z:26.5,w:1.1,d:1.3,h:1.1},
 {x:4.9,z:30.7,w:1.3,d:1.8,h:1.16},{x:-3.6,z:33.8,w:2.1,d:2.0,h:1.3},
 {x:3.8,z:40,w:2.2,d:3.2,h:1.44},{x:-3.6,z:43.8,w:1.6,d:2,h:1.3},
 {x:0,z:49.5,w:3.2,d:.85,h:1.7}
];
const BR_TICKETS=58, BR_TOTAL=180, BR_WAVE=6;
const brDist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const brBase=t=>t===0?{x:0,z:3,a:0}:{x:0,z:49,a:Math.PI};
function brWidth(z){return z<17?7.3:z<34?8.0:7.3}
function brFree(x,z,pad=.36){
 return z>pad&&z<53-pad&&Math.abs(x)<brWidth(z)-pad&&!BR_COVER.some(c=>Math.abs(c.x-x)<c.w/2+pad&&Math.abs(c.z-z)<c.d/2+pad);
}
function brLOS(a,b,pad=0){
 const d=brDist(a,b),n=Math.ceil(d/.43);
 for(let i=1;i<n;i++)if(!brFree(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,pad))return false;
 return brFree(b.x,b.z,pad);
}
const brNav=[
 [0,3],[0,8],[0,12],[0,17],[-5.2,17],[5.2,17],[-4.5,21],[4.7,21],[-4.3,26.5],[4.4,26.4],
 [-4.5,31.7],[3.5,32.3],[0,31],[0,28.6],[0,36.7],[-5.7,37],[5.65,37],[0,43],
 [-1.8,47.2],[1.8,47.2],[-2.2,50.5],[2.2,50.5],[5.9,46],[-5.9,46],[-6.2,7],[6.2,8]
 ].map(([x,z])=>({x,z})).filter(n=>brFree(n.x,n.z,.56));
const brEdges=brNav.map((a,i)=>brNav.map((b,j)=>({j,d:brDist(a,b)})).filter(e=>e.j!==i&&e.d<14&&brLOS(a,brNav[e.j],.54)));
function brPath(a,b){
 if(!brFree(b.x,b.z,.4))return [];
 if(brLOS(a,b,.44))return [b];
 const n=brNav.length,dist=Array(n).fill(Infinity),from=Array(n).fill(-1),done=new Set();
 for(let i=0;i<n;i++)if(brDist(a,brNav[i])<18&&brLOS(a,brNav[i],.43))dist[i]=brDist(a,brNav[i]);
 let best=-1,bestCost=Infinity;
 for(let step=0;step<n;step++){
  let i=-1;for(let j=0;j<n;j++)if(!done.has(j)&&Number.isFinite(dist[j])&&(i<0||dist[j]<dist[i]))i=j;
  if(i<0||dist[i]>=bestCost)break;
  done.add(i);
  if(brLOS(brNav[i],b,.43)&&dist[i]+brDist(brNav[i],b)<bestCost){best=i;bestCost=dist[i]+brDist(brNav[i],b)}
  for(const {j,d} of brEdges[i])if(!done.has(j)&&dist[i]+d<dist[j]){dist[j]=dist[i]+d;from[j]=i}
 }
 if(best<0)return [];
 let out=[b];for(let j=best;j>=0;j=from[j])out.unshift(brNav[j]);return out;
}
function brMove(p,dx,dz,r=.36){
 const nx=p.x+dx,nz=p.z+dz;
 if(brFree(nx,p.z,r))p.x=nx;
 if(brFree(p.x,nz,r))p.z=nz;
}
let brRole='assault';
function brResetGround(){
 brClear();brRole='assault';
 brGround={id:0,team:0,x:0,z:3,a:0,hp:0,max:110,t:0,fire:0,flash:0,hit:0,done:false,awaiting:true,
  cover:BR_COVER,posts:[
   {id:'A',x:0,z:11,r:3.65,own:0,p:100,c:[0,0],notice:0},
   {id:'B',x:0,z:29.25,r:4.0,own:-1,p:0,c:[0,0],notice:0},
   {id:'C',x:0,z:43,r:4.05,own:1,p:-100,c:[0,0],notice:0}
  ],units:[],rays:[],tickets:[BR_TICKETS,BR_TICKETS],bleed:0,nextWave:BR_WAVE,stats:[0,0,0],msg:'',msgUntil:0,deadAt:0,hudAt:0};
 for(let t=0;t<2;t++)for(let i=0;i<6;i++){const u={id:t*10+i+1,team:t,ally:t===0};brGround.units.push(u);brSpawnAI(u,i,true)}
 brRoom.hidden=false;$('brMute').textContent=soundEnabled?'音 ON':'音 OFF';brOverlay('deploy');brHUD();
}
function brSpawnAt(team,p,i){
 const off=[[-1.25,-.8],[1.25,-.8],[0,1.25],[-2.3,.4],[2.3,.4],[-.6,2.0],[.6,-2.0]];
 for(let n=0;n<off.length;n++){
  const [x,z]=off[(n+i)%off.length],q={x:p.x+x,z:p.z+z*(team===0?1:-1)};
  if(brFree(q.x,q.z,.46))return q;
 }
 return brBase(team);
}
function brSpawnAI(u,i,fresh=false){
 const s=brGround,own=s.posts.filter(p=>p.own===u.team&&p.c[1-u.team]===0);
 const p=fresh?(u.team===0?s.posts[0]:s.posts[2]):own.sort((a,b)=>u.team===0?b.z-a.z:a.z-b.z)[0]||brBase(u.team);
 Object.assign(u,brSpawnAt(u.team,p,i),{hp:i%4===2?126:92,max:i%4===2?126:92,a:u.team===0?0:Math.PI,
  cd:.3+i*.09,route:[],plan:i*.09,goal:null,next:null,safe:s.t+1.0,hit:-1});
}
function brDeploy(p){
 const s=brGround;
 if(!s||s.done||!s.awaiting||s.t<s.deadAt||s.t>=BR_TOTAL)return;
 if(p&&(!s.posts.includes(p)||p.own!==0||p.c[1]>0))return;
 const role=BR_ROLES[brRole],origin=p||brBase(0);
 Object.assign(s,brSpawnAt(0,origin,2),{hp:role.hp,max:role.hp,a:0,awaiting:false,fire:0,flash:0,hit:0,safe:s.t+1.25,msg:role.label+'で出撃',msgUntil:s.t+2.6});
 $('brResult').hidden=true;brClear();brView.focus();brHUD();
}
function brKill(u,source){
 const s=brGround;if(u.hp<=0||s.done)return;
 u.hp=0;s.tickets[u.team]=Math.max(0,s.tickets[u.team]-1);
 if(source===s)s.stats[0]++;
 if(u===s){s.stats[1]++;s.awaiting=true;s.deadAt=Math.max(s.t+2.5,s.nextWave);brClear();brOverlay('respawn')}
}
function brDamage(u,amount,source){const s=brGround;if(u.hp<=0||s.t<(u.safe||0))return;u.hit=u===s?.20:s.t;if(u.hp<=amount)brKill(u,source);else u.hp-=amount}
function brShoot(s,from,target){
 const f=from.a||0,end=target||{x:from.x+Math.sin(f)*14,z:from.z+Math.cos(f)*14};
 s.rays.push({x:from.x,z:from.z,tx:end.x,tz:end.z,t:.12,enemy:from.team===1,player:from===s});
 if(from===s)audioEffect('shot',.42);else if(brDist(s,from)<14)audioEffect('shot',.10);
}
function brAnnounce(t){const s=brGround;s.msg=t;s.msgUntil=s.t+3.2}
function brOverlay(kind){
 const s=brGround,res=$('brResult');
 res.hidden=false;
 const end=kind==='win'||kind==='lose'||kind==='draw';
 $('brEnd').textContent=end?(kind==='win'?'VICTORY':kind==='lose'?'DEFEAT':'DRAW'):(kind==='deploy'?'出撃準備':'再出撃');
 $('brEndText').textContent=end?`制圧 ${s.stats[2]}回 ／ 撃破 ${s.stats[0]} ／ 戦闘不能 ${s.stats[1]} ｜ 残り増援 ${s.tickets[0]}対${s.tickets[1]}`:(kind==='deploy'?'兵科と出撃地点を選択。3拠点を奪い合うオフライン戦。':'再出撃の波を待っています。');
 $('brRetry').hidden=!end;
 const roles=$('brLoadout');roles.replaceChildren();$('brSpawn').replaceChildren();
 if(!end){
  for(const [key,r] of Object.entries(BR_ROLES)){
   const b=document.createElement('button');b.textContent=r.label;b.title=r.note;b.classList.toggle('active',brRole===key);b.onclick=()=>{brRole=key;for(const el of roles.children)el.classList.toggle('active',el===b);brOverlayChoices(true)};roles.append(b)
  }brOverlayChoices(true);
 }
}
function brOverlayChoices(force=false){
 const s=brGround;if(!s||s.done||!s.awaiting)return;
 const delay=Math.ceil(Math.max(0,s.deadAt-s.t)),posts=s.posts.filter(p=>p.own===0&&p.c[1]===0);
 const key=[delay,brRole,...posts.map(p=>p.id)].join(':');
 if(!force&&s.spawnKey===key)return;s.spawnKey=key;
 const target=$('brSpawn');target.replaceChildren();
 const info=BR_ROLES[brRole];
 $('brEndText').textContent=(delay?`次の増援まで ${delay}秒。 `:'出撃地点を選択。 ')+info.note+' / 耐久 '+info.hp;
 for(const p of [null,...posts]){
  const b=document.createElement('button');b.textContent=p?p.id+' '+BR_NAMES[s.posts.indexOf(p)]:'後方の着艦地点';b.disabled=delay>0;b.onclick=()=>brDeploy(p);target.append(b)
 }
}
function brFinish(result){const s=brGround;if(s.done)return;s.done=true;brClear();brOverlay(result);$('brRetry').focus()}
function brHUD(){
 const s=brGround;if(!s||s.t<s.hudAt)return;s.hudAt=s.t+.10;
 const time=Math.ceil(Math.max(0,BR_TOTAL-s.t));
 $('brStatus').textContent=`増援 ${s.tickets[0]} : ${s.tickets[1]} ｜ ${Math.floor(time/60)}:${('0'+time%60).slice(-2)}`;
 const p=s.posts.find(p=>s.hp>0&&brDist(s,p)<p.r);
 $('brGoal').textContent=s.msgUntil>s.t?s.msg:p?(p.c[0]&&p.c[1]?`${p.id} 交戦中`:p.own===0?`${p.id} 防衛中`:`${p.id} 制圧中 ${Math.round(Math.max(0,p.p))}%`):s.awaiting?'出撃地点を選択':`${BR_ROLES[brRole].label} ｜ 耐久 ${Math.ceil(s.hp)}/${s.max}`;
 $('brBar').style.width=Math.max(0,s.hp/s.max)*100+'%';
 const chips=$('brPosts');const key=s.posts.map(p=>p.id+':'+p.own+':'+(p.c[0]&&p.c[1]?'!':'')).join(',');
 if(chips.dataset.key!==key){chips.dataset.key=key;chips.replaceChildren();s.posts.forEach((q,i)=>{const b=document.createElement('span');b.className=q.own===0?'brBlue':q.own===1?'brRed':'';b.textContent=q.id+' '+BR_NAMES[i]+(q.c[0]&&q.c[1]?' !':'');chips.append(b)})}
 brOverlayChoices();
}
function brAssign(u){
 const s=brGround,t=u.team;
 // Different roles within both AI teams: nearest pressured fort, center, or deep flank.
 const i=(u.id-1)%10;
 let post;
 if(i===0||i===3){post=s.posts.filter(p=>p.own===t&&p.c[1-t]>0).sort((a,b)=>brDist(u,a)-brDist(u,b))[0]}
 if(!post){
  const order=i===4||i===5?(t===0?[2,1,0]:[0,1,2]):(t===0?[1,2,0]:[1,0,2]);
  post=order.map(j=>s.posts[j]).find(p=>p.own!==t)||s.posts[1];
 }
 const side=(i%2?1:-1),flank=i===4||i===5;
 let goal={x:post.x+side*(flank?2.65:.9+(i%3)*.27),z:post.z+(i%2?.85:-.55)};
 if(!brFree(goal.x,goal.z,.48))goal={x:post.x,z:post.z};
 if(!brFree(goal.x,goal.z,.48))goal={x:side*3.7,z:post.z};
 const forceFlank=flank&&(t===0?u.z<21&&goal.z>27:u.z>34&&goal.z<27);
 const via=forceFlank?{x:side*4.8,z:t===0?24:28}:goal;
 u.route=brPath(u,via);u.goal=goal;if(forceFlank)u.route.push(...brPath(via,goal));
}
function brAI(u,dt){
 if(u.hp<=0)return;
 const s=brGround;
 u.cd-=dt;u.plan-=dt;
 if(u.plan<=0){u.plan=.6+(u.id%5)*.10;brAssign(u)}
 const candidates=s.units.filter(t=>t.team!==u.team&&t.hp>0&&s.t>t.safe);
 if(u.team===1&&s.hp>0&&s.t>=s.safe)candidates.push(s);
 let target=null,best=13;
 for(const v of candidates){const d=brDist(u,v);if(d<best&&brLOS(u,v)){target=v;best=d}}
 if(target&&u.cd<=0){
  const heavy=(u.id-1)%4===2;
  u.a=Math.atan2(target.x-u.x,target.z-u.z);u.cd=(heavy?.43:.64)+(u.id%3)*.10;
  brShoot(s,u,target);brDamage(target,heavy?10:16,u)
 }
 if(u.route.length){
  const next=u.route[0],d=brDist(u,next);
  if(d<.43){u.route.shift();return}
  if(!target)u.a=Math.atan2(next.x-u.x,next.z-u.z);
  let move=Math.min(d,(target?2.1:3.45)*dt);
  const ax=(next.x-u.x)/d,az=(next.z-u.z)/d;
  let sx=0,sz=0;
  for(const friend of s.units){
   if(friend===u||friend.hp<=0||friend.team!==u.team)continue;
   const gap=brDist(u,friend);
   if(gap<.92){const spread=(.92-gap)*.52;if(gap<.03){sx+=(u.id<friend.id?-.7:.7)*spread;sz+=.32*spread}else{sx+=(u.x-friend.x)/gap*spread;sz+=(u.z-friend.z)/gap*spread}}
  }
  brMove(u,ax*move+sx*dt,az*move+sz*dt);
 }
}
function brTakePosts(s,dt){
 const alive=s.units.filter(u=>u.hp>0);if(s.hp>0)alive.push(s);
 let n0=0,n1=0;
 for(const p of s.posts){
  p.c=[0,0];for(const u of alive)if(brDist(p,u)<p.r&&brLOS(p,u))p.c[u.team]++;
  const [a,b]=p.c,old=p.own;
  if(a>0&&b===0){
   p.p=Math.min(100,p.p+(19+Math.min(a-1,3)*5)*dt);
   if(p.p>=0&&p.own===1)p.own=-1;
   if(p.p>=100)p.own=0;
  }else if(b>0&&a===0){
   p.p=Math.max(-100,p.p-(19+Math.min(b-1,3)*5)*dt);
   if(p.p<=0&&p.own===0)p.own=-1;
   if(p.p<=-100)p.own=1;
  }
  if(old!==p.own){if(p.own===0)audioEffect('alert',.30);if(p.own===0&&s.hp>0&&brDist(s,p)<p.r)s.stats[2]++;
   brAnnounce(p.id+' '+(p.own===0?'を確保':p.own===1?'を敵が確保':'が中立化'))}
  if(p.own===0)n0++;if(p.own===1)n1++;
 }
 const lead=n0-n1;s.bleed+=dt;
 while(s.bleed>=2.8){s.bleed-=2.8;if(lead)s.tickets[lead>0?1:0]=Math.max(0,s.tickets[lead>0?1:0]-(Math.abs(lead)>1?2:1))}
}
function brStep(dt){
 const s=brGround;if(!s||s.done)return;
 // Do not start the battle clock until the opening class/spawn selection.
 if(s.awaiting&&s.t===0&&s.stats[1]===0)return;
 s.t+=dt;s.fire-=dt;s.flash-=dt;s.hit-=dt;s.rays=s.rays.filter(r=>(r.t-=dt)>0);
 if(s.hp>0){
  s.a+=((brDown('e')||brDown('arrowright')?1:0)-(brDown('q')||brDown('arrowleft')?1:0))*dt*1.95;
  let f=(brDown('w')||brDown('arrowup')?1:0)-(brDown('s')||brDown('arrowdown')?1:0),
  j=(brDown('d')?1:0)-(brDown('a')?1:0);
  const role=BR_ROLES[brRole],v=role.speed*dt/(f&&j?Math.SQRT2:1),sin=Math.sin(s.a),cos=Math.cos(s.a);
  brMove(s,(f*sin+j*cos)*v,(f*cos-j*sin)*v);
  if(brDown(' ')&&s.fire<=0){
   s.fire=role.cool;s.flash=.10;
   const hits=s.units.filter(u=>u.team===1&&u.hp>0).map(u=>{const x=u.x-s.x,z=u.z-s.z;return {u,angle:Math.abs(Math.atan2(x*cos-z*sin,x*sin+z*cos)),d:brDist(s,u)}})
    .filter(x=>x.d<role.range&&x.angle<(brRole==='scout'?.073:.125)+Math.min(.40,1.05/Math.max(.1,x.d))&&brLOS(s,x.u))
    .sort((a,b)=>a.angle-b.angle||a.d-b.d);
   const target=hits[0]?.u;if(target)brDamage(target,role.dmg,s);brShoot(s,s,target);
  }
 }
 for(const u of s.units)brAI(u,dt);
 brTakePosts(s,dt);
 if(!s.tickets[0]||!s.tickets[1]||s.t>=BR_TOTAL){
  const d=s.tickets[0]-s.tickets[1];brFinish(d>0?'win':d<0?'lose':'draw');brHUD();return;
 }
 if(s.t>=s.nextWave){
  s.nextWave+=BR_WAVE;
  for(const u of s.units)if(u.hp<=0)brSpawnAI(u,(u.id-1)%10);
 }
 brHUD();
}
