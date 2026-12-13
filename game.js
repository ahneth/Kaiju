/* Kaiju Rampage 3D v1.1.1 — game.js: game state, battle modes, damage, attacks, CPU AI, army waves */
"use strict";

/* ============ GAME STATE ============ */
/* Modes: 'city' = City Destruction (solo, smash 80%),
   'vs' = 1-vs-1 against a CPU kaiju (KO to win),
   'royale' = Battle Royale, all 3 kaiju, 3:00, highest score wins.
   Battle scoring: building KO +100, landmark KO +500, army KO +75,
   relic +150, damage to a kaiju +0.05 per HP, kaiju KO +600.
   Battle kaiju have 10x HP (Godzilla 13000, Mecha 11500, Ghidorah 9500)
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
    beams:[],ai:null};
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
function disposeGroup(group){
  if(!group)return;
  group.traverse(o=>{
    if(o.geometry&&o.geometry!==SPH&&o.geometry!==BOX)o.geometry.dispose();
  });
}
function clearBattleEntities(){
  if(!G)return;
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
function newGame(reuseScene){
  clearBattleEntities();
  const k=KAIJU[selKaiju],city=CITIES[selCity],mode=selMode,battle=mode!=='city';
  if(!reuseScene||!sceneData)sceneData=buildScene(selCity,selKaiju);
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
  const pPos=battle?battlePos(0):city.spawn;
  const player=makeActor(selKaiju,pPos.x,pPos.y,true,battle?faceCentre(pPos):Math.PI/2,hpMult);
  player.model=kaijuModel;
  if(kaijuModel._aura){kaijuModel.group.remove(kaijuModel._aura);disposeGroup(kaijuModel._aura);}
  buildAura(player);
  const others=Object.keys(KAIJU).filter(key=>key!==selKaiju);
  const cpuKinds=mode==='vs'?[others[irnd(0,others.length-1)]]:mode==='royale'?others:[];
  const cpus=[];
  cpuKinds.forEach((kind,i)=>{
    const pos=battlePos(i+1);
    const heading=faceCentre(pos);
    const cpu=makeActor(kind,pos.x,pos.y,false,heading,hpMult);
    cpu.model=buildKaiju(kind);
    cpu.model.group.scale.setScalar(KAIJU[kind].scale);
    cpu.model.group.position.set(pos.x-WORLD.w/2,0,pos.y-WORLD.h/2);
    cpu.model.group.rotation.y=heading;
    scene.add(cpu.model.group);
    buildAura(cpu);
    cpu.ai={think:rnd(.2,.6),mode:'fight',target:null,beamT:0,beamCd:rnd(1.2,2.4),
      strafe:Math.random()<.5?-1:1,strafeT:rnd(2,4)};
    cpus.push(cpu);placed.push(cpu);
  });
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
    over:false,won:false,endPending:false,missileT:0,confettiT:0,pendingBooms:[],pieT:0,lastTickSec:-1};
  intensity=1;camYaw=player.heading;
  camPos.set(player.x-WORLD.w/2-Math.sin(player.heading)*620,470,
    player.y-WORLD.h/2-Math.cos(player.heading)*620);
  document.getElementById('btnRoar').innerHTML=k.specialIcon+'<br>'+k.specialName+'<i class="cd"></i>';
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
  obj.style.top=mode==='royale'?'204px':'76px';
  if(mode==='city'){
    obj.textContent='Smash 80% of the city to win — drag to look around!';
    showBanner('SMASH '+city.name+'! 💥');
  }else if(mode==='vs'){
    obj.textContent='KO the CPU kaiju! ⭐ Landmarks drop relics 💚⚔️💨🛡️';
    showBanner('⚔️ YOU vs CPU '+KAIJU[cpuKinds[0]].name+'!',2700);
  }else{
    obj.textContent='Highest score in 3:00 wins! ⭐ Landmarks drop relics';
    showBanner('👑 BATTLE ROYALE — 3:00!',2700);
  }
  SFX.alarm();setTimeout(()=>SFX.roar(selKaiju==='godzilla'),350);
  updateHUD();
}
function destruction(){if(!G)return 0;const left=G.buildings.reduce((s,b)=>s+Math.max(0,b.hp),0);return clamp(1-left/G.totalHp,0,1);}
let bannerTimer=null;
function showBanner(txt,dur){
  const b=document.getElementById('banner');b.textContent=txt;b.classList.add('show');
  clearTimeout(bannerTimer);bannerTimer=setTimeout(()=>b.classList.remove('show'),dur||1900);
}
function addShake(n){G.shake=Math.min(30,G.shake+n*(REDUCED?.3:1));}
function creditScore(a,pts){
  if(!a)return;
  a.score+=pts;
  if(a.isPlayer)G.score=a.score;
}
function growCheck(a){
  if(G.mode==='city')return;
  const lv=Math.floor(a.buildings/5);
  if(lv>a.level){
    a.level=lv;a.maxhp+=400;a.hp=Math.min(a.maxhp,a.hp+400);
    floater(a.x,330,a.y,'⭐ POWER Lv'+lv+'!',cfgOf(a).color,28);
    spawnRing(a.x,4,a.y,230,cfgOf(a).color,false);
    burst(a.x,150,a.y,40,[cfgOf(a).color,'#ffffff','#ffd54f'],320,1.1,300);
    if(a.isPlayer||Math.hypot(a.x-G.kaiju.x,a.y-G.kaiju.y)<850)SFX.level();
  }
}

/* ============ DAMAGE ============ */
function damageBuilding(b,dmg,hx,hh,hz,attacker){
  if(!b.alive)return;
  if(attacker)dmg*=atkMult(attacker);
  b.hp-=dmg;b.shakeT=.3;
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
  const pts=battle?(b.landmark?500:100):(b.landmark?1500:Math.round(b.maxhp*1.6));
  if(attacker){
    creditScore(attacker,pts);
    attacker.buildings++;
    growCheck(attacker);
  }else if(!battle)G.score+=pts;
  shakeNear(b.x,b.y,b.landmark?14:7);
  floater(b.x,b.h+44,b.y,(b.landmark?'⭐ ':'')+'+'+pts,
    battle&&attacker?cfgOf(attacker).color:(b.landmark?'#ffd23f':'#ffffff'),b.landmark?30:20);
  if(b.landmark&&battle){
    b.respawnT=35;
    spawnRelic(b.x,b.y);
    if(attacker&&attacker.isPlayer)showBanner(b.name+' DOWN! ⭐ Relic dropped!');
    else floater(b.x,b.h+110,b.y,'⭐ '+b.name+' DOWN!','#ffd23f',24);
  }else if(b.landmark)showBanner(b.name+' DOWN! ⭐');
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
}
function damageEnemy(e,dmg,attacker){
  if(e.dead)return;e.hp-=dmg;
  burst(e.x,e.alt||36,e.y,8,['#ffd54f','#ff7043','#90a4ae'],230,.75,180);
  fireP(e.x,e.alt||36,e.y,3);
  if(e.hp<=0){
    e.dead=true;
    const pts=G.mode==='city'?(e.kind==='jet'?400:e.kind==='heli'?300:200):75;
    if(attacker){creditScore(attacker,pts);attacker.kills++;if(attacker.isPlayer)G.kills=attacker.kills;}
    else if(G.mode==='city'){G.kills++;G.score+=pts;}
    floater(e.x,(e.alt||30)+56,e.y,'+'+pts,'#81d4fa',20);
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
  dmg*=defMult(a);
  a.hp-=dmg;a.hurtT=.2;
  if(attacker&&attacker!==a&&G.mode!=='city')creditScore(attacker,dmg*.05);
  if(a.isPlayer&&Math.random()<.4)SFX.hurt();
  if(a.hp>0)return;
  a.hp=0;a.dead=true;a.beamOn=false;a.beams=[];a.lift=null;a.alt=0;
  shakeNear(a.x,a.y,30);SFX.boom(true);SFX.roar(true);
  burst(a.x,110,a.y,140,['#ffd54f','#ff7043','#ffffff'],460,2.1,400);
  explodeAt(a.x,110,a.y,1.8);scheduleBoom(.35,a.x,60,a.y,1.2);
  dust(a.x,a.y,44,true,20);
  if(attacker&&attacker!==a&&G.mode!=='city'){
    creditScore(attacker,600);
    floater(a.x,340,a.y,'💥 KO! +600',cfgOf(attacker).color,32);
  }
  const g=G;
  if(a.isPlayer){
    if(!G.endPending){G.endPending=true;
      setTimeout(()=>{if(G!==g||G.over)return;
        if(G.mode==='city')endGame(false);
        else if(G.mode==='vs')endBattle(false,'💤 YOU ARE DOWN…',
          'CPU '+cfgOf(G.cpus[0]).name+' wins the duel! Grab more relics and stomp again!');
        else{
          const alive=G.cpus.filter(c=>!c.dead).sort((x,y)=>y.score-x.score);
          const winner=alive[0]||G.cpus.slice().sort((x,y)=>y.score-x.score)[0];
          endBattle(false,'💤 YOU ARE OUT!',
            cfgOf(winner).name+' takes the crown this time. Final scores:');
        }
      },1500);}
  }else if(G.mode==='vs'){
    if(!G.endPending){G.endPending=true;
      setTimeout(()=>{if(G===g&&!G.over)endBattle(true,'🏆 YOU WIN THE DUEL!',
        'CPU '+cfgOf(a).name+' is down! '+cfgOf(G.kaiju).name+' is the king of '+CITIES[selCity].name+'!');},1300);}
  }else if(G.mode==='royale'){
    showBanner('💥 '+cfgOf(a).name+' IS OUT!');
    if(G.cpus.every(c=>c.dead)&&!G.endPending){G.endPending=true;
      setTimeout(()=>{if(G===g&&!G.over)endBattle(true,'👑 LAST KAIJU STANDING!',
        'Both rivals are down — '+cfgOf(G.kaiju).name+' wins the Battle Royale!');},1300);}
  }
}
function hurtKaiju(dmg,attacker){hurtActor(G.kaiju,dmg,attacker);}

/* ============ RELICS ============ */
function spawnRelic(x,y){
  const types=Object.keys(RELICS);
  const type=types[irnd(0,types.length-1)],r=RELICS[type];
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
  G.relics.push({x,y,type,group,crystal,glow,icon,ring,t:0,life:45});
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
  if(!G||!a||a.stompCd>0||a.dead||a.stunT>0||a.lift||G.over)return;
  const cfg=cfgOf(a);
  a.stompCd=.85;a.stompT=.32;
  shakeNear(a.x,a.y,15);SFX.stomp();setTimeout(()=>SFX.crumble(),90);
  spawnRing(a.x,4,a.y,cfg.stompR+40,'#ffb450',false);
  dust(a.x,a.y,36,true,10);
  burst(a.x,26,a.y,48,['#a1887f','#8d6e63','#d7ccc8','#ffb74d'],380,1.3,360);
  fireP(a.x,22,a.y,10);
  for(const b of G.buildings)if(b.alive&&dist2(b.x,b.y,a.x,a.y)<Math.pow(cfg.stompR+b.w*.4,2))
    damageBuilding(b,cfg.stompDmg,b.x,b.h*.3,b.y,a);
  for(const e of G.enemies)if(!e.dead&&e.kind==='tank'&&dist2(e.x,e.y,a.x,a.y)<cfg.stompR*cfg.stompR)
    damageEnemy(e,90*atkMult(a),a);
  for(const o of allActors()){
    if(o===a||o.dead)continue;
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
  if(!G||!a||a.roarCd>0||a.dead||a.stunT>0||a.lift||G.over)return;
  if(a.kind==='mecha'){fireMissileBarrage(a);return;}
  if(a.kind==='ghidorah'){doAntiGrav(a);return;}
  const cfg=cfgOf(a);
  a.roarCd=cfg.specialCd;a.roarT=.8;
  SFX.roar(true);shakeNear(a.x,a.y,11);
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
    if(o===a||o.dead)continue;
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
    if(o===a||o.dead||o.lift)continue;
    const d=dist2(o.x,o.y,a.x,a.y);
    if(d<R*R&&d<kd){kd=d;kaijuVictim=o;}
  }
  if(!victims.length&&!kaijuVictim){
    if(a.isPlayer){floater(a.x,300,a.y,'No enemies in range! 🌀','#ffd54f',22);SFX.pop();}
    return;
  }
  a.roarCd=cfg.specialCd;a.roarT=.95;
  SFX.antigrav();shakeNear(a.x,a.y,8);
  spawnRing(a.x,150,a.y,R,'#ffd54f',true);
  spawnRing(a.x,4,a.y,R,'#c88cff',false);
  spawnRing(a.x,4,a.y,R*.62,'#ffffff',false);
  floater(a.x,330,a.y,'ANTI-GRAVITY! 🌀','#ffd54f',32);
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
    kaijuVictim.beamOn=false;kaijuVictim.beams=[];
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
  const cfg=cfgOf(a),range=580;
  const ex=a.x+a.dirX*range,ey=a.y+a.dirY*range;
  const dmg=cfg.beamDmg*dt;
  const dx=ex-a.x,dy=ey-a.y,L2=dx*dx+dy*dy;
  for(const b of G.buildings){
    if(!b.alive)continue;
    let t=((b.x-a.x)*dx+(b.y-a.y)*dy)/L2;t=clamp(t,0,1);
    const px=a.x+dx*t,py=a.y+dy*t;
    if(dist2(b.x,b.y,px,py)<Math.pow(b.w*.68*(cfg.beamScale||1),2)){
      damageBuilding(b,dmg,px,b.h*.55,py,a);
      fireP(px,b.h*.55,py,4);
      if(Math.random()<.3)burst(px,b.h*.55,py,5,['#ffb74d','#ffffff'],260,.6,220);
    }
  }
  for(const e of G.enemies){
    if(e.dead)continue;
    let t=((e.x-a.x)*dx+(e.y-a.y)*dy)/L2;t=clamp(t,0,1);
    const px=a.x+dx*t,py=a.y+dy*t;
    if(dist2(e.x,e.y,px,py)<Math.pow(82*(cfg.beamScale||1),2))damageEnemy(e,dmg*1.15*atkMult(a),a);
  }
  for(const o of allActors()){
    if(o===a||o.dead)continue;
    let t=((o.x-a.x)*dx+(o.y-a.y)*dy)/L2;t=clamp(t,0,1);
    const px=a.x+dx*t,py=a.y+dy*t;
    if(dist2(o.x,o.y,px,py)<Math.pow(98*(cfg.beamScale||1),2))
      hurtActor(o,cfg.beamDmg*dt*atkMult(a)*(a.isPlayer?.9:.62),a);
  }
  return{ex,ey};
}
function makeBeams(a,hit){
  const cfg=cfgOf(a);
  const px=-a.dirY,pz=a.dirX; // perpendicular in plan
  const mouthH=(a.model?a.model.mouthY:150)*cfg.scale;
  const alt=a.alt||0;
  if(a.kind==='ghidorah'){
    return[-52,0,52].map((off,i)=>({
      kind:a.kind,
      x1:a.x+px*off*cfg.scale+a.dirX*30,h1:(i===1?228:196)*cfg.scale+alt,z1:a.y+pz*off*cfg.scale+a.dirY*30,
      x2:hit.ex+px*off*1.7,h2:86,z2:hit.ey+pz*off*1.7,main:i===1}));
  }
  if(a.kind==='mecha'){
    return[
      {kind:a.kind,x1:a.x+a.dirX*52,h1:104*cfg.scale+alt,z1:a.y+a.dirY*52,x2:hit.ex,h2:76,z2:hit.ey,main:true},
      {kind:a.kind,x1:a.x+px*20+a.dirX*44,h1:184*cfg.scale+alt,z1:a.y+pz*20+a.dirY*44,x2:hit.ex+px*36,h2:96,z2:hit.ey+pz*36},
      {kind:a.kind,x1:a.x-px*20+a.dirX*44,h1:184*cfg.scale+alt,z1:a.y-pz*20+a.dirY*44,x2:hit.ex-px*36,h2:96,z2:hit.ey-pz*36}];
  }
  return[{kind:a.kind,x1:a.x+a.dirX*56,h1:mouthH+alt,z1:a.y+a.dirY*56,x2:hit.ex,h2:80,z2:hit.ey,main:true}];
}
function fireMissileBarrage(a){
  const cfg=cfgOf(a);
  const kaijuTargets=allActors().filter(o=>o!==a&&!o.dead)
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
      targetB:(!kaijuTargets.length&&!enemies.length)?buildings[i%buildings.length]:null};
    buildProjectileMesh(p);p.mesh.visible=false;G.projs.push(p);
    setTimeout(()=>SFX.missile(),i*90);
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
  if(a.dead||a.lift||a.stunT>0||G.over){a.beamOn=false;return;}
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
    const sp=cfg.speed*.94*spdMult(a)*(a.beamOn?.45:1);
    a.x=clamp(a.x+dx/d*sp*dt,60,WORLD.w-60);
    a.y=clamp(a.y+dy/d*sp*dt,80,WORLD.h-50);
    a.moving=true;a.walk+=dt*7.4;
    if(Math.random()<dt*6)dust(a.x+rnd(-30,30),a.y+rnd(-30,30),1,false,8);
  }
  const wantHeading=(faceX!=null&&(a.beamOn||ai.mode==='fight'||d<620))
    ?Math.atan2(faceX-a.x,faceY-a.y)
    :(d>stopD?Math.atan2(dx,dy):a.heading);
  a.heading=angLerp(a.heading,wantHeading,dt*3.1);
  /* attacks */
  ai.beamT-=dt;
  const foeD=foe?foe.d:1e9;
  if(ai.beamCd<=0&&a.en>30){
    if(ai.mode==='fight'&&foeD<560){ai.beamT=rnd(1.1,2.1);ai.beamCd=ai.beamT+rnd(1.7,3.2);}
    else if(ai.mode==='smash'&&ai.target&&ai.target.landmark&&d>235&&d<560){
      ai.beamT=rnd(1.2,2);ai.beamCd=ai.beamT+rnd(1.4,2.6);
    }
  }
  a.beamOn=ai.beamT>0&&a.en>1;
  if(a.stompCd<=0&&((foeD<cfg.stompR*.95)||(ai.mode==='smash'&&d<165)))doStomp(a);
  if(a.roarCd<=0&&Math.random()<dt*.95){
    if(a.kind==='godzilla'&&foeD<390)doSpecial(a);
    else if(a.kind==='mecha'&&(foeD<950||G.enemies.some(e=>!e.dead&&dist2(e.x,e.y,a.x,a.y)<800*800)))doSpecial(a);
    else if(a.kind==='ghidorah'&&(foeD<490||G.enemies.some(e=>!e.dead&&dist2(e.x,e.y,a.x,a.y)<480*480)))doSpecial(a);
  }
}

/* ============ ENEMIES ============ */
function addEnemy(e){e.model=buildEnemy(e.kind);scene.add(e.model.group);G.enemies.push(e);}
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
