const fs=require('fs'),vm=require('vm'),assert=require('assert');
const surfaces=[];
function makeCanvas(w,h){const base={width:w,height:h};const grad={addColorStop(){}};const ctx=new Proxy({},{get(o,k){return k==='createRadialGradient'||k==='createLinearGradient'?()=>grad:k==='measureText'?(s)=>({width:s.length*7}):typeof o[k]!=='undefined'?o[k]:(...args)=>{if(args.some(x=>typeof x==='number'&&!Number.isFinite(x)))throw Error('nonfinite draw '+String(k));}}});base.getContext=()=>ctx;surfaces.push(base);return base}
const html=fs.readFileSync(process.env.VC_HTML||'index.html','utf8'),code=html.split('<script>',2)[1].split('</script>',1)[0];
const nodes=new Map(),map=new Map([['void-command-campaign-v09','sentinel']]);let width=1200,height=720;
class El{
 constructor(tag='div',id=''){this.tagName=tag;this.id=id;this.style={};this.dataset={};this.children=[];this.hidden=id==='err'||id==='gDefend';this.e={};const cls=new Set();this.classList={add:(...k)=>k.forEach(x=>cls.add(x)),remove:(...k)=>k.forEach(x=>cls.delete(x)),contains:x=>cls.has(x),toggle:(x,on=!cls.has(x))=>{on?cls.add(x):cls.delete(x);return on}}}
 set innerHTML(s){this._html=s;for(const m of s.matchAll(/<([\w-]+)[^>]*\bid="([^"]+)"/g))if(!nodes.has(m[2]))nodes.set(m[2],new El(m[1],m[2]));}
 get innerHTML(){return this._html??''}
 get firstElementChild(){return this.children[0]}
 get clientWidth(){return this.id==='map'?150:width} get clientHeight(){return this.id==='map'?110:height}
 get width(){return this.canvas?.width??this._w??300} set width(v){this._w=v;if(this.canvas)this.canvas.width=v}
 get height(){return this.canvas?.height??this._h??150} set height(v){this._h=v;if(this.canvas)this.canvas.height=v}
 getContext(type){if(type!=='2d')return null;return (this.canvas??=makeCanvas(this.width,this.height)).getContext('2d')}
 getBoundingClientRect(){return {width:this.clientWidth,height:this.clientHeight,left:0,top:0}}
 addEventListener(k,f){(this.e[k]??=[]).push(f)} setAttribute(k,v){this[k]=v} removeAttribute(k){delete this[k]}
 append(...n){this.children.push(...n);n.forEach(x=>{if(x?.id)nodes.set(x.id,x)})}
 appendChild(n){this.append(n);return n} after(n){if(n.id)nodes.set(n.id,n)} replaceChildren(...n){this.children=[];this.append(...n)}
 querySelectorAll(){return []} querySelector(){return new El()} focus(){} closest(){return null} matches(){return false} setPointerCapture(){} hasPointerCapture(){return false} releasePointerCapture(){} remove(){} click(){this.onclick?.()}
}
for(const m of html.matchAll(/<([\w-]+)[^>]*\bid="([^"]+)"/g))nodes.set(m[2],new El(m[1],m[2]));
const document=new El();document.hidden=false;document.body=new El();document.getElementById=id=>nodes.get(id)??null;document.createElement=t=>new El(t);
document.createElementNS=(ns,t)=>Object.assign(new El(t),{namespaceURI:ns});
const q=[],window=new El();
const sandbox={document,window,location:{search:'?renderer=canvas'},navigator:{userAgent:'test'},performance:{now:()=>0},devicePixelRatio:1,requestAnimationFrame:f=>q.push(f),matchMedia:()=>({matches:false}),localStorage:{getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)},innerWidth:width,innerHeight:height,console,URLSearchParams,URL,confirm:()=>true, ResizeObserver: class {observe(){}},setTimeout:()=>0};
const ctx=vm.createContext(sandbox);
const ev=s=>vm.runInContext(s,ctx);
ev(code);
assert(ev('galaxyOpen'));
if(process.env.VC_EXPORT_OLD){
 ev("setupAssault();boardFighter();keys.add('b');for(let i=0;i<20;i++)update(.04);keys.clear()");
 const fixture=ev('captureSave()');
 assert(fixture.battle?.ships.some(s=>s.type==='fighter'));
 fs.writeFileSync(process.env.VC_EXPORT_OLD,JSON.stringify(fixture));
 console.log('Old-format snapshot exported');
 process.exit(0);
}
if(process.env.VC_OLD_SAVE){
 sandbox.fixture=JSON.parse(fs.readFileSync(process.env.VC_OLD_SAVE,'utf8'));
 ev('restoreSave(fixture)');
 assert(ev('started&&paused&&mode==="pilot"&&pilotShip.wing&&scenario===5'));
 assert(ev('Math.abs(pilotShip.boost-fixture.battle.ships.find(s=>s.id===fixture.battle.pilot).boost)<1e-8'));
 assert(ev("validateSave(captureSave()).version===1"));
 ev('openGalaxy()');
 console.log('Verified v2.1 in-flight save imports and re-exports');
}
// Analytic flight/load preservation: bounds, stable frames, finite rotations, response after drag.
ev(`const probe={id:999,yaw:0,pitch:0,speed:130,p:V(),boost:100};
 accumulateFlightDrag(probe,220,-70,1100,700);
 for(let i=0;i<100;i++)updateFlight(probe,.04,new Set(['w','b']),FIELD)`);
assert(ev("probe.yaw>.10&&probe.pitch>.05&&probe.flightSpeed>130"));
assert(ev("probe.p.every(Number.isFinite)&&Math.abs(probe.pitch)<=1.04&&probe.boost>=0&&probe.boost<=100"));
assert(ev("Math.abs(dot(fighterBasis(probe).f,fighterBasis(probe).u))<1e-8"));
assert(ev("Array.from(modelMatrix(probe.p,probe.yaw,14,probe.pitch,.37)).every(Number.isFinite)"));
// The result screen must restart the same mission, not merely a mission with a station.
const forceSpaceLoss=()=>ev("for(const s of ships)if(s.team===0){s.hp=0;s.alive=false}update(.05);brTickFlight()");
ev("brStart.onclick()");
forceSpaceLoss();
assert(ev("finished && brFlying && !$('overlay').classList.contains('hidden')"));
ev("$('again').onclick()");
assert(ev("started && !finished && brFlying && fighterPilot() && brRoom.hidden && !brFlight.hidden && brBaseHull===stationTarget() && brBaseHull.parts.shield===BR_RELAY_START"), "Integrated retry must restart in the fighter with its docking objective");
ev("$('gassault').onclick()");
forceSpaceLoss();
assert(ev("finished && !brFlying"));
ev("$('again').onclick()");
assert(ev("started && !finished && !brFlying && !fighterPilot() && brFlight.hidden && stationTarget().parts.shield===100"), "Legacy retry must remain in the legacy space-only mission");
console.log('Verified integrated and legacy mission defeat/retry paths');
ev("$('gassault').onclick()");
assert(ev('stationTarget().alive && !brFlying'));
ev('brStart.onclick()');
assert(ev('brFlying && fighterPilot() && started && brBaseHull.alive'));
assert(ev("$('brDock').disabled && !brShieldDown()"));
ev("brDock()");
assert(ev('brGround===null'));
// Ai and the player drive the suppression during a full simulation; return towards the aperture if necessary.
ev(`keys.add('w');keys.add(' ');let flightDone=false;
 for(let i=0;i<2200&&!finished&&!flightDone;i++){
  if(!fighterPilot())boardFighter();
  if(fighterPilot()){
   const dest=brShieldDown()?brBay:brRelay,d=sub(dest,pilotShip.p);
   const yaw=Math.atan2(d[0],d[2]),pitch=Math.atan2(d[1],Math.hypot(d[0],d[2]));
   pilotShip.yaw=wrapAngle(pilotShip.yaw+clamp(wrapAngle(yaw-pilotShip.yaw),-.076,.076));pilotShip.pitch=clamp(pilotShip.pitch+clamp(pitch-pilotShip.pitch,-.045,.045),-1.04,1.04);locked=brBaseHull;
   if(len(d)<215){keys.delete('w');keys.add('s')}else{keys.delete('s');keys.add('w')}
  }
  update(.04);flightDone=brCanDock();
 }
 keys.clear();brTickFlight();`);
console.log('Integrated flight',ev('JSON.stringify({flightDone,elapsed,finished,shield:brBaseHull.parts.shield,pilot:pilotShip.type,range:dist(pilotShip.p,brBay)})'));
assert(ev("flightDone && !$('brDock').disabled && brShieldDown()"));
ev("$('brDock').onclick()");
assert(ev('brGround && paused && !brFlying && !brRoom.hidden'));
assert(ev("brGround.awaiting && !$('brResult').hidden && $('brLoadout').children.length===3"));
ev('brStep(.05)');assert(ev('brGround.t===0'));
ev("$('brLoadout').children[1].onclick(); $('brSpawn').children[0].onclick()");
assert(ev("brGround.hp===170 && brRole==='heavy' && $('brResult').hidden"));
ev('brDraw()');width=390;height=760;ev('brDraw()');width=1200;height=720;
assert(ev('brPath({x:0,z:11},{x:0,z:43}).length>=2 && brPath({x:0,z:43},{x:0,z:11}).length>=2'));
ev('for(let i=0;i<500;i++){if(brGround.done)break;brStep(.04)}');
assert(ev('brGround.units.some(u=>u.team===0&&u.z>23) && brGround.units.some(u=>u.team===1&&u.z<35)'));
ev('const test=brGround,mid=test.posts[1];test.units.forEach(u=>{u.hp=0});Object.assign(test,{x:0,z:29.5,safe:0,hp:170});test.units[5].hp=70;Object.assign(test.units[5],{x:1,z:29.8,team:1});mid.p=0;mid.own=-1;brTakePosts(test,2)');
assert(ev('mid.p===0&&mid.c[0]===1&&mid.c[1]===1'));
ev('test.units[5].hp=0;for(let i=0;i<140;i++)brTakePosts(test,.04)');
assert(ev('mid.own===0&&test.stats[2]===1'));
ev('let prior=test.tickets[1];brTakePosts(test,3)');
assert(ev('test.tickets[1]<prior'));
ev('brKill(test,test.units[8])');
assert(ev("test.hp===0 && test.awaiting && !$('brResult').hidden && test.stats[1]===1"));
ev('brDeploy(null)');assert(ev('test.hp===0'));
ev('test.t=test.deadAt;mid.c[1]=0; brRole="scout";brDeploy(mid)');
assert(ev("test.hp===85 && Math.abs(test.z-mid.z)<3 && !test.awaiting"));
ev('test.tickets=[21,0];brStep(.04)');
assert(ev("test.done&&$('brEnd').textContent==='VICTORY'"));
ev("$('brRetry').onclick()");
assert(ev('brGround!==test&&brGround.awaiting&&brGround.tickets[0]===58'));
ev("$('brGalaxy').onclick()");
assert(ev('brGround===null && galaxyOpen && brBaseHull===null'));
ev("$('brQuick').onclick();brDeploy(null);let active=brGround;for(let i=0;i<4550&&!active.done;i++){brStep(.04); if(active.awaiting&&active.t>=active.deadAt)brDeploy(null)}");
assert(ev('active.done&&active.t<=180.05&&active.units.every(u=>Number.isFinite(u.x)&&Number.isFinite(u.z)&&brFree(u.x,u.z,.34))'));
for(const n of [5,15,25]){
 sandbox.size=n;
 ev('closeGalaxy();scenario=size;reset();start();launchAll();for(let i=0;i<4200&&!finished;i++)update(.05);');
 assert(ev('finished&&ships.every(s=>s.p.every(Number.isFinite))'));
 console.log(n+'v'+n,ev('elapsed.toFixed(2)')+'s, finished');
}
assert.equal(map.get('void-command-campaign-v09'),'sentinel');
console.log('PASS original assault, shield/dock, flight bounds, classes, AI routes, contested capture, tickets, respawn, full ground match, canvas, original fleet sizes');
