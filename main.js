/* Kaiju Rampage 3D v1.6.2 — main.js: menu flow + main loop */
"use strict";
/* ============ FLOW ============ */
const $=id=>document.getElementById(id);
let chargeHintTimer=null;
function showChargeHint(){
  const h=$('chargeHint');if(!h)return;
  h.textContent=selKaiju==='gamera'
    ?'👉 Tap FIREBALL = quick shot · HOLD = charge Lv3!'
    :'👉 Tap BEAM = quick blast · HOLD = charge Lv3!';
  h.classList.remove('gone');
  clearTimeout(chargeHintTimer);
  chargeHintTimer=setTimeout(hideChargeHint,9000);
}
function hideChargeHint(){
  const h=$('chargeHint');if(h)h.classList.add('gone');
  clearTimeout(chargeHintTimer);
}
function startGame(reuseScene){
  clearCinematic();
  initAudio();newGame(reuseScene);
  $('menu').classList.add('hidden');$('pauseMenu').classList.add('hidden');$('overMenu').classList.add('hidden');
  $('hud').classList.remove('hidden');
  stopBGM();startBGM(selKaiju);
}
function clearEntities(){
  if(G){
    for(const e of G.enemies)if(e.model)scene.remove(e.model.group);
    for(const p of G.projs)if(p.mesh)scene.remove(p.mesh);
    clearBattleEntities();
  }
  parts.length=0;
  for(const f of floaters)scene.remove(f.sp);floaters.length=0;
  for(const r of rings)scene.remove(r.mesh);rings.length=0;
  for(const f of flashes)scene.remove(f.sp);flashes.length=0;
  clearStompFx();
  renderBeams([],0);
}
function toMenu(){
  if(typeof netLeaveRoom==='function')netLeaveRoom(true);
  clearCinematic();
  clearEntities();G=null;stopBGM();beamHeld=false;hideChargeHint();
  $('pingPill').classList.add('hidden');
  $('hud').classList.add('hidden');$('pauseMenu').classList.add('hidden');$('overMenu').classList.add('hidden');
  $('menu').classList.remove('hidden');
  menuBGM(); /* theme keeps playing in the menu */
  document.getElementById('vignette').style.background='radial-gradient(ellipse at center,transparent 58%,rgba(255,30,30,0) 100%)';
  sceneData=buildScene(selCity,selKaiju);
  makeCards();
  showStep(1); /* selections are remembered */
}
function togglePause(){
  if(!G||G.over)return;
  if(G.mp){ /* multiplayer: local menu only, the battle keeps going */
    const pm=$('pauseMenu'),open=pm.classList.contains('hidden');
    pm.classList.toggle('hidden',!open);
    $('pauseText').textContent='🌐 Multiplayer — the battle keeps going while this is open!';
    $('restartBtn').classList.add('hidden');
    $('leaveBtn').classList.remove('hidden');
    $('quitBtn').classList.add('hidden');
    return;
  }
  $('pauseText').textContent='The city is holding its breath…';
  $('restartBtn').classList.remove('hidden');
  $('leaveBtn').classList.add('hidden');
  $('quitBtn').classList.remove('hidden');
  if(G.state==='playing'){G.state='paused';$('pauseMenu').classList.remove('hidden');stopBGM();}
  else if(G.state==='paused'){G.state='playing';$('pauseMenu').classList.add('hidden');initAudio();startBGM(selKaiju);}
}
function prepareScoreboard(title,text,winner){
  $('overTitle').textContent=title;
  $('overText').textContent=text;
  const battle=G.mode!=='city';
  $('overStats').classList.toggle('hidden',battle);
  $('overStandings').classList.toggle('hidden',!battle);
  $('overPie').classList.toggle('hidden',G.mode!=='royale');
  if(battle){
    const ranked=allActors().slice().sort((x,y)=>y.score-x.score);
    $('overStandings').innerHTML=ranked.map((a,i)=>
      '<div class="srow'+(a===winner?' winner-row':'')+(a.isPlayer?' me-row':'')+'"><span>'+(a===winner?'👑':(i+1)+'.')+'</span>'+
      '<span class="who" style="color:'+cfgOf(a).color+'">'+cfgOf(a).emoji+' '+
      (a.isPlayer?'YOU · ':'CPU ')+cfgOf(a).name+(a.dead?' 💥':'')+'</span>'+
      '<span class="sub2">🏙️ '+a.buildings+' · ⭐Lv'+a.level+'</span>'+
      '<span class="pts">'+Math.round(a.score).toLocaleString()+'</span></div>').join('');
    if(G.mode==='royale')drawPie($('overPie'),allActors());
  }else{
    $('stScore').textContent=Math.round(G.score).toLocaleString();
    $('stDes').textContent=Math.round(destruction()*100)+'%';
    $('stKills').textContent=G.kills;
  }
  $('againBtn').textContent=G.mode==='city'?'↻ Smash It Again!':'↻ Battle Again!';
  $('againBtn').style.opacity=1;
  $('overMenu').classList.add('hidden');
}
function showOver(title,text,winner,draw){
  const g=G;
  prepareScoreboard(title,text,winner);
  startEndCinematic({won:G.won,draw:!!draw,winner:winner||null,
    loser:!G.won&&!draw?G.kaiju:null,
    onScore:()=>{if(G===g)$('overMenu').classList.remove('hidden');}});
}
function endGame(won){
  if(!G||G.over)return;G.over=true;G.won=won;G.state='over';stopBGM();hideChargeHint();
  G.beams=[];G.kaiju.beamOn=false;cancelCharge(G.kaiju,false);G.kaiju.blastT=0;
  showOver(won?'🏆 CITY SMASHED!':'💤 KAIJU DOWN…',won
    ?KAIJU[selKaiju].name+' flattened '+Math.round(destruction()*100)+'% of '+CITIES[selCity].name+'! The tiny army is taking a nap now. 😴'
    :'The army finally tired '+KAIJU[selKaiju].name+' out at '+Math.round(destruction()*100)+'% smashed. So close — stomp again!',
    won?G.kaiju:null);
}
function endBattle(won,title,text,winner,draw){
  if(!G||G.over)return;G.over=true;G.won=won;G.state='over';stopBGM();
  G.beams=[];hideChargeHint();
  for(const a of allActors()){a.beamOn=false;a.beams=[];cancelCharge(a,false);a.blastT=0;}
  showOver(title,text,winner||(won?G.kaiju:null),draw);
}
function setMuted(m){
  muted=m;
  $('muteBtn').textContent=m?'🔇':'🔊';
  $('soundBtn').textContent=m?'🔇 Sound: Off':'🔊 Sound: On';
  const ms=$('menuSoundBtn');if(ms)ms.textContent=m?'🔇':'🔊';
  if(master)master.gain.value=m?0:.88;
  const sb=$('startupSoundBtn');if(sb)sb.textContent=m?'🔇':'🔊';
}
$('startBtn').onclick=()=>{initAudio();SFX.pop();startGame(true);};
$('pauseBtn').onclick=()=>togglePause();
$('resumeBtn').onclick=()=>togglePause();
$('restartBtn').onclick=()=>{clearEntities();startGame(false);};
$('quitBtn').onclick=()=>toMenu();
$('againBtn').onclick=()=>{
  if(G&&G.mp){if(typeof netRematch==='function')netRematch();return;}
  clearEntities();startGame(false);
};
$('leaveBtn').onclick=()=>toMenu();
$('overQuitBtn').onclick=()=>toMenu();
$('muteBtn').onclick=()=>{initAudio();setMuted(!muted);};
$('soundBtn').onclick=()=>{initAudio();setMuted(!muted);};


/* ============ v1.6.2 STARTUP / TITLE SCREEN ============
   Fresh load opens on a live miniature battle: all four kaiju
   stomping, beaming and spinning through the city while tanks roll
   and fire and jets scream past, under a slow cinematic orbit.
   Silent until the tap (autoplay rules): the tap unlocks audio with
   a roar + theme, then transitions into mode selection. Returning
   to the main menu later skips the startup screen. */
let startupOn=true,startupCast=null,startupT=0;
function setupStartupScene(){
  if(!sceneData||!worldGroup)return;
  teardownStartupScene(true);
  const c=previewPos||{x:WORLD.w/2,y:WORLD.h/2};
  const group=new THREE.Group();worldGroup.add(group);
  const spots={
    godzilla:{x:c.x-225,y:c.y+70,h:2.25},
    ghidorah:{x:c.x+215,y:c.y-165,h:-2.55},
    mecha:{x:c.x+255,y:c.y+185,h:-2.15},
    gamera:{x:c.x-45,y:c.y+270,h:3.05}};
  const kaiju=Object.keys(KAIJU).map((kind,i)=>{
    const model=kind===selKaiju?kaijuModel:buildKaiju(kind);
    if(kind!==selKaiju)group.add(model.group);
    model.group.scale.setScalar(KAIJU[kind].scale);
    model.group.rotation.set(0,spots[kind].h,0);
    return{kind:kind,model:model,x:spots[kind].x,y:spots[kind].y,
      homeX:spots[kind].x,homeY:spots[kind].y,heading:spots[kind].h,
      walk:rnd(0,9),phase:i*1.73,actT:.7+i*1.15,beamT:0,roarT:0,stompT:0,
      charge:0,jetT:0,jetAngle:0,fireT:0};
  });
  const tanks=[];
  for(let i=0;i<5;i++){
    const model=buildEnemy('tank');
    model.group.traverse(o=>{if(o.isSprite||o.userData.isHpBar)o.visible=false;});
    group.add(model.group);
    tanks.push({model:model,ang:i/5*Math.PI*2,rad:350+(i%2)*80,
      speed:(i%2?-1:1)*rnd(.1,.16),fireT:rnd(.5,2.2),x:c.x,y:c.y,heading:0});
  }
  const jets=[];
  for(let i=0;i<3;i++){
    const model=buildEnemy('jet');
    model.group.traverse(o=>{if(o.isSprite||o.userData.isHpBar)o.visible=false;});
    group.add(model.group);
    jets.push({model:model,x:c.x-1250+i*760,y:c.y-360+i*330,
      alt:315+i*58,vx:i===1?-585:620,fireT:rnd(1,2.6)});
  }
  const helis=[];
  for(let i=0;i<2;i++){
    const model=buildEnemy('heli');
    model.group.traverse(o=>{if(o.isSprite||o.userData.isHpBar)o.visible=false;});
    group.add(model.group);
    helis.push({model:model,ang:i*3.1,rad:520+i*90,x:c.x,y:c.y,alt:235+i*36});
  }
  startupCast={group:group,center:{x:c.x,y:c.y},kaiju:kaiju,tanks:tanks,
    jets:jets,helis:helis,projs:[],beams:[],collapseT:1.1,collapsed:[]};
  startupT=0;
}
function teardownStartupScene(keepBuildings){
  if(!startupCast)return;
  if(worldGroup)worldGroup.remove(startupCast.group);
  for(const p of startupCast.projs)if(p.mesh)scene.remove(p.mesh);
  if(!keepBuildings&&sceneData){
    for(const b of sceneData.buildings){
      b.alive=true;b.hp=b.maxhp;b.fire=0;b.tilt=0;b.deadT=0;b.burnT=0;
      if(b.group){b.group.scale.set(b.scale||1,b.scale||1,b.scale||1);b.group.rotation.set(0,b.rot||0,0);b.group.visible=true;}
      if(b.rubble)b.rubble.visible=false;
      if(b.mat)b.mat.color.set('#ffffff');
    }
  }
  startupCast=null;
  parts.length=0;
  for(const f of floaters)scene.remove(f.sp);floaters.length=0;
  for(const r of rings)scene.remove(r.mesh);rings.length=0;
  for(const f of flashes)scene.remove(f.sp);flashes.length=0;
  clearStompFx();
  renderBeams([],0);
}
function startupCollapseNear(a){
  if(!sceneData)return;
  let best=null,bd=460*460;
  for(const b of sceneData.buildings){
    if(!b.alive||b.landmark)continue;
    const d=dist2(b.x,b.y,a.x,a.y);
    if(d<bd&&d>70*70){bd=d;best=b;}
  }
  if(!best)return;
  best.alive=false;best.hp=0;best.deadT=.0001;best.burnT=3.2;
  if(best.rubble)best.rubble.visible=true;
  if(best.label)best.label.visible=false;
  burst(best.x,best.h*.45,best.y,30,
    [best.color,shadeHex(best.color,.7),'#8d6e63','#ffd54f'],300,1.3,250);
  explodeAt(best.x,best.h*.32,best.y,.55);
  dust(best.x,best.y,14,true,15);fireP(best.x,best.h*.3,best.y,12);
  startupCast.collapsed.push({b:best,t:0});
  if(startupCast.collapsed.length>16){
    const old=startupCast.collapsed.shift(),b=old.b;
    b.alive=true;b.hp=b.maxhp;b.deadT=0;b.fire=0;b.tilt=0;
    if(b.group){b.group.scale.set(b.scale||1,b.scale||1,b.scale||1);b.group.rotation.set(0,b.rot||0,0);b.group.visible=true;}
    if(b.rubble)b.rubble.visible=false;
    if(b.mat)b.mat.color.set('#ffffff');
    spawnRing(b.x,4,b.y,150,'#ffd54f',false);
  }
}
function startupAction(a){
  const cast=startupCast;
  const foe=cast.kaiju.filter(o=>o!==a)[irnd(0,2)];
  a.heading=Math.atan2(foe.x-a.x,foe.y-a.y);
  const roll=Math.random();
  if(a.kind==='gamera'&&roll<.3){
    a.jetT=2.6;a.roarT=.7;
    spawnRing(a.x,4,a.y,220,'#ff8a3c',false);
    burst(a.x,80,a.y,34,['#ff7043','#ffb74d','#ffe082'],320,1,240);
  }else if(roll<.42){ /* stomp */
    a.stompT=a.kind==='gamera'?.45:.32;
    stompImpact(a,.92);
    startupCollapseNear(a);
  }else if(roll<.78){ /* beam / fireball at a rival or building */
    a.charge=.75;a.roarT=.45;
    if(a.kind==='gamera'){
      const p={x:a.x+Math.sin(a.heading)*62,h:150,y:a.y+Math.cos(a.heading)*62,
        vx:Math.sin(a.heading)*560,vh:130,vy:Math.cos(a.heading)*560,
        kind:'fireball',friendly:true,t:0,size:1.25,charge:.8};
      buildProjectileMesh(p);cast.projs.push(p);
    }else a.beamT=.85;
    setTimeout(()=>{if(startupCast===cast)startupCollapseNear(a);},420);
  }else{ /* roar / special flourish */
    a.roarT=1;
    spawnRing(a.x,130,a.y,340,KAIJU[a.kind].color,true);
    spawnRing(a.x,4,a.y,390,KAIJU[a.kind].color,false);
    if(a.kind==='mecha'){
      for(let i=0;i<4;i++){
        const p={x:a.x+rnd(-55,55),h:165,y:a.y+rnd(-55,55),
          vx:Math.sin(a.heading)*260+rnd(-70,70),vh:330,
          vy:Math.cos(a.heading)*260+rnd(-70,70),
          kind:'missile',friendly:true,t:0,delay:i*.1};
        buildProjectileMesh(p);p.mesh.visible=false;cast.projs.push(p);
      }
    }
    if(a.kind==='ghidorah'&&cast.tanks.length){
      const tank=cast.tanks[irnd(0,cast.tanks.length-1)];
      tank.liftT=1.7;
      spawnRing(tank.x,4,tank.y,130,'#38bfff',false);
    }
  }
}
function updateStartupScene(dt,t){
  if(!startupCast)setupStartupScene();
  const cast=startupCast;if(!cast)return;
  startupT+=dt;
  const c=cast.center;
  cast.beams=[];
  for(const a of cast.kaiju){
    a.actT-=dt;a.roarT=Math.max(0,a.roarT-dt);a.stompT=Math.max(0,a.stompT-dt);
    a.beamT=Math.max(0,a.beamT-dt);
    a.charge=a.beamT>0?.8:Math.max(0,a.charge-dt*1.6);
    if(a.actT<=0){a.actT=rnd(2.1,3.6);startupAction(a);}
    if(a.jetT>0){
      a.jetT-=dt;a.jetAngle+=dt*23;
      const ang=t*2.2+a.phase;
      a.x=a.homeX+Math.cos(ang)*150;a.y=a.homeY+Math.sin(ang)*150;
      a.heading=Math.atan2(-Math.sin(ang),Math.cos(ang));
      if(Math.random()<dt*30)fireP(a.x,60,a.y,2);
      if(Math.random()<dt*.8)startupCollapseNear(a);
    }else{
      /* lumber around home turf, always squaring up to a rival */
      const tx=a.homeX+Math.sin(t*.24+a.phase)*95;
      const ty=a.homeY+Math.cos(t*.19+a.phase*1.3)*80;
      const dx=tx-a.x,dy=ty-a.y,d=Math.hypot(dx,dy);
      if(d>14&&a.beamT<=0){
        a.x+=dx/d*Math.min(d,58*dt);a.y+=dy/d*Math.min(d,58*dt);
        a.walk+=dt*6.4;
        if(Math.random()<dt*5)dust(a.x+rnd(-26,26),a.y+rnd(-26,26),1,false,8);
      }
      const foe=cast.kaiju.filter(o=>o!==a)
        .sort((p,q)=>dist2(p.x,p.y,a.x,a.y)-dist2(q.x,q.y,a.x,a.y))[0];
      if(foe&&a.beamT<=0)
        a.heading=angLerp(a.heading,Math.atan2(foe.x-a.x,foe.y-a.y),dt*1.5);
    }
    const g=a.model.group;
    g.position.set(a.x-WORLD.w/2,a.jetT>0?34:0,a.y-WORLD.h/2);
    g.rotation.set(0,a.heading,0);
    g.scale.setScalar(KAIJU[a.kind].scale);
    const tuck=a.kind==='gamera'&&a.jetT>0
      ?clamp(Math.min((2.6-a.jetT)/.28,a.jetT/.38),0,1):0;
    animateKaiju(a.model,t,a.jetT<=0,a.walk,
      {beamOn:a.beamT>0,roarT:a.roarT,stompT:a.stompT,tuck:tuck,
       spinAngle:a.jetAngle,charge:a.charge});
    if(a.beamT>0){
      const range=620,ex=a.x+Math.sin(a.heading)*range,ey=a.y+Math.cos(a.heading)*range;
      const fake={kind:a.kind,dirX:Math.sin(a.heading),dirY:Math.cos(a.heading),
        x:a.x,y:a.y,alt:0,blastPow:.72,model:a.model};
      for(const bm of makeBeams(fake,{ex:ex,ey:ey}))cast.beams.push(bm);
      if(Math.random()<dt*22){
        burst(ex,84,ey,8,[KAIJU[a.kind].beamColor,'#ffffff','#ffb74d'],300,.6,230);
        fireP(ex,70,ey,3);
      }
    }
  }
  renderBeams(cast.beams,t);
  for(const tank of cast.tanks){
    tank.ang+=tank.speed*dt;
    tank.x=c.x+Math.cos(tank.ang)*tank.rad;
    tank.y=c.y+Math.sin(tank.ang)*tank.rad*.78;
    const foe=cast.kaiju[irnd(0,3)];
    tank.heading=Math.atan2(foe.x-tank.x,foe.y-tank.y);
    let alt=0;
    if(tank.liftT>0){
      tank.liftT-=dt;
      const u=1-tank.liftT/1.7;
      alt=Math.sin(clamp(u,0,1)*Math.PI)*265;
      if(tank.liftT<=0){
        explodeAt(tank.x,42,tank.y,.9);dust(tank.x,tank.y,20,true,13);
        spawnRing(tank.x,4,tank.y,205,'#ffd54f',false);
        startupCollapseNear(tank);
      }
    }
    tank.model.group.position.set(tank.x-WORLD.w/2,alt,tank.y-WORLD.h/2);
    tank.model.group.rotation.y=tank.heading+(tank.liftT>0?t*7:0);
    tank.model.group.rotation.z=tank.liftT>0?Math.sin(t*11)*.3:0;
    tank.fireT-=dt;
    if(tank.fireT<=0&&!tank.liftT){
      tank.fireT=rnd(1.5,3.1);
      const target=cast.kaiju[irnd(0,3)];
      const dx=target.x-tank.x,dy=target.y-tank.y,d=Math.hypot(dx,dy)||1;
      const p={x:tank.x+dx/d*44,h:52,y:tank.y+dy/d*44,
        vx:dx/d*470,vh:95,vy:dy/d*470,kind:'shell',friendly:false,t:0};
      buildProjectileMesh(p);cast.projs.push(p);
      burst(p.x,p.h,p.y,4,['#ffd54f','#ffffff'],130,.3,60);
    }
  }
  for(const jet of cast.jets){
    jet.x+=jet.vx*dt;
    if(jet.x>c.x+1450)jet.x=c.x-1450;
    if(jet.x<c.x-1450)jet.x=c.x+1450;
    jet.model.group.position.set(jet.x-WORLD.w/2,jet.alt+Math.sin(t*2.4+jet.y)*9,jet.y-WORLD.h/2);
    jet.model.group.rotation.y=jet.vx>0?Math.PI/2:-Math.PI/2;
    jet.model.group.rotation.z=jet.vx>0?-.12:.12;
    if(jet.model.flame){const s=.85+Math.sin(t*29+jet.y)*.3;jet.model.flame.scale.set(s,1.15,s);}
    jet.fireT-=dt;
    if(jet.fireT<=0&&Math.abs(jet.x-c.x)<520){
      jet.fireT=rnd(2.4,4.2);
      const p={x:jet.x,h:jet.alt-18,y:jet.y,vx:jet.vx*.34,vh:-12,vy:0,
        kind:'bomb',friendly:false,t:0};
      buildProjectileMesh(p);cast.projs.push(p);
    }
  }
  for(const heli of cast.helis){
    heli.ang+=dt*.32;
    heli.x=c.x+Math.cos(heli.ang)*heli.rad;
    heli.y=c.y+Math.sin(heli.ang)*heli.rad*.72;
    heli.model.group.position.set(heli.x-WORLD.w/2,heli.alt+Math.sin(t*3.1+heli.ang)*8,heli.y-WORLD.h/2);
    heli.model.group.rotation.y=Math.atan2(c.x-heli.x,c.y-heli.y);
    if(heli.model.rotor)heli.model.rotor.rotation.y=t*34;
    if(heli.model.tailRotor)heli.model.tailRotor.rotation.x=t*40;
  }
  for(let i=cast.projs.length-1;i>=0;i--){
    const p=cast.projs[i];p.t+=dt;
    if(p.delay>0){p.delay-=dt;continue;}
    if(p.mesh)p.mesh.visible=true;
    if(p.kind==='bomb')p.vh-=560*dt;
    else if(p.kind==='shell')p.vh-=120*dt;
    else if(p.kind==='fireball'){p.vh-=295*dt;fireP(p.x,p.h,p.y,3);}
    else if(p.kind==='missile'){
      p.vh-=210*dt;
      spawnP(p.x,p.h,p.y,rnd(-14,14),rnd(-8,20),rnd(-14,14),.55,'#e8e8e8',-16,true);
      fireP(p.x,p.h,p.y,1);
    }
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.h+=p.vh*dt;
    let boom=p.h<=8||p.t>3.4;
    if(!boom&&p.kind==='shell')
      for(const a of cast.kaiju)
        if(dist2(a.x,a.y,p.x,p.y)<62*62&&p.h<205){boom=true;break;}
    if(boom){
      explodeAt(p.x,Math.max(24,p.h),p.y,p.kind==='shell'?.45:.85);
      dust(p.x,p.y,10,true,11);
      if(p.kind!=='shell')startupCollapseNear(p);
      if(p.mesh)scene.remove(p.mesh);
      cast.projs.splice(i,1);continue;
    }
    if(p.mesh){
      p.mesh.position.set(p.x-WORLD.w/2,p.h,p.y-WORLD.h/2);
      _v1.set(p.x+p.vx-WORLD.w/2,p.h+p.vh,p.y+p.vy-WORLD.h/2);
      p.mesh.lookAt(_v1);
      if(p.flame){const s=.85+Math.random()*.4;p.flame.scale.set(s,1,s);}
    }
  }
  cast.collapseT-=dt;
  if(cast.collapseT<=0){
    cast.collapseT=rnd(1.15,1.9);
    startupCollapseNear(cast.kaiju[irnd(0,3)]);
  }
  for(const item of cast.collapsed){
    const b=item.b;item.t+=dt;
    if(b.deadT>0&&b.deadT<1){
      b.deadT=Math.min(1,b.deadT+dt*1.35);
      const e=1-Math.pow(1-b.deadT,2);
      if(b.group){
        b.group.scale.y=Math.max(.09,1-e*.92)*(b.scale||1);
        b.group.rotation.z=b.tilt*3.2*e;
        b.group.rotation.x=b.tilt*2.1*e;
      }
      if(Math.random()<dt*12)dust(b.x,b.y,2,false,18);
    }
    if(b.burnT>0){b.burnT-=dt;if(Math.random()<dt*8)fireP(b.x+rnd(-26,26),30,b.y+rnd(-26,26),2);}
  }
  /* slow cinematic orbit/pan, title above, prompt below */
  const portrait=camera.aspect<.85;
  const ang=2.25+startupT*(REDUCED?.035:.085);
  const radius=portrait?1420:1080;
  camera.position.set(c.x-WORLD.w/2+Math.sin(ang)*radius,
    portrait?830:620,c.y-WORLD.h/2+Math.cos(ang)*radius);
  camera.lookAt(c.x-WORLD.w/2,105,c.y-WORLD.h/2);
  sun.position.set(c.x-WORLD.w/2+820,1250,c.y-WORLD.h/2+430);
  sun.target.position.set(c.x-WORLD.w/2,0,c.y-WORLD.h/2);
}
function continueFromStartup(){
  if(!startupOn)return;
  startupOn=false;
  initAudio();
  SFX.roar(selKaiju,.95);
  const el=$('startup');
  el.classList.add('leaving');
  setTimeout(()=>{
    el.classList.add('hidden');el.classList.remove('leaving');
    teardownStartupScene(false);
    $('menu').classList.remove('hidden');
    makeCards();
    if(typeof NET!=='undefined'&&NET.pendingInvite){
      const room=NET.pendingInvite;NET.pendingInvite=null;
      selMode='mp';makeCards();showStep('mp');
      if(typeof netShowMpScreen==='function')netShowMpScreen();
      $('mpJoinBox').classList.remove('hidden');
      $('mpCode').value=room;
      mpStatus('👋 You were invited to room '+room+'! Type your name, then tap Join.');
    }else showStep(1);
    menuBGM();
  },REDUCED?60:430);
}

/* ============ MENU: 1 Mode → 2 Kaiju (side-scroll) → 3 City ============ */
let menuStep=1;
function showStep(n){
  menuStep=n;
  $('menu').dataset.step=n;
  $('stepMode').classList.toggle('hidden',n!==1);
  $('stepKaiju').classList.toggle('hidden',n!==2);
  $('stepCity').classList.toggle('hidden',n!==3);
  $('stepMp').classList.toggle('hidden',n!=='mp');
  $('stepLobby').classList.toggle('hidden',n!=='lobby');
  $('stepBar').classList.toggle('hidden',n==='mp'||n==='lobby');
  document.querySelectorAll('#stepBar .stepchip').forEach(ch=>{
    const sn=+ch.dataset.step;
    ch.classList.toggle('on',sn===n);
    ch.classList.toggle('done',sn<n);
  });
  if(n===2)requestAnimationFrame(()=>scrollKaijuTo(selKaiju,false));
  if(n===3)requestAnimationFrame(()=>scrollCityTo(selCity,false));
}
function updateHow(){
  $('howText').innerHTML=
    '<b>Move:</b> joystick / <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> &nbsp;·&nbsp; '+
    '<b>Stomp:</b> <kbd>Space</kbd> &nbsp;·&nbsp; <b>Beam:</b> tap <kbd>J</kbd> quick, <b>HOLD <kbd>J</kbd> to charge</b> Lv1→Lv3→FULL (uses beam energy!) &nbsp;·&nbsp; '+
    '<b>Special:</b> <kbd>K</kbd> &nbsp;·&nbsp; <b>Look:</b> drag &nbsp;·&nbsp; <b>Pause:</b> <kbd>P</kbd>';
  const m=MODES[selMode],k=KAIJU[selKaiju],c=CITIES[selCity];
  $('summary').innerHTML=m.emoji+' '+m.name+' &nbsp;·&nbsp; '+k.emoji+' '+k.name+
    ' &nbsp;·&nbsp; '+c.emoji+' '+c.name+'<br><span style="font-size:12.5px;color:#d8cfff">'+
    (selMode==='city'?'Smash 80% of '+c.name+' to win!'
      :selMode==='vs'?'KO the CPU kaiju — landmarks drop relics!'
      :selMode==='mp'?'Create a room or join with a code!'
      :'All 4 kaiju, 3:00 — highest score wins!')+
    ' Hold BEAM to charge a mega blast ⚡</span>';
  $('startBtn').textContent=selMode==='city'?'▶ START RAMPAGE!':selMode==='vs'?'⚔️ START 1-vs-1!':'👑 START BATTLE ROYALE!';
  $('modeNext').textContent=selMode==='mp'?'🌐 Host / Join ›':'Next: Kaiju ›';
}
function selectKaiju(key,roar){
  if(selKaiju===key){updateKaijuSel();return;}
  selKaiju=key;
  if(roar){initAudio();SFX.roar(key,.65);}
  if(AC)startBGM(key); /* menu/game theme follows your kaiju */
  if(!G&&worldGroup&&!startupOn){ /* swap just the kaiju model, keep the city */
    worldGroup.remove(kaijuModel.group);
    kaijuModel=buildKaiju(selKaiju);
    kaijuModel.group.scale.setScalar(KAIJU[selKaiju].scale);
    worldGroup.add(kaijuModel.group);
  }
  updateKaijuSel();updateHow();
}
function updateKaijuSel(){
  document.querySelectorAll('#kaijuCards .kcard').forEach(card=>
    card.classList.toggle('sel',card.dataset.key===selKaiju));
  document.querySelectorAll('#kaijuDots .kdot').forEach(dot=>
    dot.classList.toggle('on',dot.dataset.key===selKaiju));
}
function scrollKaijuTo(key,smooth){
  const sc=$('kaijuCards'),card=sc.querySelector('.kcard[data-key="'+key+'"]');
  if(!card)return;
  sc.scrollTo({left:card.offsetLeft-(sc.clientWidth-card.clientWidth)/2,
    behavior:smooth?'smooth':'auto'});
}
function makeCards(){
  const mc=$('modeCards');mc.innerHTML='';
  Object.keys(MODES).forEach(key=>{
    const m=MODES[key],btn=document.createElement('button');
    btn.className='card wide mode'+(key===selMode?' sel':'');
    btn.innerHTML='<div class="emoji">'+m.emoji+'</div><div class="grow">'+
      '<div class="name">'+m.name+'</div><div class="desc">'+m.desc+'</div>'+
      '<div class="stat">'+m.stat+'</div></div><div class="check">✓</div>';
    btn.onclick=()=>{selMode=key;initAudio();SFX.pop();makeCards();};
    mc.appendChild(btn);
  });
  const kc=$('kaijuCards');kc.innerHTML='';
  const dots=$('kaijuDots');dots.innerHTML='';
  Object.keys(KAIJU).forEach(key=>{
    const k=KAIJU[key],btn=document.createElement('button');
    btn.className='kcard'+(key===selKaiju?' sel':'');
    btn.dataset.key=key;
    btn.innerHTML=
      '<div class="khead"><div class="portrait" style="background:radial-gradient(circle at 50% 38%,'+k.color+'55,rgba(10,6,30,.65) 72%)">'+
        k.emoji+'</div>'+
      '<div class="khead-main"><div class="name" style="color:'+k.color+'">'+k.name+'</div>'+
      '<div class="tag">'+k.tag+'</div>'+
      '<div class="kstats"><span>❤️ HP '+k.hp.toLocaleString()+' · ⚔️ Battle '+(k.hp*10).toLocaleString()+'</span>'+
        '<span>'+k.trait+'</span></div></div></div>'+
      '<ul class="moves">'+k.moves.map(mv=>
        '<li><span class="mv-ic">'+mv[0]+'</span><b>'+mv[1]+'</b> — '+mv[2]+'</li>').join('')+'</ul>';
    let downX=0;
    btn.addEventListener('pointerdown',e=>{downX=e.clientX;});
    btn.onclick=e=>{
      if(Math.abs(e.clientX-downX)>14)return; /* that was a swipe, not a tap */
      selectKaiju(key,true);scrollKaijuTo(key,true);
    };
    kc.appendChild(btn);
    const dot=document.createElement('button');
    dot.className='kdot'+(key===selKaiju?' on':'');
    dot.dataset.key=key;dot.textContent=k.emoji;
    dot.setAttribute('aria-label',k.name);
    dot.onclick=()=>{selectKaiju(key,true);scrollKaijuTo(key,true);};
    dots.appendChild(dot);
  });
  const cc=$('cityCards');cc.innerHTML='';
  const cdots=$('cityDots');cdots.innerHTML='';
  Object.keys(CITIES).forEach(key=>{
    const ct=CITIES[key],btn=document.createElement('button');
    btn.className='kcard ccard'+(key===selCity?' sel':'');
    btn.dataset.key=key;
    btn.innerHTML=
      '<div class="khead"><div class="portrait" style="background:radial-gradient(circle at 50% 38%,'+ct.accent+'55,rgba(10,6,30,.65) 72%)">'+
        ct.emoji+'</div>'+
      '<div class="khead-main"><div class="name" style="color:'+ct.accent+'">'+ct.name+'</div>'+
      '<div class="tag">'+ct.tag+'</div>'+
      '<div class="kstats"><span>'+ct.stat+'</span>'+
        '<span>⭐ '+ct.landmarks.length+' landmarks</span></div></div></div>'+
      '<ul class="spots">'+ct.spots.map(sp=>
        '<li><span class="star">⭐</span>'+sp+'</li>').join('')+'</ul>';
    let downX=0;
    btn.addEventListener('pointerdown',e=>{downX=e.clientX;});
    btn.onclick=e=>{
      if(Math.abs(e.clientX-downX)>14)return; /* that was a swipe, not a tap */
      selectCity(key,true);scrollCityTo(key,true);
    };
    cc.appendChild(btn);
    const dot=document.createElement('button');
    dot.className='kdot'+(key===selCity?' on':'');
    dot.dataset.key=key;dot.textContent=ct.emoji;
    dot.setAttribute('aria-label',ct.name);
    dot.onclick=()=>{selectCity(key,true);scrollCityTo(key,true);};
    cdots.appendChild(dot);
  });
  updateHow();
}
let cityPreviewT=null;
function selectCity(key,announce){
  if(selCity===key){updateCitySel();return;}
  selCity=key;
  if(announce){initAudio();SFX.pop();}
  updateCitySel();updateHow();
  /* rebuilding a whole city preview is heavier than swapping a kaiju:
     wait until the swipe settles so passing cards don't thrash it.
     newGame also rebuilds if the preview is stale, so START is safe. */
  clearTimeout(cityPreviewT);
  cityPreviewT=setTimeout(()=>{
    if(!G&&!startupOn&&sceneCityKey!==selCity)
      sceneData=buildScene(selCity,selKaiju);
  },320);
}
function updateCitySel(){
  document.querySelectorAll('#cityCards .ccard').forEach(card=>
    card.classList.toggle('sel',card.dataset.key===selCity));
  document.querySelectorAll('#cityDots .kdot').forEach(dot=>
    dot.classList.toggle('on',dot.dataset.key===selCity));
}
function scrollCityTo(key,smooth){
  const sc=$('cityCards'),card=sc.querySelector('.ccard[data-key="'+key+'"]');
  if(!card)return;
  sc.scrollTo({left:card.offsetLeft-(sc.clientWidth-card.clientWidth)/2,
    behavior:smooth?'smooth':'auto'});
}
/* side-scroll: the centred kaiju card becomes the pick (preview swaps too) */
(function(){
  const sc=$('kaijuCards');let scrollT=null;
  sc.addEventListener('scroll',()=>{
    if(menuStep!==2)return;
    clearTimeout(scrollT);
    scrollT=setTimeout(()=>{
      const centre=sc.scrollLeft+sc.clientWidth/2;
      let best=null,bd=1e12;
      sc.querySelectorAll('.kcard').forEach(card=>{
        const d=Math.abs(card.offsetLeft+card.clientWidth/2-centre);
        if(d<bd){bd=d;best=card;}
      });
      if(best&&best.dataset.key!==selKaiju)selectKaiju(best.dataset.key,false);
    },130);
  },{passive:true});
  const csc=$('cityCards');let cityScrollT=null;
  csc.addEventListener('scroll',()=>{
    if(menuStep!==3)return;
    clearTimeout(cityScrollT);
    cityScrollT=setTimeout(()=>{
      const centre=csc.scrollLeft+csc.clientWidth/2;
      let best=null,bd=1e12;
      csc.querySelectorAll('.ccard').forEach(card=>{
        const d=Math.abs(card.offsetLeft+card.clientWidth/2-centre);
        if(d<bd){bd=d;best=card;}
      });
      if(best&&best.dataset.key!==selCity)selectCity(best.dataset.key,false);
    },130);
  },{passive:true});
  const cityStepBy=dir=>{
    const keys=Object.keys(CITIES);
    const i=clamp(keys.indexOf(selCity)+dir,0,keys.length-1);
    selectCity(keys[i],true);scrollCityTo(keys[i],true);
  };
  $('cityPrev').onclick=()=>cityStepBy(-1);
  $('cityNext').onclick=()=>cityStepBy(1);
  const stepBy=dir=>{
    const keys=Object.keys(KAIJU);
    const i=clamp(keys.indexOf(selKaiju)+dir,0,keys.length-1);
    selectKaiju(keys[i],true);scrollKaijuTo(keys[i],true);
  };
  $('kaijuPrev').onclick=()=>stepBy(-1);
  $('kaijuNext').onclick=()=>stepBy(1);
  $('modeNext').onclick=()=>{initAudio();SFX.pop();
    if(selMode==='mp'){showStep('mp');if(typeof netShowMpScreen==='function')netShowMpScreen();}
    else showStep(2);};
  $('kaijuBack').onclick=()=>{initAudio();SFX.pop();
    if(typeof NET!=='undefined'&&NET.inRoom)showStep('lobby');else showStep(1);};
  $('kaijuNextBtn').onclick=()=>{initAudio();SFX.pop();
    if(typeof NET!=='undefined'&&NET.inRoom){netSendPick();showStep('lobby');}
    else showStep(3);};
  $('cityBack').onclick=()=>{initAudio();SFX.pop();showStep(2);};
  document.querySelectorAll('#stepBar .stepchip').forEach(ch=>{
    ch.onclick=()=>{initAudio();SFX.pop();showStep(+ch.dataset.step);};
  });
  $('menuSoundBtn').onclick=()=>{initAudio();setMuted(!muted);};
})();

/* ============ MAIN LOOP ============ */
let lastT=performance.now(),menuAcc=0;
function loop(now){
  requestAnimationFrame(loop);
  if(document.hidden){lastT=now;return;} /* pause rendering when tab hidden */
  let dt=Math.min(.05,(now-lastT)/1000);lastT=now;
  if(!G&&!startupOn){menuAcc+=dt;if(menuAcc<1/20)return;dt=Math.min(.08,menuAcc);menuAcc=0;}
  try{
    if(typeof netTick==='function')netTick(dt);
    if(!G||G.state!=='paused'){
      sceneT+=dt;
      if(G&&(G.state==='playing'||G.state==='over'))update(dt);
      syncScene(dt);
    }else{
      renderer.render(scene,camera);
    }
  }catch(err){
    const d=document.getElementById('err');
    d.style.display='block';d.textContent='⚠️ '+(err&&err.message||err);
  }
}
makeCards();
showStep(1);
sceneData=buildScene(selCity,selKaiju);
setupStartupScene();
$('startup').addEventListener('pointerdown',e=>{
  if(e.target&&e.target.id==='startupSoundBtn')return;
  e.preventDefault();continueFromStartup();
});
$('startupSoundBtn').addEventListener('pointerdown',e=>{
  e.preventDefault();e.stopPropagation();
  initAudio();setMuted(!muted);
});
addEventListener('keydown',e=>{
  if(startupOn&&(e.key==='Enter'||e.key===' ')){e.preventDefault();continueFromStartup();}
});
requestAnimationFrame(loop);

/* ============ AUTO-UPDATE ============ */
/* Installed Chrome apps cache old releases: register the service worker
   (network-first) and check for a new release on launch and whenever the
   app comes back to the front. Reload once when a new worker takes over.
   Guarded so file:// opening and previews without the worker still work. */
(function () {
  if (!('serviceWorker' in navigator)) return;
  if (location.protocol !== 'https:' &&
      location.hostname !== 'localhost' &&
      location.hostname !== '127.0.0.1') return;
  var reloadedForUpdate = false;
  var hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (!hadController) { hadController = true; return; } /* first install: no reload */
    if (reloadedForUpdate) return;
    reloadedForUpdate = true;
    /* Reload straight away only from a safe screen (menu / pause / game
       over). Mid-rampage, show a tap-to-update banner instead. */
    var inPlay = false;
    try { inPlay = typeof G !== 'undefined' && G && G.state === 'playing' && !G.over; } catch (e) {}
    if (!inPlay) { location.reload(); return; }
    var bar = document.createElement('button');
    bar.textContent = '✨ New version ready — tap to update!';
    bar.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);' +
      'bottom:calc(14px + max(env(safe-area-inset-bottom,0px),var(--bottom-padding,0px)));' +
      'z-index:90;background:linear-gradient(180deg,#ffd23f,#ff8f00);color:#3a2400;' +
      'border:0;border-radius:999px;padding:12px 22px;font:900 15px inherit;' +
      'box-shadow:0 10px 26px rgba(0,0,0,.5);cursor:pointer';
    bar.onclick = function () { location.reload(); };
    document.body.appendChild(bar);
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
    .then(function (reg) {
      var check = function () { reg.update().catch(function () {}); };
      check();
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) check();
      });
    })
    .catch(function () { /* no worker here: the game still works */ });
})();
