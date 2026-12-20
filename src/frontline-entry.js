// Separate operation; existing version-1 campaign saves remain untouched.
const brRoom=$('boardingRoom'), brView=$('boardingView'), brCtx=brView.getContext('2d');
const brFlight=document.createElement('div');brFlight.id='boardingFlight';brFlight.hidden=true;
brFlight.innerHTML='<p id="brFlightText" role="status"></p><button id="brDock" disabled>着艦して降りる</button> <button id="brAbort">作戦終了</button>';
stage.append(brFlight);
const brMark=document.createElement('div');brMark.id='boardingMark';brMark.hidden=true;brMark.textContent='◇';stage.append(brMark);
const brStart=document.createElement('button');brStart.id='brStart';brStart.className='primary';brStart.textContent='NEXUS 統合作戦';
$('gassault').after(brStart);
const brQuick=document.createElement('button');brQuick.id='brQuick';brQuick.textContent='地上戦だけ試す';brStart.after(brQuick);
const brBackdrop=document.createElement('span');brBackdrop.className='br-mode-hint';brBackdrop.textContent='シールドを突破し、着艦してA・B・Cを奪い合う';brQuick.after(brBackdrop);
const brBay=V(0,0,715), brRelay=V(0,8,815), BR_RELAY_START=17;
let brFlying=false, brGround=null, brPrev=0, brDrag=null,brBaseHull=null,brSavedView=null;
const brKeys=new Set(),brPointers=new Map();
const brDown=k=>brKeys.has(k)||[...brPointers.values()].includes(k);
function brClear(){brKeys.clear();brPointers.clear();brDrag=null}
function closeIntegratedMode(){
 if(brSavedView!==null){bridgeView=brSavedView;brSavedView=null}
 brFlying=false;brGround=null;brBaseHull=null;brClear();brRoom.hidden=true;brFlight.hidden=true;brMark.hidden=true;explosionFlash=[];
}
function brLeave(){reset();openGalaxy();brStart.focus()}
function brLaunch(){
 if(galaxy.invasion||saveModal)return;
 setupAssault();
 brFlying=true;partAim='shield';manualAuto=false;$('pilotAuto').textContent='自動射撃 OFF';brSavedView=bridgeView;bridgeView=false;
 const base=brBaseHull=stationTarget();base.capacity=2;
 // The assault team suppresses a localized shield relay, not the entire station's shield system.
 base.parts.shield=BR_RELAY_START;base.shield=base.maxShield*BR_RELAY_START/100;
 const carrier=ships.find(s=>!s.team&&s.type==='carrier');
 carrier.p=V(0,0,-575);carrier.yaw=0;
 launch(carrier);
 const wing=ships.find(s=>!s.team&&s.wing);
 wing.p=V(0,0,-505);wing.yaw=0;wing.pitch=0;
 for(let i=0;i<2;i++){
  const side=i?1:-1;
  const escort=ships.filter(s=>!s.team&&s.type==='wedge')[i];
  escort.p=V(side*230,side*29,350+i*35);escort.target=base;escort.order='attack';
  launch(escort);
  const support=ships.at(-1);support.p=V(side*180,side*27,284+i*60);
  const u=spawn(1,'efighter',V(side*210,side*33,600+i*30),'迎撃隊 '+(i+1));
  u.target=support;u.order='attack';
 }
 boardShip(wing);locked=base;
 log('統合作戦：中継シールドを破壊して基地へ乗り込む。');brFlight.hidden=false;brTickFlight();
}
function brShieldDown(){return !!brBaseHull?.alive&&(brBaseHull.parts?.shield??100)<=0}
function brCanDock(){return brFlying&&brBaseHull===stationTarget()&&brShieldDown()&&fighterPilot()&&!paused&&!finished&&!saveModal&&dist(pilotShip.p,brBay)<=165}
function brTickFlight(){
 if(!brFlying)return;
 if(galaxyOpen||scenario!==5||stationTarget()!==brBaseHull){brFlying=false;brFlight.hidden=true;brMark.hidden=true;return}
 const s=fighterPilot()?pilotShip:null,target=brShieldDown()?brBay:brRelay,d=s?dist(s.p,target):Infinity;
 const ready=brCanDock(),q=project(target),inFrame=q&&q.x>0&&q.x<W&&q.y>0&&q.y<H;
 brMark.hidden=!inFrame||saveModal||finished;
 if(inFrame){brMark.style.left=q.x+'px';brMark.style.top=q.y+'px'}
 $('brDock').disabled=!ready;
 const p=Math.round(brBaseHull.parts?.shield??0);
 $('brFlightText').textContent=finished?'作戦終了。再戦で最初から挑戦できます。':ready?'格納庫到達 ｜ 着艦して歩兵戦へ（J）':!s?'「戦闘機に搭乗」で作戦に戻る':brShieldDown()?`02 格納庫へ ◇ ${Math.round(d)} m ｜ 165 m 以内で着艦`:`01 中継シールド ${Math.round(p/BR_RELAY_START*100)}% ｜ 基地をロックして射撃`;
}
function brDock(){
 if(!brCanDock())return;
 brFlying=false;brFlight.hidden=true;brMark.hidden=true;paused=true;visibilityPaused=false;keys.clear(); brResetGround();
}
