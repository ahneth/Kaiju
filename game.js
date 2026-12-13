/* Kaiju Rampage 3D v1.0.1 — game.js: game state, damage, attacks, enemy waves */
"use strict";

/* ============ GAME STATE ============ */
let sceneData=null,sceneT=0,camYaw=Math.PI/2,camPos=new THREE.Vector3(0,500,900);
function newGame(reuseScene){
  const k=KAIJU[selKaiju],city=CITIES[selCity];
  if(!reuseScene||!sceneData)sceneData=buildScene(selCity,selKaiju);
  for(const b of sceneData.buildings){b.hp=b.maxhp;b.alive=true;b.fire=0;b.tilt=0;b.deadT=0;b.shakeT=0;b.burnT=0;
    if(b.group){b.group.scale.set(1,1,1);b.group.rotation.set(0,0,0);b.group.visible=true;}
    if(b.rubble)b.rubble.visible=false;
    if(b.mat)b.mat.color.set('#ffffff');
    if(b.label)b.label.visible=false;}
  parts.length=0;
  for(const f of floaters){scene.remove(f.sp);}floaters.length=0;
  for(const r of rings){scene.remove(r.mesh);}rings.length=0;
  G={state:'playing',time:0,shake:0,score:0,kills:0,wave:1,waveT:26,spawnT:2.2,jetT:7,
    kaiju:{x:city.spawn.x,y:city.spawn.y,heading:Math.PI/2,dirX:1,dirY:0,hp:k.hp,maxhp:k.hp,en:100,
      walk:0,moving:false,stompCd:0,roarCd:0,beamOn:false,beamTick:0,hurtT:0,roarT:0,stompT:0,dead:false,fallT:0,stepT:0},
    buildings:sceneData.buildings,enemies:[],projs:[],beams:[],
    totalHp:sceneData.buildings.reduce((s,b)=>s+b.maxhp,0),
    over:false,missileT:0,confettiT:0,pendingBooms:[]};
  intensity=1;camYaw=Math.PI/2;
  camPos.set(city.spawn.x-WORLD.w/2-620,470,city.spawn.y-WORLD.h/2);
  document.getElementById('hpname').textContent=k.name;
  document.getElementById('btnRoar').innerHTML=k.specialIcon+'<br>'+k.specialName+'<i class="cd"></i>';
  showBanner('SMASH '+city.name+'! 💥');
  SFX.alarm();setTimeout(()=>SFX.roar(selKaiju==='godzilla'),350);
  updateHUD();
}
function destruction(){if(!G)return 0;const left=G.buildings.reduce((s,b)=>s+Math.max(0,b.hp),0);return clamp(1-left/G.totalHp,0,1);}
let bannerTimer=null;
function showBanner(txt){
  const b=document.getElementById('banner');b.textContent=txt;b.classList.add('show');
  clearTimeout(bannerTimer);bannerTimer=setTimeout(()=>b.classList.remove('show'),1900);
}
function addShake(n){G.shake=Math.min(30,G.shake+n*(REDUCED?.3:1));}

/* ============ DAMAGE ============ */
function damageBuilding(b,dmg,hx,hh,hz){
  if(!b.alive)return;
  b.hp-=dmg;b.shakeT=.3;
  b.tilt=clamp(b.tilt+rnd(-.035,.035),-.1,.1);
  if(b.hp<b.maxhp*.7&&Math.random()<.4)b.fire=Math.min(1,b.fire+.2);
  burst(hx==null?b.x:hx,hh==null?b.h*.55:hh,hz==null?b.y:hz,3,['#cfd8dc','#90a4ae',b.color,'#ffb74d'],170,.7,140);
  if(b.hp<b.maxhp*.7&&Math.random()<.5)fireP(hx==null?b.x:hx,hh==null?b.h*.55:hh,hz==null?b.y:hz,2);
  if(b.mat){const d=1-clamp(b.hp/b.maxhp,0,1);b.mat.color.setScalar(1-d*.45);}
  if(b.hp<=0)collapseBuilding(b);
}
function collapseBuilding(b){
  b.alive=false;b.hp=0;b.deadT=0.0001;b.burnT=b.landmark?6:3.5;
  if(b.rubble)b.rubble.visible=true;
  if(b.label)b.label.visible=false;
  const pts=b.landmark?1500:Math.round(b.maxhp*1.6);
  G.score+=pts;addShake(b.landmark?14:7);
  floater(b.x,b.h+44,b.y,(b.landmark?'⭐ ':'')+'+'+pts,b.landmark?'#ffd23f':'#ffffff',b.landmark?30:20);
  if(b.landmark)showBanner(b.name+' DOWN! ⭐');
  /* one modest pop + dust and rubble — no chain of secondary explosions */
  burst(b.x,b.h*.45,b.y,b.landmark?56:34,[b.color,shadeHex(b.color,.7),'#8d6e63','#b0bec5','#ffd54f'],320,1.4,270);
  explodeAt(b.x,b.h*.32,b.y,b.landmark?1:.6);
  if(b.landmark)scheduleBoom(.35,b.x+rnd(-40,40),b.h*.25,b.y+rnd(-40,40),.55);
  dust(b.x,b.y,b.landmark?24:15,true,16);
  fireP(b.x,b.h*.3,b.y,b.landmark?26:14);
  SFX.boom(b.landmark);setTimeout(()=>SFX.crumble(),120);
  for(const o of G.buildings)if(o.alive&&o!==b&&dist2(o.x,o.y,b.x,b.y)<130*130)damageBuilding(o,12,o.x,o.h*.4,o.y);
  if(destruction()>=.8&&!G.over)endGame(true);
}
function damageEnemy(e,dmg){
  if(e.dead)return;e.hp-=dmg;
  burst(e.x,e.alt||36,e.y,8,['#ffd54f','#ff7043','#90a4ae'],230,.75,180);
  fireP(e.x,e.alt||36,e.y,3);
  if(e.hp<=0){
    e.dead=true;G.kills++;
    const pts=e.kind==='jet'?400:e.kind==='heli'?300:200;G.score+=pts;
    floater(e.x,(e.alt||30)+56,e.y,'+'+pts,'#81d4fa',20);
    burst(e.x,e.alt||36,e.y,64,['#ff7043','#ffb74d','#546e7a','#ffd54f'],380,1.5,320);
    explodeAt(e.x,(e.alt||36)+8,e.y,1.05);
    scheduleBoom(.3,e.x+rnd(-30,30),30,e.y+rnd(-30,30),.75);
    fireP(e.x,26,e.y,26);
    dust(e.x,e.y,16,true,14);addShake(8);SFX.boom(false);
    if(e.model){scene.remove(e.model.group);e.model=null;}
  }
}
function hurtKaiju(dmg){
  const k=G.kaiju;if(k.dead||G.over)return;
  k.hp-=dmg;k.hurtT=.2;
  if(Math.random()<.4)SFX.hurt();
  if(k.hp<=0){k.hp=0;k.dead=true;addShake(30);SFX.boom(true);SFX.roar(true);
    burst(k.x,110,k.y,140,['#ffd54f','#ff7043','#ffffff'],460,2.1,400);
    explodeAt(k.x,110,k.y,1.8);scheduleBoom(.35,k.x,60,k.y,1.2);
    dust(k.x,k.y,44,true,20);
    setTimeout(()=>endGame(false),1500);}
}

/* ============ ATTACKS ============ */
function doStomp(){
  const k=G.kaiju,cfg=KAIJU[selKaiju];
  if(!G||k.stompCd>0||k.dead)return;k.stompCd=.85;k.stompT=.32;
  addShake(15);SFX.stomp();setTimeout(()=>SFX.crumble(),90);
  spawnRing(k.x,4,k.y,cfg.stompR+40,'#ffb450',false);
  dust(k.x,k.y,36,true,10);
  burst(k.x,26,k.y,48,['#a1887f','#8d6e63','#d7ccc8','#ffb74d'],380,1.3,360);
  fireP(k.x,22,k.y,10);
  for(const b of G.buildings)if(b.alive&&dist2(b.x,b.y,k.x,k.y)<Math.pow(cfg.stompR+b.w*.4,2))
    damageBuilding(b,cfg.stompDmg,b.x,b.h*.3,b.y);
  for(const e of G.enemies)if(!e.dead&&e.kind==='tank'&&dist2(e.x,e.y,k.x,k.y)<cfg.stompR*cfg.stompR)
    damageEnemy(e,90);
}
function doSpecial(){
  const k=G.kaiju,cfg=KAIJU[selKaiju];
  if(!G||k.roarCd>0||k.dead||G.over)return;
  if(selKaiju==='mecha'){fireMissileBarrage();return;}
  if(selKaiju==='ghidorah'){doAntiGrav();return;}
  k.roarCd=cfg.specialCd;k.roarT=.8;
  SFX.roar(true);addShake(11);
  /* layered shockwave: air shells + ground rings rolling out one after another */
  spawnRing(k.x,120,k.y,365,'#7fc4ff',true,0);
  spawnRing(k.x,120,k.y,470,'#bfe8ff',true,.16);
  spawnRing(k.x,4,k.y,345,'#ffffff',false,0);
  spawnRing(k.x,4,k.y,435,'#7fc4ff',false,.13);
  spawnRing(k.x,4,k.y,520,'#dff4ff',false,.27);
  spawnFlash(k.x,150,k.y,330,'#8fd0ff');
  for(let i=0;i<56;i++){ /* dust and grit blasted outward along the ground */
    const a=i/56*Math.PI*2+rnd(-.05,.05),sp=rnd(300,520);
    spawnP(k.x+Math.cos(a)*46,rnd(8,44),k.y+Math.sin(a)*46,
      Math.cos(a)*sp,rnd(26,110),Math.sin(a)*sp,rnd(.55,1.05),
      ['#ffffff','#bfe8ff','#c9beb2'][irnd(0,2)],150,false);
  }
  dust(k.x,k.y,20,true,10);
  for(const e of G.enemies)if(!e.dead&&dist2(e.x,e.y,k.x,k.y)<360*360){e.stun=2.6;damageEnemy(e,26);}
  for(const b of G.buildings)if(b.alive&&dist2(b.x,b.y,k.x,k.y)<260*260)damageBuilding(b,20,b.x,b.h*.5,b.y);
  floater(k.x,290,k.y,'ROAAAR! 📣','#8fd0ff',30);
}
function doAntiGrav(){
  const k=G.kaiju,cfg=KAIJU[selKaiju],R=500;
  const victims=G.enemies.filter(e=>!e.dead&&!e.ag&&dist2(e.x,e.y,k.x,k.y)<R*R);
  if(!victims.length){
    floater(k.x,300,k.y,'No enemies in range! 🌀','#ffd54f',22);
    SFX.pop();return;
  }
  k.roarCd=cfg.specialCd;k.roarT=.95;
  SFX.antigrav();addShake(8);
  spawnRing(k.x,150,k.y,R,'#ffd54f',true);
  spawnRing(k.x,4,k.y,R,'#c88cff',false);
  spawnRing(k.x,4,k.y,R*.62,'#ffffff',false);
  floater(k.x,330,k.y,'ANTI-GRAVITY! 🌀','#ffd54f',32);
  for(let i=0;i<70;i++){ /* debris spirals up inside the field */
    const a=rnd(0,Math.PI*2),rr=rnd(60,R*.92);
    spawnP(k.x+Math.cos(a)*rr,rnd(6,60),k.y+Math.sin(a)*rr,
      -Math.sin(a)*90,rnd(150,320),Math.cos(a)*90,rnd(.7,1.4),
      ['#ffd54f','#c88cff','#ffffff'][irnd(0,2)],-160,false);
  }
  for(const e of victims){
    e.ag={t:0,baseAlt:e.alt||0,peak:Math.min(440,(e.alt||0)+320)};
    e.spinA=0;e.stun=Math.max(e.stun,2.4);
    spawnRing(e.x,4,e.y,120,'#38bfff',false);
    spawnRing(e.x,(e.alt||0)+34,e.y,105,'#7fdcff',true,.1);
    burst(e.x,(e.alt||0)+34,e.y,16,['#38bfff','#7fdcff','#e3f6ff'],190,.8,190);
  }
}
function updateAntiGrav(e,dt){
  const k=G.kaiju,ag=e.ag;ag.t+=dt;
  e.spinA=(e.spinA||0)+dt*(ag.t<1.35?7:13);
  /* blue aura motes stream up around the lifted enemy */
  for(let i=0;i<2;i++)if(Math.random()<.85){
    const a=rnd(0,Math.PI*2),rr=rnd(30,58);
    spawnP(e.x+Math.cos(a)*rr,Math.max(8,e.alt+rnd(-30,26)),e.y+Math.sin(a)*rr,
      -Math.sin(a)*70,rnd(90,200),Math.cos(a)*70,rnd(.4,.9),
      ['#2196ff','#38bfff','#7fdcff','#e3f6ff'][irnd(0,3)],-140,false);
  }
  if(ag.t<1){ /* lift, pulling them in toward Ghidorah */
    const u=ag.t,ease=1-Math.pow(1-u,3);
    e.alt=lerp(ag.baseAlt,ag.peak,ease);
    e.x+=(k.x-e.x)*dt*.22;e.y+=(k.y-e.y)*dt*.22;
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
      addShake(13);SFX.slam();SFX.boom(false);
      floater(e.x,150,e.y,'SMASH! 💥','#ffd54f',24);
      for(const b of G.buildings)
        if(b.alive&&dist2(b.x,b.y,e.x,e.y)<195*195)damageBuilding(b,82,b.x,b.h*.4,b.y);
      for(const o of G.enemies)
        if(o!==e&&!o.dead&&!o.ag&&dist2(o.x,o.y,e.x,e.y)<140*140)damageEnemy(o,38);
      damageEnemy(e,92);
    }
  }
}
function beamHitTest(dt){
  const k=G.kaiju,cfg=KAIJU[selKaiju],range=580;
  const ex=k.x+k.dirX*range,ey=k.y+k.dirY*range;
  const dmg=cfg.beamDmg*dt;
  const dx=ex-k.x,dy=ey-k.y,L2=dx*dx+dy*dy;
  for(const b of G.buildings){
    if(!b.alive)continue;
    let t=((b.x-k.x)*dx+(b.y-k.y)*dy)/L2;t=clamp(t,0,1);
    const px=k.x+dx*t,py=k.y+dy*t;
    if(dist2(b.x,b.y,px,py)<Math.pow(b.w*.68*(cfg.beamScale||1),2)){
      damageBuilding(b,dmg,px,b.h*.55,py);
      fireP(px,b.h*.55,py,4);
      if(Math.random()<.3)burst(px,b.h*.55,py,5,['#ffb74d','#ffffff'],260,.6,220);
    }
  }
  for(const e of G.enemies){
    if(e.dead)continue;
    let t=((e.x-k.x)*dx+(e.y-k.y)*dy)/L2;t=clamp(t,0,1);
    const px=k.x+dx*t,py=k.y+dy*t;
    if(dist2(e.x,e.y,px,py)<Math.pow(82*(cfg.beamScale||1),2))damageEnemy(e,dmg*1.15);
  }
  return{ex,ey};
}
function makeBeams(hit){
  const k=G.kaiju,cfg=KAIJU[selKaiju];
  const px=-k.dirY,pz=k.dirX; // perpendicular in plan
  const mouthH=kaijuModel.mouthY*cfg.scale;
  if(selKaiju==='ghidorah'){
    return[-52,0,52].map((off,i)=>({
      x1:k.x+px*off*cfg.scale+k.dirX*30,h1:(i===1?228:196)*cfg.scale,z1:k.y+pz*off*cfg.scale+k.dirY*30,
      x2:hit.ex+px*off*1.7,h2:86,z2:hit.ey+pz*off*1.7,main:i===1}));
  }
  if(selKaiju==='mecha'){
    return[
      {x1:k.x+k.dirX*52,h1:104*cfg.scale,z1:k.y+k.dirY*52,x2:hit.ex,h2:76,z2:hit.ey,main:true},
      {x1:k.x+px*20+k.dirX*44,h1:184*cfg.scale,z1:k.y+pz*20+k.dirY*44,x2:hit.ex+px*36,h2:96,z2:hit.ey+pz*36},
      {x1:k.x-px*20+k.dirX*44,h1:184*cfg.scale,z1:k.y-pz*20+k.dirY*44,x2:hit.ex-px*36,h2:96,z2:hit.ey-pz*36}];
  }
  return[{x1:k.x+k.dirX*56,h1:mouthH,z1:k.y+k.dirY*56,x2:hit.ex,h2:80,z2:hit.ey,main:true}];
}
function fireMissileBarrage(){
  const k=G.kaiju,cfg=KAIJU[selKaiju];
  const enemies=G.enemies.filter(e=>!e.dead)
    .sort((a,b)=>dist2(a.x,a.y,k.x,k.y)-dist2(b.x,b.y,k.x,k.y));
  const buildings=G.buildings.filter(b=>b.alive)
    .sort((a,b)=>dist2(a.x,a.y,k.x,k.y)-dist2(b.x,b.y,k.x,k.y));
  if(!enemies.length&&!buildings.length)return;
  k.roarCd=cfg.specialCd;k.roarT=.6;
  addShake(6);
  floater(k.x,320,k.y,'MISSILE BARRAGE! 🚀','#dfe9ef',30);
  const px=-k.dirY,pz=k.dirX; /* sideways, for the shoulder pods */
  for(let i=0;i<8;i++){
    const side=i%2?1:-1;
    const p={x:k.x+px*62*side+k.dirX*18,h:158,y:k.y+pz*62*side+k.dirY*18,
      vx:px*120*side+k.dirX*70,vh:360,vy:pz*120*side+k.dirY*70,
      kind:'missile',friendly:true,t:0,delay:i*.09,dmg:78,
      target:enemies.length?enemies[i%enemies.length]:null,
      targetB:enemies.length?null:buildings[i%buildings.length]};
    buildProjectileMesh(p);p.mesh.visible=false;G.projs.push(p);
    setTimeout(()=>SFX.missile(),i*90);
  }
}

/* ============ ENEMIES ============ */
function addEnemy(e){e.model=buildEnemy(e.kind);scene.add(e.model.group);G.enemies.push(e);}
function spawnTank(){
  const k=G.kaiju,city=CITIES[selCity];
  let x=k.x+700,y=k.y;
  for(let i=0;i<14;i++){
    const a=rnd(0,Math.PI*2),d=rnd(640,840);
    x=clamp(k.x+Math.cos(a)*d,80,WORLD.w-80);y=clamp(k.y+Math.sin(a)*d,120,WORLD.h-60);
    if(inLand(city,x,y))break;
  }
  addEnemy({kind:'tank',x,y,
    hp:70,maxhp:70,alt:0,fireT:rnd(.8,2),stun:0,dirX:1,dirY:0,seed:rnd(0,9),dead:false});
}
function spawnHeli(){
  const k=G.kaiju,a=rnd(0,Math.PI*2);
  addEnemy({kind:'heli',x:clamp(k.x+Math.cos(a)*720,80,WORLD.w-80),y:clamp(k.y+Math.sin(a)*520,140,WORLD.h-80),
    hp:60,maxhp:60,alt:205,fireT:rnd(1,2.4),stun:0,dirX:1,dirY:0,seed:rnd(0,9),orbit:rnd(0,6.28),dead:false});
}
function spawnJet(){
  const k=G.kaiju,fromLeft=Math.random()<.5;
  const y=clamp(k.y+rnd(-280,280),150,WORLD.h-120);
  addEnemy({kind:'jet',x:fromLeft?k.x-980:k.x+980,y,vx:fromLeft?580:-580,
    hp:45,maxhp:45,alt:285,fireT:.5,stun:0,dirX:fromLeft?1:-1,dirY:0,seed:rnd(0,9),dropped:0,dead:false});
  SFX.jet();floater(k.x,330,k.y,'✈️ Jet incoming!','#ff8a80',20);
}
