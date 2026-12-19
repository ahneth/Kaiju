/* Kaiju Rampage 3D v1.5.0 — game.js: game state, battle modes, damage, attacks, CPU AI, army waves */
"use strict";
/* ============ GAME STATE ============ */
/* Modes: 'city' = City Destruction (solo, smash 80%),
   'vs' = 1-vs-1 against a CPU kaiju (KO to win),
   'royale' = Battle Royale, all 4 kaiju, 3:00, highest score wins.
   Battle scoring: building KO +100, landmark KO +500, army KO +75,
   relic +150, damage to a kaiju +0.05 per HP, kaiju KO +600.
   Battle kaiju have 10x HP (Godzilla 13000, Mecha 11500, Ghidorah 9500, Gamera 12000)
   so duels last; attack damage is unchanged. They start far apart at
   opposite corners of the map, facing the city centre.
   Growth (battle modes): every 5 buildings destroyed = +1 level
   (+7% attack, +400 max HP, slightly bigger). Relic boosts last 14s:
   ATK x1.6, SPEED x1.45, DEF takes 45% damage; HEAL restores 28% HP.
   Landmarks in battle modes have 1800 HP, drop a relic when destroyed
   and return after 35s. A KO'd CPU is out; player KO ends the game. */
let sceneData=null,sceneT=0,camYaw=Math.PI/2,camPos=new THREE.Vector3(0,500,900);
function cfgOf(a){return KAIJU[a.kind];}
function atkMult(a){return (1+a.level*.07)*(a.buffs.atk>0?1.6:1);}
function spdMult(a){return a.buffs.spd>0?1.45:1;}
function defMult(a){return a.buffs.def>0?.45:1;}
function allActors(){return G?[G.kaiju].concat(G.cpus):[];}
function aliveActors(){return allActors().filter(a=>!a.dead);}
function shakeNear(x,y,amt){
  if(!G)return;
  const k=G.kaiju,d=Math.hypot(x-k.x,y-k.y);
  addShake(amt*clamp(1-d/1000,0,1));
}
function makeActor(kind,x,y,isPlayer,heading,hpMult){
  const cfg=KAIJU[kind],h=heading==null?Math.PI/2:heading;
  const maxhp=Math.round(cfg.hp*(hpMult||1));
  return {kind,x,y,heading:h,dirX:Math.sin(h),dirY:Math.cos(h),
    hp:maxhp,maxhp,en:100,walk:0,moving:false,
    stompCd:0,roarCd:0,beamOn:false,beamTick:0,hurtT:0,roarT:0,stompT:0,
    dead:false,fallT:0,stepT:0,isPlayer:!!isPlayer,score:0,kills:0,
    buildings:0,level:0,buffs:{atk:0,spd:0,def:0},healFx:0,buffShow:null,
    stunT:0,alt:0,lift:null,kx:0,ky:0,model:null,aura:null,auraType:null,
    jetT:0,jetAngle:0,jetHitCd:0,dizzyT:0,chargeT:0,fireCd:0,guardFxT:0,
    charging:false,chargeStartEn:0,chargeTierShown:0,chargeSndT:0,blastT:0,blastPow:0,enDelay:0,hintCd:0,
    beams:[],ai:null,slot:-1,pname:'',isHuman:false,cpuControlled:false,
    cineFall:0,cineFallDir:1,cineLanded:false,cineStarT:0,
    netIn:null,authX:x,authY:y,authHeading:h,netMoving:false};
}
/* coloured aura + icon above the head while a relic boost is active */
const RELIC_TEX={};
function relicIconTex(type){
  if(RELIC_TEX[type])return RELIC_TEX[type];
  const r=RELICS[type],c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d');
  g.beginPath();g.arc(64,64,56,0,7);g.fillStyle='rgba(20,12,44,.88)';g.fill();
  g.lineWidth=9;g.strokeStyle=r.color;g.stroke();
  g.font='62px sans-serif';g.textAlign='center';g.textBaseline='middle';
  g.fillText(r.icon,64,70);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  RELIC_TEX[type]=tex;return tex;
}
function buildAura(a){
  const group=new THREE.Group();
  const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:SOFT,color:0xffffff,transparent:true,
    opacity:.5,depthWrite:false,blending:THREE.AdditiveBlending}));
  glow.scale.set(330,330,1);glow.position.y=98;group.add(glow);
  const rings=[];
  [[92,3.4,64,1.22],[112,2.4,92,1.62]].forEach(cfg=>{
    const ring=new THREE.Mesh(new THREE.TorusGeometry(cfg[0],cfg[1],8,44),
      new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.9,
        depthWrite:false,blending:THREE.AdditiveBlending}));
    ring.position.y=cfg[2];ring.rotation.x=cfg[3];group.add(ring);rings.push(ring);
  });
  const icon=new THREE.Sprite(new THREE.SpriteMaterial({transparent:true,depthWrite:false}));
  icon.scale.set(80,80,1);icon.position.y=302;group.add(icon);
  group.visible=false;
  a.model.group.add(group);
  a.aura={group,glow,rings,icon};a.auraType=null;
  if(a.isPlayer)kaijuModel._aura=group;
  /* charge telegraph: glowing ring + halo that grows with charge power,
     so a charging kaiju (yours or a CPU's) is easy to read and dodge */
  const cg=new THREE.Group();
  const ccol=new THREE.Color(cfgOf(a).beamColor);
  const cglow=new THREE.Sprite(new THREE.SpriteMaterial({map:SOFT,color:ccol,transparent:true,
    opacity:.55,depthWrite:false,blending:THREE.AdditiveBlending}));
  cglow.scale.set(300,300,1);cglow.position.y=110;cg.add(cglow);
  const crings=[];
  [[98,4.5,7],[72,3,26]].forEach(rc=>{
    const ring=new THREE.Mesh(new THREE.TorusGeometry(rc[0],rc[1],8,44),
      new THREE.MeshBasicMaterial({color:ccol,transparent:true,opacity:.92,
        depthWrite:false,blending:THREE.AdditiveBlending}));
    ring.rotation.x=Math.PI/2;ring.position.y=rc[2];cg.add(ring);crings.push(ring);
  });
  cg.visible=false;a.model.group.add(cg);
  a.chargeFx={group:cg,glow:cglow,rings:crings};
}
function updateChargeFx(a,t){
  if(!a.chargeFx)return;
  const pow=a.charging?chargePow(a):(a.blastT>0?a.blastPow*.75:0);
  a.chargeFx.group.visible=pow>0&&!a.dead;
  if(pow<=0)return;
  const pulse=1+Math.sin(t*(9+pow*13))*.07;
  const sc=(.62+pow*.85)*pulse;
  a.chargeFx.rings[0].scale.set(sc,sc,sc);
  a.chargeFx.rings[1].scale.set(sc*(1.08-pow*.18),sc*(1.08-pow*.18),sc*(1.08-pow*.18));
  a.chargeFx.rings[0].rotation.z=t*(2.4+pow*4);
  a.chargeFx.rings[1].rotation.z=-t*(3.4+pow*5);
  const gs=(240+pow*330)*pulse;
  a.chargeFx.glow.scale.set(gs,gs,1);
  a.chargeFx.glow.material.opacity=.34+pow*.42;
}
function auraTypeOf(a){
  if(a.buffShow&&((a.buffs[a.buffShow]>0)||(a.buffShow==='heal'&&a.healFx>0)))return a.buffShow;
  for(const t of['atk','spd','def'])if(a.buffs[t]>0)return t;
  if(a.healFx>0)return 'heal';
  return null;
}
function updateAura(a,t){
  if(!a.aura)return;
  const type=a.dead?null:auraTypeOf(a);
  a.aura.group.visible=!!type;
  if(!type){a.auraType=null;return;}
  if(a.auraType!==type){
    a.auraType=type;
    const col=new THREE.Color(RELICS[type].color);
    a.aura.glow.material.color.copy(col);
    for(const r of a.aura.rings)r.material.color.copy(col);
    a.aura.icon.material.map=relicIconTex(type);
    a.aura.icon.material.needsUpdate=true;
  }
  const pulse=1+Math.sin(t*8)*.1;
  a.aura.glow.scale.set(330*pulse,330*pulse,1);
  a.aura.glow.material.opacity=.42+Math.sin(t*8)*.14;
  a.aura.rings[0].rotation.z=t*2.8;
  a.aura.rings[1].rotation.z=-t*2.1;
  a.aura.icon.position.y=302+Math.sin(t*4.4)*8;
}
/* Multiplayer identity: player-name label above the head + a coloured
   ring at the feet, so duplicate kaiju are easy to tell apart. */
const SLOT_COLORS=['#ffd23f','#4dd8ff','#ff5d7a','#69f0ae'];
function buildNameTag(a){
  const c=document.createElement('canvas');c.width=384;c.height=96;
  const g=c.getContext('2d');
  const label=(a.pname||'CPU').slice(0,14);
  g.font='900 44px sans-serif';
  const w=Math.min(368,g.measureText(label).width+44);
  g.fillStyle='rgba(16,10,38,.82)';
  g.beginPath();g.roundRect((384-w)/2,14,w,68,34);g.fill();
  g.lineWidth=6;g.strokeStyle=SLOT_COLORS[a.slot&3];g.stroke();
  g.fillStyle='#ffffff';g.textAlign='center';g.textBaseline='middle';
  g.fillText(label,192,50);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));
  sp.scale.set(238,60,1);sp.position.y=352;
  a.model.group.add(sp);a.nameTag=sp;
  const ring=new THREE.Mesh(new THREE.RingGeometry(86,102,44),
    new THREE.MeshBasicMaterial({color:new THREE.Color(SLOT_COLORS[a.slot&3]),
      transparent:true,opacity:.9,depthWrite:false,side:THREE.DoubleSide}));
  ring.rotation.x=-Math.PI/2;ring.position.y=6;
  a.model.group.add(ring);a.slotRing=ring;
}
function disposeGroup(group){
  if(!group)return;
  group.traverse(o=>{
    if(o.geometry&&o.geometry!==SPH&&o.geometry!==BOX)o.geometry.dispose();
  });
}
function clearBattleEntities(){
  if(!G)return;
  for(const bp of G.burnPatches||[])if(bp.mesh)scene.remove(bp.mesh);
  if(G.burnPatches)G.burnPatches.length=0;
  for(const c of G.cpus||[])if(c.model){scene.remove(c.model.group);disposeGroup(c.model.group);}
  for(const r of G.relics||[]){scene.remove(r.group);disposeGroup(r.group);}
}
/* Nearest valid battle spawn to a corner target: on land, clear of
   parks/rivers/main roads, landmarks and the other spawns. Falls back
   to looser tiers so a spawn is always found. Buildings right around
   the spawn are cleared as a pad in newGame (no score for anyone). */
function cornerSpawn(city,target,avoid){
  const tiers=[null,null,null];
  for(let x=120;x<=WORLD.w-120;x+=20){
    for(let y=120;y<=WORLD.h-120;y+=20){
      const d=dist2(x,y,target.x,target.y);
      if(tiers[0]&&d>=tiers[0].d)continue;
      if(!inLand(city,x,y))continue;
      let tier=2;
      if(!(avoid&&avoid.some(o=>dist2(x,y,o.x,o.y)<500*500))&&
         !city.landmarks.some(lm=>dist2(x,y,lm.x,lm.y)<190*190))
        tier=blockedSpot(city,x,y,0)?1:0;
      if(!tiers[tier]||d<tiers[tier].d)tiers[tier]={x,y,d};
    }
  }
  const best=tiers[0]||tiers[1]||tiers[2]||target;
  return{x:best.x,y:best.y};
}
function newGame(reuseScene,mpCfg){
  clearBattleEntities();
  if(mpCfg){selMode=mpCfg.mode;selCity=mpCfg.city;
    selKaiju=mpCfg.roster[mpCfg.mySlot].kind;}
  const k=KAIJU[selKaiju],city=CITIES[selCity],mode=selMode,battle=mode!=='city';
  if(mpCfg||!reuseScene||!sceneData)sceneData=buildScene(selCity,selKaiju,mpCfg?mpCfg.seed:null);
  for(const b of sceneData.buildings){
    if(b.landmark)b.maxhp=battle?1800:(b.baseMaxhp||620);
    b.hp=b.maxhp;b.alive=true;b.fire=0;b.tilt=0;b.deadT=0;b.shakeT=0;b.burnT=0;b.respawnT=0;b.timerShown=-1;
    if(b.group){b.group.scale.set(1,1,1);b.group.rotation.set(0,0,0);b.group.visible=true;}
    if(b.rubble)b.rubble.visible=false;
    if(b.mat)b.mat.color.set('#ffffff');
    if(b.label)b.label.visible=false;
    if(b.hpBar)b.hpBar.visible=false;
    if(b.timerSp)b.timerSp.visible=false;
  }
  parts.length=0;
  for(const f of floaters){scene.remove(f.sp);}floaters.length=0;
  for(const r of rings){scene.remove(r.mesh);}rings.length=0;
  /* Battle modes: kaiju start far apart at opposite corners of the map
     (player NW, CPU SE, second CPU NE in Battle Royale), facing the
     city centre, with 10x HP. City Destruction keeps its usual spawn. */
  const hpMult=battle?10:1;
  const cornerTargets=BATTLE_SPAWNS[selCity];
  const placed=[];
  const battlePos=i=>{
    const pos=cornerSpawn(city,cornerTargets[i],placed);
    placed.push(pos);return pos;
  };
  const faceCentre=p=>Math.atan2(WORLD.w/2-p.x,WORLD.h/2-p.y);
  let player,cpus=[],cpuKinds=[];
  const mkCpuAi=()=>({think:rnd(.2,.6),mode:'fight',target:null,beamCd:rnd(1.4,2.8),roarT:rnd(9,18),chargeHold:0,
    strafe:Math.random()<.5?-1:1,strafeT:rnd(2,4)});
  if(mpCfg){
    /* Multiplayer: one actor per roster slot, corners in slot order.
       My actor is G.kaiju; everyone else (humans + CPU fill) is in
       G.cpus so all the battle HUD/AI code keeps working. */
    const actors=mpCfg.roster.map((r,slot)=>{
      const pos=battlePos(slot);
      const a=makeActor(r.kind,pos.x,pos.y,slot===mpCfg.mySlot,faceCentre(pos),hpMult);
      a.slot=slot;a.pname=r.name;a.isHuman=!!r.human;
      a.cpuControlled=!r.human;
      a.netIn={vx:0,vz:0,mag:0,beam:false};
      if(a.cpuControlled)a.ai=mkCpuAi();
      placed.push(a);
      return a;
    });
    player=actors[mpCfg.mySlot];
    player.model=kaijuModel;
    if(kaijuModel._aura){kaijuModel.group.remove(kaijuModel._aura);disposeGroup(kaijuModel._aura);}
    buildAura(player);buildNameTag(player);
    cpus=actors.filter(a=>a!==player);
    for(const a of cpus){
      a.model=buildKaiju(a.kind);
      a.model.group.scale.setScalar(KAIJU[a.kind].scale);
      a.model.group.position.set(a.x-WORLD.w/2,0,a.y-WORLD.h/2);
      a.model.group.rotation.y=a.heading;
      scene.add(a.model.group);
      buildAura(a);buildNameTag(a);
    }
    cpuKinds=cpus.map(a=>a.kind);
  }else{
    const pPos=battle?battlePos(0):city.spawn;
    player=makeActor(selKaiju,pPos.x,pPos.y,true,battle?faceCentre(pPos):Math.PI/2,hpMult);
    player.model=kaijuModel;
    if(kaijuModel._aura){kaijuModel.group.remove(kaijuModel._aura);disposeGroup(kaijuModel._aura);}
    buildAura(player);
    const others=Object.keys(KAIJU).filter(key=>key!==selKaiju);
    cpuKinds=mode==='vs'?[others[irnd(0,others.length-1)]]:mode==='royale'?others:[];
    cpuKinds.forEach((kind,i)=>{
      const pos=battlePos(i+1);
      const heading=faceCentre(pos);
      const cpu=makeActor(kind,pos.x,pos.y,false,heading,hpMult);
      cpu.cpuControlled=true;
      cpu.model=buildKaiju(kind);
      cpu.model.group.scale.setScalar(KAIJU[kind].scale);
      cpu.model.group.position.set(pos.x-WORLD.w/2,0,pos.y-WORLD.h/2);
      cpu.model.group.rotation.y=heading;
      scene.add(cpu.model.group);
      buildAura(cpu);
      cpu.ai=mkCpuAi();
      cpus.push(cpu);placed.push(cpu);
    });
  }
  if(battle)for(const p of placed)for(const b of sceneData.buildings){
    if(b.landmark||dist2(b.x,b.y,p.x,p.y)>165*165)continue;
    b.alive=false;b.deadT=1;b.burnT=0;
    if(b.group)b.group.visible=false;
    if(b.rubble)b.rubble.visible=true;
  }
  G={mode,state:'playing',time:0,timeLeft:180,shake:0,score:0,kills:0,
    wave:1,waveT:26,spawnT:2.2,jetT:7,kaiju:player,cpus,relics:[],
    buildings:sceneData.buildings,enemies:[],projs:[],beams:[],
    totalHp:sceneData.buildings.reduce((s,b)=>s+b.maxhp,0),
    over:false,won:false,endPending:false,missileT:0,confettiT:0,pendingBooms:[],pieT:0,lastTickSec:-1,burnPatches:[],cine:null,
    mp:!!mpCfg,mpHost:!!(mpCfg&&mpCfg.host),mySlot:mpCfg?mpCfg.mySlot:-1,
    nextId:1,dirtyBuildings:new Set(),roster:mpCfg?mpCfg.roster:null};
  intensity=1;camYaw=player.heading;
  camPos.set(player.x-WORLD.w/2-Math.sin(player.heading)*620,470,
    player.y-WORLD.h/2-Math.cos(player.heading)*620);
  document.getElementById('btnRoar').innerHTML=k.specialIcon+'<br>'+k.specialName+'<i class="cd"></i>';
  document.getElementById('btnBeam').innerHTML=(selKaiju==='gamera'
    ?'🔥<br>FIREBALL':'🔥<br>BEAM')+'<span class="hold">HOLD = CHARGE</span><i class="cd"></i>';
  document.getElementById('btnBeam').style.fontSize=selKaiju==='gamera'?'10px':'12px';
  /* HUD per mode */
  const battleBars=document.getElementById('battleBars');
  battleBars.innerHTML='';
  battleBars.classList.toggle('hidden',!battle);
  G.cpuBars=cpus.map(cpu=>{
    const box=document.createElement('div');
    box.className='hudbox kbar';
    box.innerHTML='<div class="barlabel"><span class="kn"></span><span class="kt"></span></div>'+
      '<div class="bar"><i class="kf" style="width:100%"></i></div>';
    battleBars.appendChild(box);
    return{box,name:box.querySelector('.kn'),text:box.querySelector('.kt'),fill:box.querySelector('.kf')};
  });
  document.getElementById('pieBox').classList.toggle('hidden',mode!=='royale');
  document.getElementById('scorebox').classList.toggle('hidden',mode==='royale');
  document.getElementById('timerPill').classList.toggle('hidden',mode!=='royale');
  document.getElementById('timerPill').classList.remove('urgent');
  const obj=document.getElementById('objective');
  obj.style.top=mode==='royale'?'238px':'76px';
  if(mode==='city'){
    obj.textContent='Smash 80% of the city to win — drag to look around!';
    showBanner('SMASH '+city.name+'! 💥');
  }else if(mode==='vs'&&mpCfg){
    obj.textContent='KO your rival! ⭐ Landmarks drop relics 💚⚔️💨🛡️';
    const foe=cpus[0];
    showBanner('⚔️ YOU vs '+(foe?foe.pname:'CPU')+'!',2700);
  }else if(mode==='vs'){
    obj.textContent='KO the CPU kaiju! ⭐ Landmarks drop relics 💚⚔️💨🛡️';
    showBanner('⚔️ YOU vs CPU '+KAIJU[cpuKinds[0]].name+'!',2700);
  }else{
    obj.textContent='Highest score in 3:00 wins! ⭐ Landmarks drop relics';
    showBanner(mpCfg?'👑 MULTIPLAYER ROYALE — 3:00!':'👑 BATTLE ROYALE — 3:00!',2700);
  }
  SFX.alarm();
  showChargeHint();
  setTimeout(()=>{if(G&&G.state==='playing')SFX.roar(selKaiju);},380);
  if(battle)cpus.forEach((cpu,i)=>setTimeout(()=>{
    if(G&&G.state==='playing'&&!cpu.dead&&cpu.cpuControlled){cpu.roarT=.8;SFX.roarAt(cpu.kind,cpu.x,cpu.y,.8);}
  },1500+i*950));
  updateHUD();
}
function destruction(){if(!G)return 0;const left=G.buildings.reduce((s,b)=>s+Math.max(0,b.hp),0);return clamp(1-left/G.totalHp,0,1);}
let bannerTimer=null;
function showBanner(txt,dur){
  if(typeof netBannerHook==='function')netBannerHook(txt,dur);
  const b=document.getElementById('banner');b.textContent=txt;b.classList.add('show');
  clearTimeout(bannerTimer);bannerTimer=setTimeout(()=>b.classList.remove('show'),dur||1900);
}
function addShake(n){G.shake=Math.min(30,G.shake+n*(REDUCED?.3:1));}
function cineActive(){return !!(G&&G.cine&&G.cine.active);}
function cineWinner(a){return cineActive()&&a===G.cine.winner;}
function creditScore(a,pts){
  if(!a||cineActive())return; /* cinematic destruction is visual only */
  a.score+=pts;
  if(a.isPlayer)G.score=a.score;
}
function growCheck(a){
  if(G.mode==='city'||cineActive())return;
  const lv=Math.floor(a.buildings/5);
  if(lv>a.level){
    a.level=lv;a.maxhp+=400;a.hp=Math.min(a.maxhp,a.hp+400);
    floater(a.x,330,a.y,'⭐ POWER Lv'+lv+'!',cfgOf(a).color,28);
    spawnRing(a.x,4,a.y,230,cfgOf(a).color,false);
    burst(a.x,150,a.y,40,[cfgOf(a).color,'#ffffff','#ffd54f'],320,1.1,300);
    if(a.isPlayer||Math.hypot(a.x-G.kaiju.x,a.y-G.kaiju.y)<850)SFX.level();
    if(typeof netEvent==='function')netEvent({k:'level',slot:a.slot,level:a.level});
  }
}

/* ============ DAMAGE ============ */
function damageBuilding(b,dmg,hx,hh,hz,attacker){
  if(!b.alive)return;
  if(attacker)dmg*=atkMult(attacker);
  b.hp-=dmg;b.shakeT=.3;
  if(G.mp&&G.mpHost)G.dirtyBuildings.add(b.id);
  b.tilt=clamp(b.tilt+rnd(-.035,.035),-.1,.1);
  if(b.hp<b.maxhp*.7&&Math.random()<.4)b.fire=Math.min(1,b.fire+.2);
  burst(hx==null?b.x:hx,hh==null?b.h*.55:hh,hz==null?b.y:hz,3,['#cfd8dc','#90a4ae',b.color,'#ffb74d'],170,.7,140);
  if(b.hp<b.maxhp*.7&&Math.random()<.5)fireP(hx==null?b.x:hx,hh==null?b.h*.55:hh,hz==null?b.y:hz,2);
  if(b.mat){const d=1-clamp(b.hp/b.maxhp,0,1);b.mat.color.setScalar(1-d*.45);}
  if(b.hp<=0)collapseBuilding(b,attacker);
}
function collapseBuilding(b,attacker){
  const battle=G.mode!=='city';
  b.alive=false;b.hp=0;b.deadT=0.0001;b.burnT=b.landmark?6:3.5;
  if(b.rubble)b.rubble.visible=true;
  if(b.label)b.label.visible=false;
  if(b.hpBar)b.hpBar.visible=false;
  const cine=cineActive();
  const pts=battle?(b.landmark?500:100):(b.landmark?1500:Math.round(b.maxhp*1.6));
  if(!cine&&attacker){
    creditScore(attacker,pts);
    attacker.buildings++;
    growCheck(attacker);
  }else if(!cine&&!battle)G.score+=pts;
  shakeNear(b.x,b.y,b.landmark?14:7);
  if(!cine&&typeof netEvent==='function')netEvent({k:'collapse',bid:b.id,pts:pts,
    slot:attacker?attacker.slot:-1});
  if(cine){
    if(b.landmark)floater(b.x,b.h+60,b.y,'⭐ '+b.name+' DOWN!','#ffd23f',26);
  }else{
    floater(b.x,b.h+44,b.y,(b.landmark?'⭐ ':'')+'+'+pts,
      battle&&attacker?cfgOf(attacker).color:(b.landmark?'#ffd23f':'#ffffff'),b.landmark?30:20);
  }
  if(b.landmark&&battle&&!cine){
    b.respawnT=35;
    spawnRelic(b.x,b.y);
    if(attacker&&attacker.isPlayer)showBanner(b.name+' DOWN! ⭐ Relic dropped!');
    else floater(b.x,b.h+110,b.y,'⭐ '+b.name+' DOWN!','#ffd23f',24);
  }else if(b.landmark&&!cine)showBanner(b.name+' DOWN! ⭐');
  /* one modest pop + dust and rubble — no chain of secondary explosions */
  burst(b.x,b.h*.45,b.y,b.landmark?56:34,[b.color,shadeHex(b.color,.7),'#8d6e63','#b0bec5','#ffd54f'],320,1.4,270);
  explodeAt(b.x,b.h*.32,b.y,b.landmark?1:.6);
  if(b.landmark)scheduleBoom(.35,b.x+rnd(-40,40),b.h*.25,b.y+rnd(-40,40),.55);
  dust(b.x,b.y,b.landmark?24:15,true,16);
  fireP(b.x,b.h*.3,b.y,b.landmark?26:14);
  SFX.boom(b.landmark);setTimeout(()=>SFX.crumble(),120);
  for(const o of G.buildings)if(o.alive&&o!==b&&dist2(o.x,o.y,b.x,b.y)<130*130)damageBuilding(o,12,o.x,o.h*.4,o.y,attacker);
  if(G.mode==='city'&&destruction()>=.8&&!G.over)endGame(true);
}
function respawnLandmark(b){
  b.alive=true;b.hp=b.maxhp;b.fire=0;b.tilt=0;b.deadT=0;b.burnT=0;b.respawnT=0;b.timerShown=-1;
  if(b.group){b.group.scale.set(1,1,1);b.group.rotation.set(0,0,0);b.group.visible=true;}
  if(b.rubble)b.rubble.visible=false;
  if(b.mat)b.mat.color.set('#ffffff');
  if(b.timerSp)b.timerSp.visible=false;
  burst(b.x,b.h*.6,b.y,46,['#ffd54f','#ffffff','#69f0ae'],330,1.3,320);
  spawnRing(b.x,4,b.y,240,'#ffd54f',false);
  floater(b.x,b.h+70,b.y,'⭐ '+b.name+' is back!','#ffd23f',24);
  if(Math.hypot(b.x-G.kaiju.x,b.y-G.kaiju.y)<950)SFX.relic();
  if(typeof netEvent==='function')netEvent({k:'respawn',bid:b.id});
}
function damageEnemy(e,dmg,attacker){
  if(e.dead)return;e.hp-=dmg;
  burst(e.x,e.alt||36,e.y,8,['#ffd54f','#ff7043','#90a4ae'],230,.75,180);
  fireP(e.x,e.alt||36,e.y,3);
  if(e.hp<=0){
    e.dead=true;
    const pts=G.mode==='city'?(e.kind==='jet'?400:e.kind==='heli'?300:200):75;
    if(!cineActive()&&attacker){creditScore(attacker,pts);attacker.kills++;if(attacker.isPlayer)G.kills=attacker.kills;}
    else if(!cineActive()&&G.mode==='city'){G.kills++;G.score+=pts;}
    if(!cineActive())floater(e.x,(e.alt||30)+56,e.y,'+'+pts,'#81d4fa',20);
    if(!cineActive()&&typeof netEvent==='function')netEvent({k:'enemyDown',x:Math.round(e.x),y:Math.round(e.y),alt:Math.round(e.alt||30)});
    burst(e.x,e.alt||36,e.y,64,['#ff7043','#ffb74d','#546e7a','#ffd54f'],380,1.5,320);
    explodeAt(e.x,(e.alt||36)+8,e.y,1.05);
    scheduleBoom(.3,e.x+rnd(-30,30),30,e.y+rnd(-30,30),.75);
    fireP(e.x,26,e.y,26);
    dust(e.x,e.y,16,true,14);shakeNear(e.x,e.y,8);SFX.boom(false);
    if(e.model){scene.remove(e.model.group);e.model=null;}
  }
}
function hurtActor(a,dmg,attacker){
  if(!a||a.dead||G.over)return;
  const atkIsActor=!!(attacker&&KAIJU[attacker.kind]&&attacker.maxhp);
  /* Gamera passive: Shell Guard — 15% less damage from behind */
  if(a.kind==='gamera'&&attacker&&attacker.x!=null){
    const dx=attacker.x-a.x,dy=attacker.y-a.y,d=Math.hypot(dx,dy)||1;
    if((dx/d)*a.dirX+(dy/d)*a.dirY<-.2){
      dmg*=.85;
      if(a.guardFxT<=0){a.guardFxT=1.6;
        floater(a.x,300,a.y,'🐢 SHELL GUARD','#a5d6a7',20);
        spawnRing(a.x,4,a.y,150,'#66bb3a',false);}
    }
  }
  dmg*=defMult(a);
  /* a big hit breaks a charge (stomp, jet spin, charged blast…) */
  if(a.charging&&(dmg>=38||(atkIsActor&&attacker.blastT>0&&attacker.blastPow>=.6)))
    cancelCharge(a,true);
  a.hp-=dmg;a.hurtT=.2;
  if(atkIsActor&&attacker!==a&&G.mode!=='city')creditScore(attacker,dmg*.05);
  if(a.isPlayer&&Math.random()<.4)SFX.hurt(a.kind);
  if(a.hp>0)return;
  a.hp=0;a.dead=true;a.beamOn=false;a.beams=[];a.lift=null;a.alt=0;a.charging=false;a.chargeT=0;a.blastT=0;
  shakeNear(a.x,a.y,30);SFX.boom(true);SFX.roarAt(a.kind,a.x,a.y,1);
  burst(a.x,110,a.y,140,['#ffd54f','#ff7043','#ffffff'],460,2.1,400);
  explodeAt(a.x,110,a.y,1.8);scheduleBoom(.35,a.x,60,a.y,1.2);
  dust(a.x,a.y,44,true,20);
  if(atkIsActor&&attacker!==a&&G.mode!=='city'){
    creditScore(attacker,600);
    floater(a.x,340,a.y,'💥 KO! +600',cfgOf(attacker).color,32);
  }
  const g=G;
  if(typeof netEvent==='function')netEvent({k:'ko',slot:a.slot,
    by:atkIsActor?attacker.slot:-1});
  if(G.mp){ /* multiplayer: host decides the end; a KO'd player spectates */
    showBanner('💥 '+(a.pname||cfgOf(a).name)+' IS OUT!');
    if(G.mpHost&&!G.endPending){
      const alive=aliveActors();
      if(alive.length<=1){
        G.endPending=true;
        const winner=alive[0]||a;
        setTimeout(()=>{if(G===g&&!G.over&&typeof netEndGame==='function')
          netEndGame(winner.slot,G.mode==='vs'?'ko':'last');},800);
      }
    }
    return;
  }
  if(a.isPlayer){
    if(!G.endPending){G.endPending=true;
      setTimeout(()=>{if(G!==g||G.over)return;
        if(G.mode==='city')endGame(false);
        else if(G.mode==='vs')endBattle(false,'💤 YOU ARE DOWN…',
          'CPU '+cfgOf(G.cpus[0]).name+' wins the duel! Grab more relics and stomp again!',G.cpus[0]);
        else{
          const alive=G.cpus.filter(c=>!c.dead).sort((x,y)=>y.score-x.score);
          const winner=alive[0]||G.cpus.slice().sort((x,y)=>y.score-x.score)[0];
          endBattle(false,'💤 YOU ARE OUT!',
            cfgOf(winner).name+' takes the crown this time. Final scores:',winner);
        }
      },800);}
  }else if(G.mode==='vs'){
    if(!G.endPending){G.endPending=true;
      setTimeout(()=>{if(G===g&&!G.over)endBattle(true,'🏆 YOU WIN THE DUEL!',
        'CPU '+cfgOf(a).name+' is down! '+cfgOf(G.kaiju).name+' is the king of '+CITIES[selCity].name+'!',G.kaiju);},800);}
  }else if(G.mode==='royale'){
    showBanner('💥 '+cfgOf(a).name+' IS OUT!');
    if(G.cpus.every(c=>c.dead)&&!G.endPending){G.endPending=true;
      setTimeout(()=>{if(G===g&&!G.over)endBattle(true,'👑 LAST KAIJU STANDING!',
        'All rivals are down — '+cfgOf(G.kaiju).name+' wins the Battle Royale!',G.kaiju);},800);}
  }
}
function hurtKaiju(dmg,attacker){hurtActor(G.kaiju,dmg,attacker);}

/* ============ RELICS ============ */
function spawnRelic(x,y,fixedType,fixedId){
  const types=Object.keys(RELICS);
  const type=fixedType||types[irnd(0,types.length-1)],r=RELICS[type];
  const group=new THREE.Group();
  group.position.set(x-WORLD.w/2,0,y-WORLD.h/2);
  const crystal=new THREE.Mesh(new THREE.OctahedronGeometry(34,0),
    new THREE.MeshStandardMaterial({color:new THREE.Color(r.color),roughness:.25,metalness:.2,
      emissive:new THREE.Color(r.color),emissiveIntensity:1.15,flatShading:true}));
  crystal.position.y=86;crystal.castShadow=true;group.add(crystal);
  const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:SOFT,color:new THREE.Color(r.color),
    transparent:true,opacity:.75,depthWrite:false,blending:THREE.AdditiveBlending}));
  glow.scale.set(230,230,1);glow.position.y=86;group.add(glow);
  const icon=new THREE.Sprite(new THREE.SpriteMaterial({map:relicIconTex(type),transparent:true,depthWrite:false}));
  icon.scale.set(72,72,1);icon.position.y=172;group.add(icon);
  const ring=new THREE.Mesh(new THREE.RingGeometry(52,64,40),
    new THREE.MeshBasicMaterial({color:new THREE.Color(r.color),transparent:true,opacity:.85,
      depthWrite:false,side:THREE.DoubleSide}));
  ring.rotation.x=-Math.PI/2;ring.position.y=5;group.add(ring);
  scene.add(group);
  const relic={x,y,type,group,crystal,glow,icon,ring,t:0,life:45,
    nid:fixedId!=null?fixedId:G.nextId++};
  G.relics.push(relic);
  if(fixedId==null&&typeof netEvent==='function')
    netEvent({k:'relic',nid:relic.nid,type:type,x:Math.round(x),y:Math.round(y)});
  burst(x,110,y,34,[r.color,'#ffffff','#ffd54f'],300,1.2,300);
  floater(x,250,y,r.icon+' '+r.name+' relic!',r.color,26);
}
function pickupRelic(a,relic){
  const r=RELICS[relic.type];
  scene.remove(relic.group);
  creditScore(a,150);
  a.buffShow=relic.type;
  if(relic.type==='heal'){
    const healed=Math.round(a.maxhp*.28);
    a.hp=Math.min(a.maxhp,a.hp+healed);a.healFx=2.6;
    floater(a.x,330,a.y,'💚 +'+healed+' HP',r.color,30);
  }else{
    a.buffs[relic.type]=14;
    floater(a.x,330,a.y,r.icon+' '+r.name+'!',r.color,30);
  }
  burst(a.x,130,a.y,44,[r.color,'#ffffff'],340,1.2,320);
  spawnRing(a.x,4,a.y,210,r.color,false);
  SFX.relic();
  if(typeof netEvent==='function')netEvent({k:'pickup',nid:relic.nid,slot:a.slot,type:relic.type});
  if(a.isPlayer)showBanner(r.icon+' '+r.name+(relic.type==='heal'?'!':' for 14s!'),1300);
}
function updateRelics(dt){
  for(let i=G.relics.length-1;i>=0;i--){
    const relic=G.relics[i];relic.t+=dt;
    if(relic.t>=relic.life){scene.remove(relic.group);G.relics.splice(i,1);continue;}
    let taken=false;
    for(const a of aliveActors()){
      if(a.alt<70&&dist2(a.x,a.y,relic.x,relic.y)<100*100){
        pickupRelic(a,relic);taken=true;break;
      }
    }
    if(taken)G.relics.splice(i,1);
  }
}

/* ============ ATTACKS ============ */
function doStomp(a){
  a=a||(G&&G.kaiju);
  if(!G||!a||a.stompCd>0||a.dead||a.stunT>0||a.lift||a.jetT>0||a.charging||(G.over&&!cineWinner(a)))return;
  const cfg=cfgOf(a);
  a.stompCd=.85;a.stompT=a.kind==='gamera'?.45:.32;
  if(typeof netEvent==='function')netEvent({k:'stomp',slot:a.slot,x:Math.round(a.x),y:Math.round(a.y)});
  shakeNear(a.x,a.y,15);SFX.stomp();setTimeout(()=>SFX.crumble(),90);
  spawnRing(a.x,4,a.y,cfg.stompR+(a.kind==='gamera'?85:40),a.kind==='gamera'?'#ff8a3c':'#ffb450',false);
  dust(a.x,a.y,a.kind==='gamera'?52:36,true,10);
  burst(a.x,26,a.y,48,['#a1887f','#8d6e63','#d7ccc8','#ffb74d'],380,1.3,360);
  fireP(a.x,22,a.y,10);
  for(const b of G.buildings)if(b.alive&&dist2(b.x,b.y,a.x,a.y)<Math.pow(cfg.stompR+b.w*.4,2))
    damageBuilding(b,cfg.stompDmg,b.x,b.h*.3,b.y,a);
  for(const e of G.enemies)if(!e.dead&&e.kind==='tank'&&dist2(e.x,e.y,a.x,a.y)<cfg.stompR*cfg.stompR)
    damageEnemy(e,90*atkMult(a),a);
  for(const o of allActors()){
    if(o===a||o.dead||cineActive())continue;
    const d=Math.hypot(o.x-a.x,o.y-a.y);
    if(d<cfg.stompR+55){
      hurtActor(o,85*atkMult(a),a);
      const inv=1/Math.max(1,d);
      o.kx+=(o.x-a.x)*inv*300;o.ky+=(o.y-a.y)*inv*300;
    }
  }
}
function doSpecial(a){
  a=a||(G&&G.kaiju);
  if(!G||!a||a.roarCd>0||a.dead||a.stunT>0||a.lift||a.jetT>0||a.charging||(G.over&&!cineWinner(a)))return;
  if(typeof netEvent==='function')netEvent({k:'special',slot:a.slot,kind:a.kind,
    x:Math.round(a.x),y:Math.round(a.y)});
  if(a.kind==='mecha'){SFX.roarAt('mecha',a.x,a.y,.85);fireMissileBarrage(a);return;}
  if(a.kind==='ghidorah'){doAntiGrav(a);return;}
  if(a.kind==='gamera'){doJetSpin(a);return;}
  const cfg=cfgOf(a);
  a.roarCd=cfg.specialCd;a.roarT=.8;
  SFX.roarAt('godzilla',a.x,a.y,1);shakeNear(a.x,a.y,11);
  /* layered shockwave: air shells + ground rings rolling out one after another */
  spawnRing(a.x,120,a.y,365,'#7fc4ff',true,0);
  spawnRing(a.x,120,a.y,470,'#bfe8ff',true,.16);
  spawnRing(a.x,4,a.y,345,'#ffffff',false,0);
  spawnRing(a.x,4,a.y,435,'#7fc4ff',false,.13);
  spawnRing(a.x,4,a.y,520,'#dff4ff',false,.27);
  spawnFlash(a.x,150,a.y,330,'#8fd0ff');
  for(let i=0;i<56;i++){ /* dust and grit blasted outward along the ground */
    const ang=i/56*Math.PI*2+rnd(-.05,.05),sp=rnd(300,520);
    spawnP(a.x+Math.cos(ang)*46,rnd(8,44),a.y+Math.sin(ang)*46,
      Math.cos(ang)*sp,rnd(26,110),Math.sin(ang)*sp,rnd(.55,1.05),
      ['#ffffff','#bfe8ff','#c9beb2'][irnd(0,2)],150,false);
  }
  dust(a.x,a.y,20,true,10);
  for(const e of G.enemies)if(!e.dead&&dist2(e.x,e.y,a.x,a.y)<360*360){e.stun=2.6;damageEnemy(e,26*atkMult(a),a);}
  for(const b of G.buildings)if(b.alive&&dist2(b.x,b.y,a.x,a.y)<260*260)damageBuilding(b,20,b.x,b.h*.5,b.y,a);
  for(const o of allActors()){
    if(o===a||o.dead||cineActive())continue;
    const d=Math.hypot(o.x-a.x,o.y-a.y);
    if(d<395){
      hurtActor(o,55*atkMult(a),a);
      o.stunT=Math.max(o.stunT,.9);
      const inv=1/Math.max(1,d);
      o.kx+=(o.x-a.x)*inv*380;o.ky+=(o.y-a.y)*inv*380;
    }
  }
  floater(a.x,290,a.y,'ROAAAR! 📣','#8fd0ff',30);
}
function doAntiGrav(a){
  const cfg=cfgOf(a),R=500;
  const victims=G.enemies.filter(e=>!e.dead&&!e.ag&&dist2(e.x,e.y,a.x,a.y)<R*R);
  let kaijuVictim=null,kd=1e12;
  for(const o of allActors()){
    if(o===a||o.dead||o.lift||cineActive())continue;
    const d=dist2(o.x,o.y,a.x,a.y);
    if(d<R*R&&d<kd){kd=d;kaijuVictim=o;}
  }
  if(!victims.length&&!kaijuVictim&&!cineActive()){
    if(a.isPlayer){floater(a.x,300,a.y,'No enemies in range! 🌀','#ffd54f',22);SFX.pop();}
    return;
  }
  a.roarCd=cfg.specialCd;a.roarT=.95;
  SFX.antigrav();shakeNear(a.x,a.y,8);
  spawnRing(a.x,150,a.y,R,'#ffd54f',true);
  spawnRing(a.x,4,a.y,R,'#c88cff',false);
  spawnRing(a.x,4,a.y,R*.62,'#ffffff',false);
  floater(a.x,330,a.y,'ANTI-GRAVITY! 🌀','#ffd54f',32);
  if(cineActive())for(const b of G.buildings)
    if(b.alive&&dist2(b.x,b.y,a.x,a.y)<430*430)
      damageBuilding(b,95,b.x,b.h*.45,b.y,a);
  for(let i=0;i<70;i++){ /* debris spirals up inside the field */
    const ang=rnd(0,Math.PI*2),rr=rnd(60,R*.92);
    spawnP(a.x+Math.cos(ang)*rr,rnd(6,60),a.y+Math.sin(ang)*rr,
      -Math.sin(ang)*90,rnd(150,320),Math.cos(ang)*90,rnd(.7,1.4),
      ['#ffd54f','#c88cff','#ffffff'][irnd(0,2)],-160,false);
  }
  for(const e of victims){
    e.ag={t:0,baseAlt:e.alt||0,peak:Math.min(440,(e.alt||0)+320),by:a};
    e.spinA=0;e.stun=Math.max(e.stun,2.4);
    spawnRing(e.x,4,e.y,120,'#38bfff',false);
    spawnRing(e.x,(e.alt||0)+34,e.y,105,'#7fdcff',true,.1);
    burst(e.x,(e.alt||0)+34,e.y,16,['#38bfff','#7fdcff','#e3f6ff'],190,.8,190);
  }
  if(kaijuVictim){
    kaijuVictim.lift={t:0,by:a};
    kaijuVictim.beamOn=false;kaijuVictim.beams=[];kaijuVictim.blastT=0;
    cancelCharge(kaijuVictim,true);
    spawnRing(kaijuVictim.x,4,kaijuVictim.y,170,'#38bfff',false);
    burst(kaijuVictim.x,120,kaijuVictim.y,30,['#38bfff','#7fdcff','#e3f6ff'],260,1,260);
    floater(kaijuVictim.x,360,kaijuVictim.y,'🌀 LIFTED!','#7fdcff',28);
  }
}
function updateAntiGrav(e,dt){
  const owner=(e.ag&&e.ag.by)||G.kaiju,ag=e.ag;ag.t+=dt;
  e.spinA=(e.spinA||0)+dt*(ag.t<1.35?7:13);
  /* blue aura motes stream up around the lifted enemy */
  for(let i=0;i<2;i++)if(Math.random()<.85){
    const ang=rnd(0,Math.PI*2),rr=rnd(30,58);
    spawnP(e.x+Math.cos(ang)*rr,Math.max(8,e.alt+rnd(-30,26)),e.y+Math.sin(ang)*rr,
      -Math.sin(ang)*70,rnd(90,200),Math.cos(ang)*70,rnd(.4,.9),
      ['#2196ff','#38bfff','#7fdcff','#e3f6ff'][irnd(0,3)],-140,false);
  }
  if(ag.t<1){ /* lift, pulling them in toward Ghidorah */
    const u=ag.t,ease=1-Math.pow(1-u,3);
    e.alt=lerp(ag.baseAlt,ag.peak,ease);
    e.x+=(owner.x-e.x)*dt*.22;e.y+=(owner.y-e.y)*dt*.22;
  }else if(ag.t<1.38){ /* hover and spin at the top */
    e.alt=ag.peak+Math.sin(ag.t*32+e.seed)*7;
  }else{ /* SMASH down */
    e.alt-=1150*dt;
    const ground=e.kind==='tank'?0:26;
    if(e.alt<=ground){
      e.alt=ground;e.ag=null;e.spinA=0;e.stun=Math.max(e.stun,1.6);
      explodeAt(e.x,42,e.y,1.3);
      scheduleBoom(.18,e.x+rnd(-40,40),30,e.y+rnd(-40,40),.8);
      fireP(e.x,30,e.y,34);dust(e.x,e.y,22,true,14);
      spawnRing(e.x,4,e.y,230,'#ffd54f',false);
      shakeNear(e.x,e.y,13);SFX.slam();SFX.boom(false);
      floater(e.x,150,e.y,'SMASH! 💥','#ffd54f',24);
      for(const b of G.buildings)
        if(b.alive&&dist2(b.x,b.y,e.x,e.y)<195*195)damageBuilding(b,82,b.x,b.h*.4,b.y,owner);
      for(const o of G.enemies)
        if(o!==e&&!o.dead&&!o.ag&&dist2(o.x,o.y,e.x,e.y)<140*140)damageEnemy(o,38*atkMult(owner),owner);
      damageEnemy(e,92*atkMult(owner),owner);
    }
  }
}
function updateLift(a,dt){
  const lift=a.lift;lift.t+=dt;
  for(let i=0;i<3;i++)if(Math.random()<.9){
    const ang=rnd(0,Math.PI*2),rr=rnd(46,86);
    spawnP(a.x+Math.cos(ang)*rr,Math.max(8,a.alt+rnd(0,120)),a.y+Math.sin(ang)*rr,
      -Math.sin(ang)*90,rnd(110,230),Math.cos(ang)*90,rnd(.4,.9),
      ['#2196ff','#38bfff','#7fdcff','#e3f6ff'][irnd(0,3)],-140,false);
  }
  if(lift.t<1){
    const u=lift.t,ease=1-Math.pow(1-u,3);
    a.alt=270*ease;
    a.x+=(lift.by.x-a.x)*dt*.18;a.y+=(lift.by.y-a.y)*dt*.18;
  }else if(lift.t<1.38){
    a.alt=270+Math.sin(lift.t*30)*8;
  }else{
    a.alt-=1250*dt;
    if(a.alt<=0){
      a.alt=0;const owner=lift.by;a.lift=null;
      a.stunT=Math.max(a.stunT,1);
      explodeAt(a.x,50,a.y,1.45);
      scheduleBoom(.18,a.x+rnd(-44,44),32,a.y+rnd(-44,44),.85);
      fireP(a.x,34,a.y,36);dust(a.x,a.y,30,true,14);
      spawnRing(a.x,4,a.y,280,'#38bfff',false);
      shakeNear(a.x,a.y,16);SFX.slam();SFX.boom(false);
      floater(a.x,320,a.y,'SMASH! 💥','#7fdcff',30);
      for(const b of G.buildings)
        if(b.alive&&dist2(b.x,b.y,a.x,a.y)<205*205)damageBuilding(b,75,b.x,b.h*.4,b.y,owner);
      hurtActor(a,120*atkMult(owner),owner);
    }
  }
}
function beamHitTest(a,dt){
  const cfg=cfgOf(a),pow=a.blastPow||0;
  const range=520+pow*350;
  const ex=a.x+a.dirX*range,ey=a.y+a.dirY*range;
  const dmg=cfg.beamDmg*(.92+pow*2.55)*dt;
  const width=(cfg.beamScale||1)*(1+pow*1.35);
  const dx=ex-a.x,dy=ey-a.y,L2=dx*dx+dy*dy;
  const hitB=new Set(),hitE=new Set(),hitA=new Set();
  for(const b of G.buildings){
    if(!b.alive)continue;
    let t=((b.x-a.x)*dx+(b.y-a.y)*dy)/L2;t=clamp(t,0,1);
    const px=a.x+dx*t,py=a.y+dy*t;
    if(dist2(b.x,b.y,px,py)<Math.pow(b.w*.68*width,2)){
      hitB.add(b);
      damageBuilding(b,dmg,px,b.h*.55,py,a);
      fireP(px,b.h*.55,py,4);
      if(Math.random()<.3)burst(px,b.h*.55,py,5,['#ffb74d','#ffffff'],260,.6,220);
    }
  }
  for(const e of G.enemies){
    if(e.dead)continue;
    let t=((e.x-a.x)*dx+(e.y-a.y)*dy)/L2;t=clamp(t,0,1);
    const px=a.x+dx*t,py=a.y+dy*t;
    if(dist2(e.x,e.y,px,py)<Math.pow(82*width,2)){hitE.add(e);damageEnemy(e,dmg*1.15*atkMult(a),a);}
  }
  for(const o of allActors()){
    if(o===a||o.dead)continue;
    let t=((o.x-a.x)*dx+(o.y-a.y)*dy)/L2;t=clamp(t,0,1);
    const px=a.x+dx*t,py=a.y+dy*t;
    if(dist2(o.x,o.y,px,py)<Math.pow(98*width,2)){
      hitA.add(o);
      hurtActor(o,dmg*atkMult(a)*(a.isPlayer?.92:.62),a);
    }
  }
  /* charged blasts splash around the impact point too */
  if(pow>=.34){
    const R=64+pow*118;
    for(const b of G.buildings)
      if(b.alive&&!hitB.has(b)&&dist2(b.x,b.y,ex,ey)<R*R)
        damageBuilding(b,dmg*.5,b.x,b.h*.5,b.y,a);
    for(const e of G.enemies)
      if(!e.dead&&!hitE.has(e)&&dist2(e.x,e.y,ex,ey)<R*R)
        damageEnemy(e,dmg*.55*atkMult(a),a);
    for(const o of allActors())
      if(o!==a&&!o.dead&&!hitA.has(o)&&dist2(o.x,o.y,ex,ey)<(R+16)*(R+16))
        hurtActor(o,dmg*.45*atkMult(a)*(a.isPlayer?.92:.62),a);
  }
  return{ex,ey};
}
function makeBeams(a,hit){
  const cfg=cfgOf(a),pow=a.blastPow||0;
  const px=-a.dirY,pz=a.dirX; // perpendicular in plan
  const mouthH=(a.model?a.model.mouthY:150)*cfg.scale;
  const alt=a.alt||0;
  if(a.kind==='ghidorah'){
    const beams=[-52,0,52].map((off,i)=>({
      kind:a.kind,pow,
      x1:a.x+px*off*cfg.scale+a.dirX*30,h1:(i===1?228:196)*cfg.scale+alt,z1:a.y+pz*off*cfg.scale+a.dirY*30,
      x2:hit.ex+px*off*(1.7+pow*1.7),h2:86,z2:hit.ey+pz*off*(1.7+pow*1.7),main:i===1}));
    if(pow>=.34)for(const sx of[-1,1]) /* charged: extra fork bolts */
      beams.push({kind:a.kind,pow,
        x1:a.x+a.dirX*30,h1:228*cfg.scale+alt,z1:a.y+a.dirY*30,
        x2:hit.ex+px*sx*(130+pow*150),h2:70,z2:hit.ey+pz*sx*(130+pow*150)});
    return beams;
  }
  if(a.kind==='mecha'){
    const beams=[];
    if(pow>=.67){ /* FULL-ish: twin mega beams from the chest */
      for(const sx of[-1,1])
        beams.push({kind:a.kind,pow,x1:a.x+px*34*sx+a.dirX*52,h1:104*cfg.scale+alt,
          z1:a.y+pz*34*sx+a.dirY*52,x2:hit.ex+px*58*sx,h2:76,z2:hit.ey+pz*58*sx,main:true});
    }else{
      beams.push({kind:a.kind,pow,x1:a.x+a.dirX*52,h1:104*cfg.scale+alt,z1:a.y+a.dirY*52,x2:hit.ex,h2:76,z2:hit.ey,main:true});
    }
    beams.push({kind:a.kind,pow,x1:a.x+px*20+a.dirX*44,h1:184*cfg.scale+alt,z1:a.y+pz*20+a.dirY*44,x2:hit.ex+px*36,h2:96,z2:hit.ey+pz*36});
    beams.push({kind:a.kind,pow,x1:a.x-px*20+a.dirX*44,h1:184*cfg.scale+alt,z1:a.y-pz*20+a.dirY*44,x2:hit.ex-px*36,h2:96,z2:hit.ey-pz*36});
    return beams;
  }
  return[{kind:a.kind,pow,x1:a.x+a.dirX*56,h1:mouthH+alt,z1:a.y+a.dirY*56,x2:hit.ex,h2:80,z2:hit.ey,main:true}];
}
/* ============ CHARGED BEAM (all kaiju) ============
   Tap BEAM = quick blast, small energy cost. HOLD = charge:
   Lv1 → Lv2 → Lv3 → FULL over ~1.25s, capped by the energy you
   have. Release fires ONE blast and spends energy in proportion
   (FULL spends all 100, then it refills over ~7s). Charging slows
   you down and a big hit breaks the charge. Gamera's fireball
   runs on exactly the same system. */
const CHARGE_TIME=1.25,BEAM_MIN_COST=12;
function chargePow(a){
  return a.charging?clamp(Math.min(a.chargeT/CHARGE_TIME,(a.chargeStartEn||0)/100),0,1):0;
}
function chargeTier(pow){return pow>=.99?4:pow>=.67?3:pow>=.34?2:1;}
const TIER_LABEL=['','Lv1','Lv2','Lv3','FULL!'];
function nearPlayer(a){return a.isPlayer||Math.hypot(a.x-G.kaiju.x,a.y-G.kaiju.y)<860;}
function startCharge(a){
  if(!G||a.dead||a.charging||a.blastT>0||a.fireCd>0||a.stunT>0||a.lift||a.jetT>0||(G.over&&!cineWinner(a)))return false;
  if(a.en<BEAM_MIN_COST){
    if(a.isPlayer&&a.hintCd<=0){a.hintCd=1.4;
      floater(a.x,320,a.y,'⚡ beam energy charging…','#9fd8ff',21);SFX.pop();}
    return false;
  }
  a.charging=true;a.chargeT=0;a.chargeStartEn=a.en;a.chargeTierShown=1;a.chargeSndT=0;
  if(nearPlayer(a))SFX.beamStart(a.kind);
  if(!a.isPlayer)floater(a.x,340,a.y,'⚡ charging…',cfgOf(a).color,21);
  return true;
}
function cancelCharge(a,interrupted){
  if(!a.charging)return;
  const pow=chargePow(a);
  a.charging=false;a.chargeT=0;
  if(interrupted&&pow>.08){
    a.en=Math.max(0,a.en-pow*100*.3); /* broken charge still burns some energy */
    floater(a.x,340,a.y,'💥 CHARGE BROKEN!','#ff8a80',24);
    burst(a.x,150,a.y,26,[cfgOf(a).beamColor,'#ffffff'],300,.7,220);
    if(nearPlayer(a))SFX.hit();
  }
}
function releaseCharge(a){
  if(!a.charging)return;
  let pow=Math.max(chargePow(a),.12); /* even a tap is a real blast */
  a.charging=false;a.chargeT=0;
  const cost=clamp(Math.round(pow*100),BEAM_MIN_COST,100);
  a.en=Math.max(0,a.en-cost);
  a.enDelay=.55;
  a.fireCd=a.kind==='gamera'?.55:.32;
  const tier=chargeTier(pow);
  if(typeof netEvent==='function')netEvent({k:'blast',slot:a.slot,kind:a.kind,
    pow:Math.round(pow*100)/100,x:Math.round(a.x),y:Math.round(a.y)});
  if(a.isPlayer)hideChargeHint();
  if(a.kind==='gamera'){fireFireball(a,pow);return;}
  a.blastPow=pow;a.blastT=.30+pow*.78;a.beamOn=true;a.beamTick=0;
  if(nearPlayer(a))SFX.blast(a.kind,pow);
  shakeNear(a.x,a.y,3+pow*11);
  if(tier>=3)floater(a.x,350,a.y,(tier===4?'🌟 FULL BLAST!':'⚡ Lv3 BLAST!'),cfgOf(a).color,30);
  spawnRing(a.x,120,a.y,150+pow*230,cfgOf(a).beamColor,true);
  burst(a.x+a.dirX*70,140,a.y+a.dirY*70,Math.round(16+pow*40),
    [cfgOf(a).beamColor,'#ffffff','#ffb74d'],320+pow*220,.7,240);
}
function tickCharge(a,dt){
  if(!a.charging)return;
  a.chargeT+=dt;
  const pow=chargePow(a),tier=chargeTier(pow);
  if(tier>a.chargeTierShown){
    a.chargeTierShown=tier;
    if(nearPlayer(a))SFX.chargeTier(tier);
    floater(a.x,345,a.y,'⚡ '+TIER_LABEL[tier],tier===4?'#ffd23f':cfgOf(a).color,tier===4?30:24);
    spawnRing(a.x,4,a.y,150+tier*45,cfgOf(a).beamColor,false);
  }
  a.chargeSndT-=dt;
  if(a.chargeSndT<=0){a.chargeSndT=.13;
    if(nearPlayer(a))SFX.chargeLoop(a.kind,pow);}
  /* energy motes stream in toward the kaiju */
  if(Math.random()<dt*(26+pow*46)){
    const ang=rnd(0,Math.PI*2),rr=rnd(105,165);
    spawnP(a.x+Math.cos(ang)*rr,rnd(50,190),a.y+Math.sin(ang)*rr,
      -Math.cos(ang)*230,rnd(-16,42),-Math.sin(ang)*230,rnd(.32,.55),
      [cfgOf(a).beamColor,'#ffffff','#ffd54f'][irnd(0,2)],-40,false);
  }
  if(a.kind==='gamera'&&Math.random()<dt*26)
    fireP(a.x+a.dirX*66,150,a.y+a.dirY*66,2);
}
function fireMissileBarrage(a){
  const cfg=cfgOf(a);
  const kaijuTargets=cineActive()?[]:allActors().filter(o=>o!==a&&!o.dead)
    .sort((x,y)=>dist2(x.x,x.y,a.x,a.y)-dist2(y.x,y.y,a.x,a.y));
  const enemies=G.enemies.filter(e=>!e.dead)
    .sort((x,y)=>dist2(x.x,x.y,a.x,a.y)-dist2(y.x,y.y,a.x,a.y));
  const buildings=G.buildings.filter(b=>b.alive)
    .sort((x,y)=>dist2(x.x,x.y,a.x,a.y)-dist2(y.x,y.y,a.x,a.y));
  if(!kaijuTargets.length&&!enemies.length&&!buildings.length)return;
  a.roarCd=cfg.specialCd;a.roarT=.6;
  shakeNear(a.x,a.y,6);
  floater(a.x,320,a.y,'MISSILE BARRAGE! 🚀','#dfe9ef',30);
  const px=-a.dirY,pz=a.dirX; /* sideways, for the shoulder pods */
  for(let i=0;i<8;i++){
    const side=i%2?1:-1;
    const p={x:a.x+px*62*side+a.dirX*18,h:158+(a.alt||0),y:a.y+pz*62*side+a.dirY*18,
      vx:px*120*side+a.dirX*70,vh:360,vy:pz*120*side+a.dirY*70,
      kind:'missile',friendly:true,t:0,delay:i*.09,dmg:78,owner:a,
      targetKaiju:kaijuTargets.length?kaijuTargets[i%kaijuTargets.length]:null,
      target:(!kaijuTargets.length&&enemies.length)?enemies[i%enemies.length]:null,
      targetB:(!kaijuTargets.length&&!enemies.length)?buildings[i%buildings.length]:(cineActive()&&buildings.length?buildings[i%buildings.length]:null),cine:cineActive()};
    buildProjectileMesh(p);p.mesh.visible=false;G.projs.push(p);
    setTimeout(()=>SFX.missile(),i*90);
  }
}

/* Gamera FIREBALL: same charge system as every beam — tap for a
   quick fireball, hold to charge a bigger one (energy is spent by
   releaseCharge). It arcs, explodes with splash damage and leaves
   a burning patch that lasts longer the bigger the charge. */
function fireFireball(a,pow){
  if(!G||a.dead||a.jetT>0||(G.over&&!cineWinner(a)))return;
  const n=clamp(pow,0,1),cfg=cfgOf(a);
  a.fireCd=.55;a.roarT=Math.max(a.roarT,.35);
  const p={x:a.x+a.dirX*62,h:(a.model?a.model.mouthY:142)*cfg.scale+(a.alt||0),y:a.y+a.dirY*62,
    vx:a.dirX*(505+175*n),vh:100+70*n,vy:a.dirY*(505+175*n),
    kind:'fireball',friendly:true,t:0,owner:a,charge:n,
    dmg:(95+335*n)*atkMult(a),splash:122+155*n,size:.72+n*1.05,cine:cineActive()};
  buildProjectileMesh(p);G.projs.push(p);
  SFX.fireball(n>.55);shakeNear(a.x,a.y,4+n*7);
  burst(p.x,p.h,p.y,22,['#ff7043','#ffb74d','#ffe082'],270,0.7,190);
  if(n>=.99)floater(a.x,340,a.y,'🌟 FULL FIREBALL!','#ffb74d',30);
  else if(n>=.67)floater(a.x,340,a.y,'🔥 Lv3 FIREBALL!','#ffb74d',27);
}
function explodeFireball(p){
  explodeAt(p.x,Math.max(30,p.h),p.y,.95+p.charge*.75);
  scheduleBoom(.18,p.x+rnd(-40,40),34,p.y+rnd(-40,40),.7);
  fireP(p.x,36,p.y,34);dust(p.x,p.y,14,true,12);
  SFX.boom(p.charge>.55);shakeNear(p.x,p.y,7+p.charge*6);
  const R=p.splash;
  for(const b of G.buildings)if(b.alive&&dist2(b.x,b.y,p.x,p.y)<R*R)
    damageBuilding(b,p.dmg*(1-Math.hypot(b.x-p.x,b.y-p.y)/R*.45),b.x,b.h*.45,b.y,p.owner);
  for(const e of G.enemies)if(!e.dead&&dist2(e.x,e.y,p.x,p.y)<R*R&&Math.abs((e.alt||30)-p.h)<190)
    damageEnemy(e,p.dmg*.9,p.owner);
  for(const o of allActors())
    if(!cineActive()&&o!==p.owner&&!o.dead&&dist2(o.x,o.y,p.x,p.y)<(R+18)*(R+18))
      hurtActor(o,p.dmg*.62,p.owner);
  /* burning patch left on the ground */
  const mesh=new THREE.Mesh(new THREE.CircleGeometry(R*.72,26),
    new THREE.MeshBasicMaterial({color:0xff6d00,transparent:true,opacity:.42,
      depthWrite:false,blending:THREE.AdditiveBlending}));
  mesh.rotation.x=-Math.PI/2;
  mesh.position.set(p.x-WORLD.w/2,4.5,p.y-WORLD.h/2);
  scene.add(mesh);
  if(typeof netEvent==='function')netEvent({k:'burn',x:Math.round(p.x),y:Math.round(p.y),
    r:Math.round(R*.72),pow:p.charge,life:2.6+p.charge*2.4});
  G.burnPatches.push({x:p.x,y:p.y,r:R*.72,t:2.6+p.charge*2.4,life:2.6+p.charge*2.4,pow:p.charge,tick:0,owner:p.owner,mesh});
}
function updateBurnPatches(dt){
  for(let i=G.burnPatches.length-1;i>=0;i--){
    const bp=G.burnPatches[i];bp.t-=dt;bp.tick-=dt;
    if(Math.random()<dt*22)fireP(bp.x+rnd(-bp.r,bp.r)*.7,16,bp.y+rnd(-bp.r,bp.r)*.7,2);
    if(bp.mesh)bp.mesh.material.opacity=.16+.3*clamp(bp.t/(bp.life||3.4),0,1)*(0.8+Math.sin(G.time*9+i)*.2);
    if(bp.tick<=0){
      bp.tick=.5;
      const burn=13+(bp.pow||0)*17;
      for(const b of G.buildings)if(b.alive&&dist2(b.x,b.y,bp.x,bp.y)<bp.r*bp.r)
        damageBuilding(b,burn,b.x,b.h*.3,b.y,bp.owner);
      for(const e of G.enemies)if(!e.dead&&e.kind==='tank'&&dist2(e.x,e.y,bp.x,bp.y)<bp.r*bp.r)
        damageEnemy(e,burn,bp.owner);
      for(const o of allActors())
        if(o!==bp.owner&&!o.dead&&!o.jetT&&dist2(o.x,o.y,bp.x,bp.y)<bp.r*bp.r)
          hurtActor(o,burn*.85,bp.owner);
    }
    if(bp.t<=0){if(bp.mesh)scene.remove(bp.mesh);G.burnPatches.splice(i,1);}
  }
}
/* Gamera JET SPIN: limbs/head tuck into the shell, fire jets blast
   out, and he spins like a flying saucer for ~3s — fast steering,
   smashing buildings, knocking army units flying, hurting rivals on
   contact — then pops out dizzy. Long cooldown. */
function doJetSpin(a){
  const cfg=cfgOf(a);
  a.roarCd=cfg.specialCd;a.jetT=3;a.jetHitCd=0;cancelCharge(a,false);a.beamOn=false;a.beams=[];a.blastT=0;
  SFX.roarAt('gamera',a.x,a.y,.9);SFX.jetSpin();shakeNear(a.x,a.y,9);
  floater(a.x,340,a.y,'🌀 JET SPIN!','#ffb74d',32);
  spawnRing(a.x,4,a.y,240,'#ff8a3c',false);
  burst(a.x,80,a.y,44,['#ff7043','#ffb74d','#ffe082','#a5d6a7'],340,1,260);
}
function tickJetSpin(a,dt){
  if(a.jetT<=0)return;
  a.jetT-=dt;a.jetAngle+=dt*23;a.jetHitCd-=dt;
  a.alt=lerp(a.alt||0,34,Math.min(1,dt*5));
  if(Math.random()<dt*40)
    spawnP(a.x+rnd(-70,70),rnd(24,90),a.y+rnd(-70,70),rnd(-120,120),rnd(10,80),rnd(-120,120),
      rnd(.35,.8),['#ff7043','#ffb74d','#ffe082'][irnd(0,2)],-60,false);
  if(a.jetHitCd<=0){
    a.jetHitCd=.2;
    for(const b of G.buildings)if(b.alive&&dist2(b.x,b.y,a.x,a.y)<138*138)
      damageBuilding(b,88,b.x,b.h*.4,b.y,a);
    for(const e of G.enemies)if(!e.dead&&dist2(e.x,e.y,a.x,a.y)<145*145){
      e.stun=Math.max(e.stun,1.4);
      const d=Math.hypot(e.x-a.x,e.y-a.y)||1;
      e.x+=(e.x-a.x)/d*90;e.y+=(e.y-a.y)/d*90;
      damageEnemy(e,74*atkMult(a),a);
    }
    for(const o of allActors()){
      if(o===a||o.dead||cineActive())continue;
      const d=Math.hypot(o.x-a.x,o.y-a.y);
      if(d<152){
        hurtActor(o,66*atkMult(a),a);
        const inv=1/Math.max(1,d);
        o.kx+=(o.x-a.x)*inv*420;o.ky+=(o.y-a.y)*inv*420;
        floater(o.x,320,o.y,'🌀 SPIN HIT!','#ffb74d',24);
      }
    }
  }
  if(a.jetT<=0){
    a.jetT=0;a.alt=0;a.dizzyT=.95;a.roarT=.5;
    dust(a.x,a.y,30,true,10);spawnRing(a.x,4,a.y,190,'#a5d6a7',false);
    floater(a.x,330,a.y,'💫 dizzy…','#a5d6a7',24);
    if(a.isPlayer||Math.hypot(a.x-G.kaiju.x,a.y-G.kaiju.y)<760)SFX.pop();
  }
}

/* ============ CPU AI ============ */
function nearestOf(list,a,filter){
  let best=null,bd=1e12;
  for(const o of list){
    if(filter&&!filter(o))continue;
    const d=dist2(o.x,o.y,a.x,a.y);
    if(d<bd){bd=d;best=o;}
  }
  return best?{o:best,d:Math.sqrt(bd)}:null;
}
function cpuThink(a){
  const ai=a.ai;
  ai.think=rnd(.45,.85);
  const foe=nearestOf(allActors(),a,o=>o!==a&&!o.dead);
  const relic=nearestOf(G.relics,a);
  const landmark=nearestOf(G.buildings,a,b=>b.alive&&b.landmark);
  const building=nearestOf(G.buildings,a,b=>b.alive&&!b.landmark);
  const hpFrac=a.hp/a.maxhp;
  if(relic&&relic.d<780&&(hpFrac<.78||Math.random()<.55)){
    ai.mode='relic';ai.target=relic.o;return;
  }
  if(hpFrac<.3&&foe&&foe.d<540){
    /* hurt: back off and go farm a landmark relic */
    if(landmark&&Math.random()<.65){ai.mode='smash';ai.target=landmark.o;}
    else{
      ai.mode='flee';
      ai.target={x:clamp(a.x+(a.x-foe.o.x)*1.5,110,WORLD.w-110),
                 y:clamp(a.y+(a.y-foe.o.y)*1.5,120,WORLD.h-90)};
    }
    return;
  }
  const roll=Math.random();
  if(foe&&roll<.52){ai.mode='fight';ai.target=foe.o;}
  else if(landmark&&roll<.78){ai.mode='smash';ai.target=landmark.o;}
  else if(building){ai.mode='smash';ai.target=building.o;}
  else if(foe){ai.mode='fight';ai.target=foe.o;}
}
function updateCPU(a,dt){
  const ai=a.ai,cfg=cfgOf(a);
  a.moving=false;
  if(a.dead||a.lift||a.stunT>0||G.over){cancelCharge(a,false);return;}
  /* occasional CPU cry when close enough to hear */
  ai.roarT-=dt;
  if(ai.roarT<=0){ai.roarT=rnd(15,27);
    if(Math.hypot(a.x-G.kaiju.x,a.y-G.kaiju.y)<1250){a.roarT=.8;SFX.roarAt(a.kind,a.x,a.y,.85);}}
  ai.think-=dt;ai.beamCd-=dt;ai.strafeT-=dt;
  if(ai.strafeT<=0){ai.strafeT=rnd(2,4);ai.strafe*=-1;}
  const targetBad=!ai.target||
    (ai.mode==='fight'&&ai.target.dead)||
    (ai.mode==='smash'&&!ai.target.alive)||
    (ai.mode==='relic'&&!G.relics.includes(ai.target));
  if(ai.think<=0||targetBad)cpuThink(a);
  const foe=nearestOf(allActors(),a,o=>o!==a&&!o.dead);
  let tx=a.x,ty=a.y,faceX=null,faceY=null;
  if(ai.mode==='fight'&&ai.target){
    const t=ai.target,d=Math.hypot(t.x-a.x,t.y-a.y)||1;
    const ux=(t.x-a.x)/d,uy=(t.y-a.y)/d;
    if(d>345){tx=t.x;ty=t.y;}
    else if(d<185){tx=a.x-ux*220-uy*ai.strafe*160;ty=a.y-uy*220+ux*ai.strafe*160;}
    else{tx=a.x-uy*ai.strafe*300+ux*(d-300);ty=a.y+ux*ai.strafe*300+uy*(d-300);}
    faceX=t.x;faceY=t.y;
  }else if(ai.target){
    tx=ai.target.x;ty=ai.target.y;
    if(ai.mode==='smash'&&ai.target.landmark){faceX=tx;faceY=ty;}
  }
  const dx=tx-a.x,dy=ty-a.y,d=Math.hypot(dx,dy);
  const stopD=ai.mode==='smash'?70:26;
  if(d>stopD){
    const sp=a.jetT>0?445*spdMult(a):cfg.speed*.94*spdMult(a)*(a.charging?.38:(a.blastT>0?.5:1));
    a.x=clamp(a.x+dx/d*sp*dt,60,WORLD.w-60);
    a.y=clamp(a.y+dy/d*sp*dt,80,WORLD.h-50);
    a.moving=true;a.walk+=dt*7.4;
    if(Math.random()<dt*6)dust(a.x+rnd(-30,30),a.y+rnd(-30,30),1,false,8);
  }
  const wantHeading=(faceX!=null&&(a.charging||a.blastT>0||ai.mode==='fight'||d<620))
    ?Math.atan2(faceX-a.x,faceY-a.y)
    :(d>stopD?Math.atan2(dx,dy):a.heading);
  a.heading=angLerp(a.heading,wantHeading,dt*3.1);
  /* attacks: CPU uses the same hold-to-charge beam — glow ring and
     rising sound telegraph it, so you can dodge or break the charge */
  const foeD=foe?foe.d:1e9;
  if(a.jetT>0)return;
  if(a.charging){
    if(a.chargeT>=ai.chargeHold){
      releaseCharge(a);
      ai.beamCd=rnd(2.4,4.2);
    }
  }else if(ai.beamCd<=0&&a.en>=26&&a.fireCd<=0&&a.blastT<=0){
    const wantShot=(ai.mode==='fight'&&foeD>200&&foeD<780)||
      (ai.mode==='smash'&&ai.target&&ai.target.landmark&&d>230&&d<720);
    if(wantShot&&Math.random()<.82){
      /* mostly Lv1-Lv2, sometimes a scary Lv3/FULL when energy is high */
      const big=a.en>72&&Math.random()<.34;
      const pow=big?rnd(.72,1):rnd(.18,.58);
      ai.chargeHold=Math.min(pow,a.en/100)*CHARGE_TIME;
      if(startCharge(a))ai.beamCd=rnd(1,1.6);
      else ai.beamCd=rnd(1.2,2.2);
    }else ai.beamCd=rnd(.5,1.1);
  }
  if(a.stompCd<=0&&((foeD<cfg.stompR*.95)||(ai.mode==='smash'&&d<165)))doStomp(a);
  if(a.roarCd<=0&&!a.charging&&Math.random()<dt*.95){
    if(a.kind==='godzilla'&&foeD<390)doSpecial(a);
    else if(a.kind==='mecha'&&(foeD<950||G.enemies.some(e=>!e.dead&&dist2(e.x,e.y,a.x,a.y)<800*800)))doSpecial(a);
    else if(a.kind==='ghidorah'&&(foeD<490||G.enemies.some(e=>!e.dead&&dist2(e.x,e.y,a.x,a.y)<480*480)))doSpecial(a);
    else if(a.kind==='gamera'&&
        ((a.hp/a.maxhp<.42&&foeD<620)||
         (ai.mode==='relic'&&ai.target&&Math.hypot(ai.target.x-a.x,ai.target.y-a.y)>330&&Math.hypot(ai.target.x-a.x,ai.target.y-a.y)<900)||
         foeD<300))doSpecial(a);
  }
}

/* ============ ENEMIES ============ */
function addEnemy(e){e.nid=G.nextId++;e.seed=e.seed==null?rnd(0,9):e.seed;e.model=buildEnemy(e.kind);scene.add(e.model.group);G.enemies.push(e);}
function randomAliveActor(){
  const alive=aliveActors();
  return alive.length?alive[irnd(0,alive.length-1)]:G.kaiju;
}
function spawnTank(tgt){
  tgt=tgt||randomAliveActor();
  const city=CITIES[selCity];
  let x=tgt.x+700,y=tgt.y;
  for(let i=0;i<14;i++){
    const ang=rnd(0,Math.PI*2),d=rnd(640,840);
    x=clamp(tgt.x+Math.cos(ang)*d,80,WORLD.w-80);y=clamp(tgt.y+Math.sin(ang)*d,120,WORLD.h-60);
    if(inLand(city,x,y))break;
  }
  addEnemy({kind:'tank',x,y,target:tgt,
    hp:70,maxhp:70,alt:0,fireT:rnd(.8,2),stun:0,dirX:1,dirY:0,seed:rnd(0,9),dead:false});
}
function spawnHeli(tgt){
  tgt=tgt||randomAliveActor();
  const ang=rnd(0,Math.PI*2);
  addEnemy({kind:'heli',x:clamp(tgt.x+Math.cos(ang)*720,80,WORLD.w-80),y:clamp(tgt.y+Math.sin(ang)*520,140,WORLD.h-80),
    target:tgt,hp:60,maxhp:60,alt:205,fireT:rnd(1,2.4),stun:0,dirX:1,dirY:0,seed:rnd(0,9),orbit:rnd(0,6.28),dead:false});
}
function spawnJet(tgt){
  tgt=tgt||randomAliveActor();
  const fromLeft=Math.random()<.5;
  const y=clamp(tgt.y+rnd(-280,280),150,WORLD.h-120);
  addEnemy({kind:'jet',x:fromLeft?tgt.x-980:tgt.x+980,y,vx:fromLeft?580:-580,target:tgt,
    hp:45,maxhp:45,alt:285,fireT:.5,stun:0,dirX:fromLeft?1:-1,dirY:0,seed:rnd(0,9),dropped:0,dead:false});
  SFX.jet();
  if(tgt.isPlayer)floater(tgt.x,330,tgt.y,'✈️ Jet incoming!','#ff8a80',20);
}
