/* Kaiju Rampage 3D v1.0.1 — update.js: per-frame update + scene sync */
"use strict";

/* ============ UPDATE ============ */
function update(dt){
  const k=G.kaiju,cfg=KAIJU[selKaiju];G.time+=dt;
  if(keys['q'])camYaw+=dt*1.9;
  if(keys['e'])camYaw-=dt*1.9;
  // camera-relative movement
  let mx=0,my=0;
  if(keys['a']||keys['arrowleft'])mx-=1;
  if(keys['d']||keys['arrowright'])mx+=1;
  if(keys['w']||keys['arrowup'])my-=1;
  if(keys['s']||keys['arrowdown'])my+=1;
  if(joy.active&&(joy.dx||joy.dy)){mx=joy.dx;my=joy.dy;}
  const mm=Math.hypot(mx,my);
  k.moving=mm>.1&&!k.dead&&!G.over;
  if(k.moving){
    mx/=Math.max(1,mm);my/=Math.max(1,mm);
    const fx=Math.sin(camYaw),fz=Math.cos(camYaw);
    const rx=-fz,rz=fx;
    const vx=fx*(-my)+rx*mx,vz=fz*(-my)+rz*mx;
    const targetHeading=Math.atan2(vx,vz);
    k.heading=angLerp(k.heading,targetHeading,dt*8);
    const sp=cfg.speed*(k.beamOn?.45:1)*Math.min(1,mm);
    k.x=clamp(k.x+vx*sp*dt,60,WORLD.w-60);
    k.y=clamp(k.y+vz*sp*dt,80,WORLD.h-50);
    k.walk+=dt*7.4;
    camYaw=angLerp(camYaw,k.heading,dt*(REDUCED?.5:1.05));
    k.stepT-=dt;
    if(k.stepT<=0){k.stepT=.42;SFX.stomp();dust(k.x,k.y,3,false,8);addShake(1.6);}
    if(Math.random()<dt*8)dust(k.x+rnd(-30,30),k.y+rnd(-30,30),1,false,8);
  }
  k.dirX=Math.sin(k.heading);k.dirY=Math.cos(k.heading);
  k.stompCd=Math.max(0,k.stompCd-dt);k.roarCd=Math.max(0,k.roarCd-dt);
  k.hurtT=Math.max(0,k.hurtT-dt);k.roarT=Math.max(0,k.roarT-dt);k.stompT=Math.max(0,k.stompT-dt);
  if(k.dead)k.fallT=Math.min(1,k.fallT+dt*.8);
  // crush buildings by walking into them
  if(!k.dead&&k.moving)for(const b of G.buildings){
    if(!b.alive)continue;b.crushCd-=dt;
    if(Math.abs(b.x-k.x)<b.w*.55+38&&Math.abs(b.y-k.y)<b.d*.6+34&&b.crushCd<=0){
      b.crushCd=.28;damageBuilding(b,36,k.x,b.h*.35,k.y);
      addShake(3.5);SFX.crumble();dust(b.x,b.y,4,false,14);
    }
  }
  // beam
  const wantBeam=(beamHeld||keys['j'])&&!k.dead&&!G.over&&k.en>1;
  if(wantBeam&&!k.beamOn){SFX.beamStart(selKaiju);}
  k.beamOn=!!wantBeam;
  if(k.beamOn){
    k.en=Math.max(0,k.en-30*dt);
    k.beamTick-=dt;
    const hit=beamHitTest(dt);
    G.beams=makeBeams(hit);
    if(k.beamTick<=0){k.beamTick=.09;
      if(selKaiju==='ghidorah')SFX.zap();else noise(.12,.10,'bandpass',700,1800);
      addShake(1.2);}
    burst(hit.ex,84,hit.ey,Math.round(7*(cfg.beamScale||1)),[cfg.beamColor,'#ffffff','#ffb74d','#ff7043'],300,.65,240);
    fireP(hit.ex,70,hit.ey,Math.round(4*(cfg.beamScale||1)));
  }else{
    G.beams=[];k.en=Math.min(100,k.en+17*dt);G.missileT=0;
  }
  // waves & spawning
  if(!G.over){
    G.waveT-=dt;
    if(G.waveT<=0){G.wave++;G.waveT=30;intensity=1+G.wave*.35;
      showBanner('⚔️ WAVE '+G.wave+' — more army!');SFX.alarm();}
    G.spawnT-=dt;
    const cap=3+G.wave*2;
    if(G.spawnT<=0&&G.enemies.filter(e=>!e.dead).length<cap){
      G.spawnT=Math.max(1.1,3.4-G.wave*.35);
      if(Math.random()<.34+G.wave*.03)spawnHeli();else spawnTank();
    }
    G.jetT-=dt;
    if(G.jetT<=0){G.jetT=Math.max(6,13-G.wave*1.2);spawnJet();
      if(G.wave>=3&&Math.random()<.5)setTimeout(()=>{if(G&&G.state==='playing'&&!G.over)spawnJet();},900);}
  }
  // enemies
  for(const e of G.enemies){
    if(e.dead)continue;
    e.stun=Math.max(0,e.stun-dt);
    const dx=k.x-e.x,dy=k.y-e.y,d=Math.hypot(dx,dy)||1;
    e.dirX=dx/d;e.dirY=dy/d;
    if(e.ag){updateAntiGrav(e,dt);continue;}
    if(e.kind==='tank'){
      if(e.stun<=0&&d>310){e.x+=dx/d*76*dt;e.y+=dy/d*76*dt;}
      else if(e.stun<=0&&d<215){e.x-=dx/d*42*dt;e.y-=dy/d*42*dt;}
      e.fireT-=dt;
      if(e.fireT<=0&&e.stun<=0&&d<580&&!k.dead&&!G.over){
        e.fireT=rnd(1.7,2.7)-Math.min(.7,G.wave*.08);
        const p={x:e.x+dx/d*44,h:52,y:e.y+dy/d*44,vx:dx/d*460,vh:64,vy:dy/d*460,
          kind:'shell',friendly:false,dmg:11,t:0};
        buildProjectileMesh(p);G.projs.push(p);
        SFX.shoot();burst(p.x,p.h,p.y,4,['#ffd54f','#ffffff'],130,.3,60);
      }
    }else if(e.kind==='heli'){
      e.orbit+=dt*.55;
      if(e.stun<=0){
        const tx=k.x+Math.cos(e.orbit)*340,ty=k.y+Math.sin(e.orbit)*250;
        e.x+=(tx-e.x)*Math.min(1,dt*1.4);e.y+=(ty-e.y)*Math.min(1,dt*1.4);
        e.alt=205+Math.sin(G.time*2.4+e.seed)*14;
      }else e.alt=Math.max(120,e.alt-40*dt);
      e.fireT-=dt;
      if(e.fireT<=0&&e.stun<=0&&d<640&&!k.dead&&!G.over){
        e.fireT=rnd(2.2,3.4);
        const p={x:e.x,h:e.alt-16,y:e.y,vx:dx/d*260,vh:-30,vy:dy/d*260,
          kind:'missile',friendly:false,dmg:15,t:0,home:true};
        buildProjectileMesh(p);G.projs.push(p);
        SFX.missile();
      }
    }else if(e.kind==='jet'){
      e.x+=e.vx*dt;
      if(e.stun>0){e.alt-=130*dt;if(e.alt<26){damageEnemy(e,999);continue;}}
      e.dirX=e.vx>0?1:-1;e.dirY=0;
      e.fireT-=dt;
      if(e.fireT<=0&&Math.abs(e.x-k.x)<310&&e.dropped<2&&!k.dead&&!G.over){
        e.fireT=.45;e.dropped++;
        const p={x:e.x,h:e.alt-18,y:e.y,vx:e.vx*.34,vh:-10,vy:0,
          kind:'bomb',friendly:false,dmg:20,t:0};
        buildProjectileMesh(p);G.projs.push(p);
        SFX.missile();
      }
      if(e.x<k.x-1300||e.x>k.x+1300){e.dead=true;
        if(e.model){scene.remove(e.model.group);e.model=null;}}
    }
  }
  G.enemies=G.enemies.filter(e=>!e.dead);
  // projectiles
  for(const p of G.projs){
    p.t+=dt;
    if(p.kind==='missile'&&p.friendly){
      if(p.delay>0){p.delay-=dt;continue;}
      if(p.mesh)p.mesh.visible=true;
      let tx,ty,th;
      if(p.target&&!p.target.dead){tx=p.target.x;ty=p.target.y;th=(p.target.alt||36)+14;}
      else if(p.targetB&&p.targetB.alive){tx=p.targetB.x;ty=p.targetB.y;th=p.targetB.h*.55;}
      else{ /* target already gone: re-aim at the nearest enemy or building */
        let best=null,bd=1e12;
        for(const e of G.enemies)if(!e.dead){const d=dist2(e.x,e.y,p.x,p.y);if(d<bd){bd=d;best=e;}}
        if(best){p.target=best;tx=best.x;ty=best.y;th=(best.alt||36)+14;}
        else{tx=p.x+p.vx;ty=p.y+p.vy;th=Math.max(30,p.h+p.vh);}
      }
      const dx=tx-p.x,dy=ty-p.y,dh=th-p.h,d=Math.hypot(dx,dy,dh)||1;
      if(p.t>.3){ /* auto-aim: steer velocity onto the target (never orbits it) */
        const blend=1-Math.exp(-dt*3.4),sp=700;
        p.vx+=(dx/d*sp-p.vx)*blend;
        p.vy+=(dy/d*sp-p.vy)*blend;
        p.vh+=(dh/d*sp-p.vh)*blend;
      }
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.h+=p.vh*dt;   /* <-- missiles actually fly now */
      spawnP(p.x,p.h,p.y,rnd(-16,16),rnd(-10,22),rnd(-16,16),.6,'#e8e8e8',-16,true);
      fireP(p.x,p.h,p.y,1);
      if(p.t>.22&&d<64){
        p.t=99;
        explodeAt(p.x,p.h,p.y,1.15);
        scheduleBoom(.16,p.x+rnd(-36,36),Math.max(24,p.h-30),p.y+rnd(-36,36),.7);
        SFX.boom(false);addShake(5);
        for(const e of G.enemies)if(!e.dead&&dist2(e.x,e.y,p.x,p.y)<128*128&&Math.abs((e.alt||36)-p.h)<150)
          damageEnemy(e,p.dmg);
        for(const b of G.buildings)if(b.alive&&dist2(b.x,b.y,p.x,p.y)<138*138)
          damageBuilding(b,58,p.x,p.h,p.y);
      }
    }else if(p.kind==='missile'&&p.home&&!k.dead){
      const dx=k.x-p.x,dy=k.y-p.y,dh=104-p.h,d=Math.hypot(dx,dy,dh)||1;
      p.vx+=dx/d*560*dt;p.vy+=dy/d*560*dt;p.vh+=dh/d*560*dt;
      const sp=Math.hypot(p.vx,p.vy,p.vh),max=430;
      if(sp>max){p.vx*=max/sp;p.vy*=max/sp;p.vh*=max/sp;}
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.h+=p.vh*dt;
      if(Math.random()<.75)spawnP(p.x,p.h,p.y,0,6,0,.45,'#ffc8b4',-10,true);
      if(dist2(p.x,p.y,k.x,k.y)<56*56&&Math.abs(p.h-104)<74){
        p.t=99;hurtKaiju(p.dmg);burst(p.x,p.h,p.y,18,['#ff7043','#ffd54f'],270,.7,200);
        SFX.boom(false);addShake(6);}
    }else{
      if(p.kind==='bomb')p.vh-=560*dt;
      else if(p.kind==='shell')p.vh-=120*dt;
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.h+=p.vh*dt;
      if(!k.dead&&dist2(p.x,p.y,k.x,k.y)<54*54&&p.h>26&&p.h<196){
        p.t=99;hurtKaiju(p.dmg);burst(p.x,p.h,p.y,14,['#ff7043','#ffd54f'],230,.6,160);
        SFX.hit();addShake(4);
      }else if(p.h<=4){
        p.t=99;
        burst(p.x,14,p.y,p.kind==='bomb'?44:16,['#ff7043','#8d6e63','#ffd54f'],350,1.1,320);
        if(p.kind==='bomb')explodeAt(p.x,26,p.y,.95);
        fireP(p.x,20,p.y,p.kind==='bomb'?24:8);
        dust(p.x,p.y,10,true,10);
        if(p.kind==='bomb'){SFX.boom(false);
          if(dist2(p.x,p.y,k.x,k.y)<118*118)hurtKaiju(12);}
      }
    }
    if(p.mesh){
      p.mesh.position.set(p.x-WORLD.w/2,p.h,p.y-WORLD.h/2);
      _v1.set(p.x+p.vx-WORLD.w/2,p.h+p.vh,p.y+p.vy-WORLD.h/2);
      p.mesh.lookAt(_v1);
      if(p.flame){const s=.85+Math.random()*.4;p.flame.scale.set(s,1,s);}
      if(p.t>7){scene.remove(p.mesh);p.mesh=null;}
    }
  }
  G.projs=G.projs.filter(p=>p.t<7);
  // building fires + collapse anim + label fade
  for(const b of G.buildings){
    if(b.shakeT>0)b.shakeT-=dt;
    if(b.alive&&b.fire>0){
      b.fire=Math.max(0,b.fire-dt*.06);
      if(Math.random()<dt*13)fireP(b.x,b.h*rnd(.55,.9),b.y,2);
      if(Math.random()<dt*4)spawnP(b.x+rnd(-26,26),b.h*.92,b.y+rnd(-26,26),rnd(-18,18),rnd(52,98),rnd(-18,18),rnd(1.2,2.1),'#6e625a',-26,true);
    }
    if(!b.alive&&b.burnT>0){
      b.burnT-=dt;
      if(Math.random()<dt*9)fireP(b.x+rnd(-30,30),30,b.y+rnd(-30,30),2);
      if(Math.random()<dt*3.5)spawnP(b.x+rnd(-30,30),44,b.y+rnd(-30,30),rnd(-16,16),rnd(48,90),rnd(-16,16),rnd(1.2,2),'#5d534c',-24,true);
    }
    if(!b.alive&&b.deadT>0&&b.deadT<1){
      b.deadT=Math.min(1,b.deadT+dt*1.5);
      const u=b.deadT,e=1-Math.pow(1-u,2);
      if(b.group){
        b.group.scale.y=Math.max(.09,1-e*.92);
        b.group.rotation.z=b.tilt*3.2*e;
        b.group.rotation.x=b.tilt*2.1*e;
      }
      if(Math.random()<dt*16)dust(b.x,b.y,2,false,20);
    }
    if(b.label&&b.alive){
      const d=Math.hypot(b.x-k.x,b.y-k.y);
      b.label.material.opacity=clamp(1.25-d/1150,0,1);
      b.label.visible=b.label.material.opacity>.03;
    }
  }
  // delayed secondary explosions
  for(let i=G.pendingBooms.length-1;i>=0;i--){
    const pb=G.pendingBooms[i];pb.t-=dt;
    if(pb.t<=0){explodeAt(pb.x,pb.h,pb.z,pb.scale);SFX.boom(pb.scale>1.2);addShake(5*pb.scale);
      G.pendingBooms.splice(i,1);}
  }
  // win confetti
  if(G.over&&!k.dead){
    G.confettiT-=dt;
    if(G.confettiT<=0){G.confettiT=.4;
      burst(k.x+rnd(-260,260),rnd(240,380),k.y+rnd(-260,260),36,
        ['#ffd23f','#ff5d7a','#4dd8ff','#69f0ae','#ce93d8'],300,1.6,60);}
  }
  G.shake=Math.max(0,G.shake-dt*48);
  updateHUD();
}
function updateHUD(){
  const k=G.kaiju;
  document.getElementById('hpfill').style.width=(k.hp/k.maxhp*100)+'%';
  document.getElementById('hpfill').style.background=k.hp/k.maxhp<.28?'linear-gradient(90deg,#ff5252,#d50000)':'linear-gradient(90deg,#69f0ae,#00c853)';
  document.getElementById('hptext').textContent=Math.ceil(k.hp);
  document.getElementById('enfill').style.width=k.en+'%';
  document.getElementById('scoretext').textContent=G.score.toLocaleString();
  document.getElementById('destext').textContent='🏙️ '+Math.round(destruction()*100)+'% / 80% smashed · Wave '+G.wave;
  document.querySelector('#btnStomp .cd').style.height=(k.stompCd/.85*100)+'%';
  document.querySelector('#btnRoar .cd').style.height=(k.roarCd/KAIJU[selKaiju].specialCd*100)+'%';
  document.querySelector('#btnBeam .cd').style.height=(100-k.en)+'%';
  const hurt=k.hurtT>0||(k.hp/k.maxhp<.22&&!k.dead);
  document.getElementById('vignette').style.background=hurt
    ?'radial-gradient(ellipse at center,transparent 52%,rgba(255,30,30,'+(k.hurtT>0?.44:.3+Math.sin(G.time*5)*.1)+') 100%)'
    :'radial-gradient(ellipse at center,transparent 58%,rgba(255,30,30,0) 100%)';
}

/* ============ SYNC + RENDER ============ */
function syncScene(dt){
  const t=sceneT;
  explosionLight.intensity*=Math.exp(-dt*6.5);
  for(const fn of sceneAnims)fn(t,dt);
  if(G&&(G.state==='playing'||G.state==='over')){
    const k=G.kaiju;
    kaijuModel.group.position.set(k.x-WORLD.w/2,0,k.y-WORLD.h/2);
    kaijuModel.group.rotation.y=k.heading;
    kaijuModel.group.rotation.x=k.dead?-k.fallT*1.32:0;
    animateKaiju(kaijuModel,t,k.moving,k.walk,
      {beamOn:k.beamOn,roarT:k.roarT,stompT:k.stompT,happy:G.over&&!k.dead});
    for(const b of G.buildings){
      if(b.alive&&b.group){
        const wob=b.shakeT>0?Math.sin(t*46+b.seed)*.014*(b.shakeT/.3):0;
        b.group.rotation.z=b.tilt+wob;
        b.group.rotation.x=wob*.7;
      }
    }
    for(const e of G.enemies){
      if(!e.model)continue;
      const g=e.model.group;
      const bob=e.kind==='heli'?Math.sin(t*3.4+e.seed)*6:0;
      g.position.set(e.x-WORLD.w/2,(e.alt||0)+bob,e.y-WORLD.h/2);
      g.rotation.y=Math.atan2(e.dirX,e.dirY)+(e.spinA||0);
      g.rotation.z=e.ag?Math.sin(t*11+e.seed)*.35:(e.stun>0?Math.sin(t*9+e.seed)*.16:0);
      if(e.model.rotor)e.model.rotor.rotation.y=t*34+e.seed;
      if(e.model.tailRotor)e.model.tailRotor.rotation.x=t*40;
      if(e.model.flame){const s=.85+Math.sin(t*30+e.seed)*.3;e.model.flame.scale.set(s,1.15,s);}
      const frac=clamp(e.hp/e.maxhp,0,1);
      e.model.hpFg.scale.x=49*frac;
      e.model.hpFg.material.color.set(frac>.4?0x69f0ae:0xff5252);
      e.model.stunSp.visible=e.stun>0;
      if(e.stun>0)e.model.stunSp.position.y=e.model.hpY+26+Math.sin(t*7)*4;
      if(e.model.aura){
        e.model.aura.visible=!!e.ag;
        if(e.ag){
          const pulse=1+Math.sin(t*9+e.seed)*.13;
          e.model.auraGlow.scale.set(168*pulse,168*pulse,1);
          e.model.auraGlow.material.opacity=.62+Math.sin(t*9+e.seed)*.16;
          e.model.auraCore.scale.set(96*(2-pulse),96*(2-pulse),1);
          e.model.auraRings[0].rotation.z=t*3.4+e.seed;
          e.model.auraRings[1].rotation.z=-t*2.5+e.seed;
          const rs=1+Math.sin(t*7+e.seed)*.08;
          e.model.auraRings[0].scale.set(rs,rs,rs);
          e.model.auraRings[1].scale.set(2-rs,2-rs,2-rs);
        }
      }
    }
    renderBeams(G.beams,KAIJU[selKaiju],t);
    // camera follow
    const portrait=camera.aspect<.85;
    const dist=portrait?820:640,height=portrait?600:452;
    const fx=Math.sin(camYaw),fz=Math.cos(camYaw);
    _v1.set(k.x-WORLD.w/2-fx*dist,height,k.y-WORLD.h/2-fz*dist);
    camPos.lerp(_v1,Math.min(1,dt*5.2));
    camera.position.copy(camPos);
    if(G.shake>0){
      camera.position.x+=rnd(-G.shake,G.shake)*.55;
      camera.position.y+=rnd(-G.shake,G.shake)*.4;
      camera.position.z+=rnd(-G.shake,G.shake)*.55;
    }
    camera.lookAt(k.x-WORLD.w/2+fx*96,86,k.y-WORLD.h/2+fz*96);
    sun.position.set(k.x-WORLD.w/2+820,1250,k.y-WORLD.h/2+430);
    sun.target.position.set(k.x-WORLD.w/2,0,k.y-WORLD.h/2);
  }else{
    // menu preview: slow orbit around the kaiju in its city
    renderBeams([],KAIJU[selKaiju],t);
    if(previewPos&&kaijuModel){
      kaijuModel.group.position.set(previewPos.x-WORLD.w/2,0,previewPos.y-WORLD.h/2);
      kaijuModel.group.rotation.y=Math.sin(t*.32)*.9+2.4;
      kaijuModel.group.rotation.x=0;
      animateKaiju(kaijuModel,t,false,0,{roarT:(t%7)<.8?.5:0});
      const a=t*.14;
      const portrait=camera.aspect<.85;
      const dist=portrait?760:620;
      camera.position.set(
        previewPos.x-WORLD.w/2+Math.sin(a)*dist,
        portrait?470:360,
        previewPos.y-WORLD.h/2+Math.cos(a)*dist);
      camera.lookAt(previewPos.x-WORLD.w/2,104,previewPos.y-WORLD.h/2);
      sun.position.set(previewPos.x-WORLD.w/2+820,1250,previewPos.y-WORLD.h/2+430);
      sun.target.position.set(previewPos.x-WORLD.w/2,0,previewPos.y-WORLD.h/2);
    }
  }
  updateParticles(dt);
  updateFloaters(dt);
  updateRings(dt);
  renderer.render(scene,camera);
}
