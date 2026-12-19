/* Kaiju Rampage 3D v1.4.0 — update.js: per-frame update + scene sync */
"use strict";
/* ============ UPDATE ============ */
function tickActor(a,dt){
  a.dirX=Math.sin(a.heading);a.dirY=Math.cos(a.heading);
  a.stompCd=Math.max(0,a.stompCd-dt);a.roarCd=Math.max(0,a.roarCd-dt);
  a.hurtT=Math.max(0,a.hurtT-dt);a.roarT=Math.max(0,a.roarT-dt);a.stompT=Math.max(0,a.stompT-dt);
  a.stunT=Math.max(0,a.stunT-dt);a.healFx=Math.max(0,a.healFx-dt);
  a.dizzyT=Math.max(0,a.dizzyT-dt);a.fireCd=Math.max(0,a.fireCd-dt);a.guardFxT=Math.max(0,a.guardFxT-dt);
  a.hintCd=Math.max(0,a.hintCd-dt);a.enDelay=Math.max(0,a.enDelay-dt);
  for(const t of['atk','spd','def'])a.buffs[t]=Math.max(0,a.buffs[t]-dt);
  if(a.dead){a.fallT=Math.min(1,a.fallT+dt*.8);a.beamOn=false;a.beams=[];cancelCharge(a,false);a.blastT=0;return;}
  if(a.lift){a.beamOn=false;a.beams=[];a.moving=false;a.jetT=0;a.blastT=0;cancelCharge(a,false);updateLift(a,dt);}
  if(a.jetT>0&&!a.lift)tickJetSpin(a,dt);
  if(a.kx||a.ky){
    a.x=clamp(a.x+a.kx*dt,60,WORLD.w-60);
    a.y=clamp(a.y+a.ky*dt,80,WORLD.h-50);
    const decay=Math.exp(-dt*4.2);a.kx*=decay;a.ky*=decay;
    if(Math.abs(a.kx)<2)a.kx=0;
    if(Math.abs(a.ky)<2)a.ky=0;
  }
  /* crush buildings by walking into them */
  if(a.moving&&!a.lift)for(const b of G.buildings){
    if(!b.alive)continue;b.crushCd-=dt;
    if(Math.abs(b.x-a.x)<b.w*.55+38&&Math.abs(b.y-a.y)<b.d*.6+34&&b.crushCd<=0){
      b.crushCd=.28;damageBuilding(b,36,a.x,b.h*.35,a.y,a);
      if(a.isPlayer){addShake(3.5);SFX.crumble();}
      dust(b.x,b.y,4,false,14);
    }
  }
  /* charged beam: charge builds in tickCharge, release fires one
     blast (blastT) that spends the energy; energy refills ~7s */
  const cfg=cfgOf(a);
  tickCharge(a,dt);
  if(a.blastT>0&&!a.lift&&a.stunT<=0&&!G.over){
    a.blastT-=dt;a.beamOn=true;
    a.beamTick-=dt;
    const hit=beamHitTest(a,dt);
    a.beams=makeBeams(a,hit);
    if(a.beamTick<=0){a.beamTick=.09;
      if(nearPlayer(a))SFX.beamLoop(a.kind);
      if(a.isPlayer)addShake(.8+a.blastPow*2.2);}
    burst(hit.ex,84,hit.ey,Math.round((6+a.blastPow*13)*(cfg.beamScale||1)),
      [cfg.beamColor,'#ffffff','#ffb74d','#ff7043'],300+a.blastPow*240,.65,240);
    fireP(hit.ex,70,hit.ey,Math.round((3+a.blastPow*7)*(cfg.beamScale||1)));
    if(a.blastT<=0){
      a.blastT=0;a.beamOn=false;a.beams=[];
      if(a.blastPow>=.67){explodeAt(hit.ex,80,hit.ey,.8+a.blastPow*.9);
        spawnRing(hit.ex,4,hit.ey,190+a.blastPow*190,cfg.beamColor,false);}
      a.blastPow=0;
    }
  }else{
    if(a.blastT>0)a.blastT=0;
    a.beamOn=false;a.beams=[];
  }
  if(!a.charging&&a.blastT<=0&&a.enDelay<=0)
    a.en=Math.min(100,a.en+15*dt);
}
function update(dt){
  if(G.mp&&!G.mpHost){guestUpdate(dt);return;} /* guests render the host's world */
  const k=G.kaiju,cfg=KAIJU[selKaiju];G.time+=dt;
  if(keys['q'])camYaw+=dt*1.9;
  if(keys['e'])camYaw-=dt*1.9;
  /* Battle Royale clock */
  if(G.mode==='royale'&&!G.over){
    G.timeLeft-=dt;
    const sec=Math.ceil(G.timeLeft);
    if(sec<=10&&sec>0&&sec!==G.lastTickSec){G.lastTickSec=sec;SFX.tick();}
    if(G.timeLeft<=0){
      G.timeLeft=0;
      const ranked=allActors().slice().sort((x,y)=>
        (y.score-x.score)||((y.hp/y.maxhp)-(x.hp/x.maxhp)));
      const top=ranked[0],tied=ranked[1]&&Math.round(ranked[1].score)===Math.round(top.score)&&
        Math.abs(ranked[1].hp/ranked[1].maxhp-top.hp/top.maxhp)<.001;
      if(G.mp){if(typeof netEndGame==='function')netEndGame(tied?-1:top.slot,'time');}
      else if(tied)endBattle(false,'⏱ TIME UP — DRAW!','Nobody could split them! Final scores:');
      else endBattle(top.isPlayer,'⏱ TIME UP!',
        (top.isPlayer?'You win':cfgOf(top).name+' wins')+' with '+Math.round(top.score).toLocaleString()+' points! Final scores:');
    }
  }
  // camera-relative movement
  let mx=0,my=0;
  if(keys['a']||keys['arrowleft'])mx-=1;
  if(keys['d']||keys['arrowright'])mx+=1;
  if(keys['w']||keys['arrowup'])my-=1;
  if(keys['s']||keys['arrowdown'])my+=1;
  if(joy.active&&(joy.dx||joy.dy)){mx=joy.dx;my=joy.dy;}
  if(k.jetT>0&&Math.hypot(mx,my)<=.1){ /* jet spin keeps flying forward */
    mx=Math.sin(camYaw-k.heading);my=-Math.cos(camYaw-k.heading);
  }
  const mm=Math.hypot(mx,my);
  k.moving=mm>.1&&!k.dead&&!G.over&&k.stunT<=0&&!k.lift;
  if(k.moving){
    mx/=Math.max(1,mm);my/=Math.max(1,mm);
    const fx=Math.sin(camYaw),fz=Math.cos(camYaw);
    const rx=-fz,rz=fx;
    const vx=fx*(-my)+rx*mx,vz=fz*(-my)+rz*mx;
    const targetHeading=Math.atan2(vx,vz);
    k.heading=angLerp(k.heading,targetHeading,dt*(k.jetT>0?4.2:8));
    const sp=(k.jetT>0?465:cfg.speed)*spdMult(k)*(k.charging?.38:(k.blastT>0?.5:1))*Math.min(1,mm);
    k.x=clamp(k.x+vx*sp*dt,60,WORLD.w-60);
    k.y=clamp(k.y+vz*sp*dt,80,WORLD.h-50);
    k.walk+=dt*7.4;
    camYaw=angLerp(camYaw,k.heading,dt*(REDUCED?.5:1.05));
    k.stepT-=dt;
    if(k.stepT<=0){k.stepT=.42;if(k.jetT<=0)SFX.stomp();dust(k.x,k.y,3,false,8);addShake(k.jetT>0?.7:1.6);}
    if(Math.random()<dt*8)dust(k.x+rnd(-30,30),k.y+rnd(-30,30),1,false,8);
  }
  /* player beam: HOLD to charge, release to fire one blast */
  const held=(beamHeld||keys['j'])&&!k.dead&&!G.over&&k.stunT<=0&&!k.lift&&k.jetT<=0;
  if(held&&!k.charging)startCharge(k);
  else if(!held&&k.charging){
    if(k.dead||k.stunT>0||k.lift||k.jetT>0||G.over)cancelCharge(k,false);
    else releaseCharge(k);
  }
  if((k.charging||k.blastT>0)&&G.mode!=='city'){
    const foe=nearestOf(allActors(),k,o=>o!==k&&!o.dead);
    if(foe&&foe.d<680){
      const want=Math.atan2(foe.o.x-k.x,foe.o.y-k.y);
      let diff=(want-k.heading)%(Math.PI*2);
      if(diff>Math.PI)diff-=Math.PI*2;if(diff<-Math.PI)diff+=Math.PI*2;
      if(Math.abs(diff)<.55)k.heading=angLerp(k.heading,want,dt*2.4);
    }
  }
  /* CPU rivals (in multiplayer, only CPU-filled / taken-over slots) */
  for(const cpu of G.cpus)if(cpu.cpuControlled)updateCPU(cpu,dt);
  /* remote human players: host applies their streamed inputs */
  if(G.mp&&G.mpHost)for(const a of G.cpus){
    if(a.cpuControlled||!a.isHuman)continue;
    const inp=a.netIn||{vx:0,vz:0,mag:0,beam:false};
    const acfg=cfgOf(a);
    a.moving=inp.mag>.1&&!a.dead&&!G.over&&a.stunT<=0&&!a.lift;
    if(a.moving){
      const targetHeading=Math.atan2(inp.vx,inp.vz);
      a.heading=angLerp(a.heading,targetHeading,dt*(a.jetT>0?4.2:8));
      const sp=(a.jetT>0?465:acfg.speed)*spdMult(a)*(a.charging?.38:(a.blastT>0?.5:1))*Math.min(1,inp.mag);
      a.x=clamp(a.x+inp.vx*sp*dt,60,WORLD.w-60);
      a.y=clamp(a.y+inp.vz*sp*dt,80,WORLD.h-50);
      a.walk+=dt*7.4;
      a.stepT-=dt;
      if(a.stepT<=0){a.stepT=.42;if(a.jetT<=0&&Math.hypot(a.x-k.x,a.y-k.y)<760)SFX.stomp();
        dust(a.x,a.y,3,false,8);}
    }else if(a.jetT>0&&!a.dead&&!a.lift){
      /* jet spin keeps flying forward, same as the local player */
      const sp=465*spdMult(a);
      a.x=clamp(a.x+Math.sin(a.heading)*sp*dt,60,WORLD.w-60);
      a.y=clamp(a.y+Math.cos(a.heading)*sp*dt,80,WORLD.h-50);
      a.walk+=dt*7.4;a.moving=true;
    }
    const held=inp.beam&&!a.dead&&!G.over&&a.stunT<=0&&!a.lift&&a.jetT<=0;
    if(held&&!a.charging)startCharge(a);
    else if(!held&&a.charging){
      if(a.dead||a.stunT>0||a.lift||a.jetT>0||G.over)cancelCharge(a,false);
      else releaseCharge(a);
    }
    if((a.charging||a.blastT>0)){
      const foe=nearestOf(allActors(),a,o=>o!==a&&!o.dead);
      if(foe&&foe.d<680){
        const want=Math.atan2(foe.o.x-a.x,foe.o.y-a.y);
        let diff=(want-a.heading)%(Math.PI*2);
        if(diff>Math.PI)diff-=Math.PI*2;if(diff<-Math.PI)diff+=Math.PI*2;
        if(Math.abs(diff)<.55)a.heading=angLerp(a.heading,want,dt*2.4);
      }
    }
  }
  /* kaiju bump into each other, not through each other */
  const actors=allActors();
  for(let i=0;i<actors.length;i++)for(let j=i+1;j<actors.length;j++){
    const A=actors[i],B=actors[j];
    if(A.dead||B.dead)continue;
    const dx=B.x-A.x,dy=B.y-A.y,d=Math.hypot(dx,dy);
    if(d>0&&d<118){
      const push=(118-d)/2,ux=dx/d,uy=dy/d;
      A.x=clamp(A.x-ux*push,60,WORLD.w-60);A.y=clamp(A.y-uy*push,80,WORLD.h-50);
      B.x=clamp(B.x+ux*push,60,WORLD.w-60);B.y=clamp(B.y+uy*push,80,WORLD.h-50);
    }
  }
  for(const a of actors)tickActor(a,dt);
  G.beams=[];
  for(const a of actors)for(const bm of a.beams)G.beams.push(bm);
  updateRelics(dt);
  updateBurnPatches(dt);
  // waves & spawning (army attacks every kaiju)
  if(!G.over){
    G.waveT-=dt;
    if(G.waveT<=0){G.wave++;G.waveT=30;intensity=1+G.wave*.35;
      showBanner('⚔️ WAVE '+G.wave+' — more army!');SFX.alarm();}
    G.spawnT-=dt;
    const cap=3+G.wave*2+(G.mode==='city'?0:2);
    if(G.spawnT<=0&&G.enemies.filter(e=>!e.dead).length<cap){
      G.spawnT=Math.max(1.1,3.4-G.wave*.35);
      if(Math.random()<.34+G.wave*.03)spawnHeli();else spawnTank();
    }
    G.jetT-=dt;
    if(G.jetT<=0){G.jetT=Math.max(6,13-G.wave*1.2);spawnJet();
      if(G.wave>=3&&Math.random()<.5)setTimeout(()=>{if(G&&G.state==='playing'&&!G.over)spawnJet();},900);}
  }
  // enemies: each hunts the nearest living kaiju
  for(const e of G.enemies){
    if(e.dead)continue;
    e.stun=Math.max(0,e.stun-dt);
    if(e.ag){updateAntiGrav(e,dt);continue;}
    const near=nearestOf(aliveActors(),e);
    const tgt=near?near.o:k;
    e.target=tgt;
    const dx=tgt.x-e.x,dy=tgt.y-e.y,d=Math.hypot(dx,dy)||1;
    e.dirX=dx/d;e.dirY=dy/d;
    if(e.kind==='tank'){
      if(e.stun<=0&&d>310){e.x+=dx/d*76*dt;e.y+=dy/d*76*dt;}
      else if(e.stun<=0&&d<215){e.x-=dx/d*42*dt;e.y-=dy/d*42*dt;}
      e.fireT-=dt;
      if(e.fireT<=0&&e.stun<=0&&d<580&&!tgt.dead&&!G.over){
        e.fireT=rnd(1.7,2.7)-Math.min(.7,G.wave*.08);
        const p={x:e.x+dx/d*44,h:52,y:e.y+dy/d*44,vx:dx/d*460,vh:64,vy:dy/d*460,
          kind:'shell',friendly:false,dmg:11,t:0,targetActor:tgt};
        buildProjectileMesh(p);G.projs.push(p);
        SFX.shoot();burst(p.x,p.h,p.y,4,['#ffd54f','#ffffff'],130,.3,60);
      }
    }else if(e.kind==='heli'){
      e.orbit+=dt*.55;
      if(e.stun<=0){
        const tx=tgt.x+Math.cos(e.orbit)*340,ty=tgt.y+Math.sin(e.orbit)*250;
        e.x+=(tx-e.x)*Math.min(1,dt*1.4);e.y+=(ty-e.y)*Math.min(1,dt*1.4);
        e.alt=205+Math.sin(G.time*2.4+e.seed)*14;
      }else e.alt=Math.max(120,e.alt-40*dt);
      e.fireT-=dt;
      if(e.fireT<=0&&e.stun<=0&&d<640&&!tgt.dead&&!G.over){
        e.fireT=rnd(2.2,3.4);
        const p={x:e.x,h:e.alt-16,y:e.y,vx:dx/d*260,vh:-30,vy:dy/d*260,
          kind:'missile',friendly:false,dmg:15,t:0,home:true,targetActor:tgt};
        buildProjectileMesh(p);G.projs.push(p);
        SFX.missile();
      }
    }else if(e.kind==='jet'){
      e.x+=e.vx*dt;
      if(e.stun>0){e.alt-=130*dt;if(e.alt<26){damageEnemy(e,999);continue;}}
      e.dirX=e.vx>0?1:-1;e.dirY=0;
      e.fireT-=dt;
      if(e.fireT<=0&&Math.abs(e.x-tgt.x)<310&&e.dropped<2&&!tgt.dead&&!G.over){
        e.fireT=.45;e.dropped++;
        const p={x:e.x,h:e.alt-18,y:e.y,vx:e.vx*.34,vh:-10,vy:0,
          kind:'bomb',friendly:false,dmg:20,t:0,targetActor:tgt};
        buildProjectileMesh(p);G.projs.push(p);
        SFX.missile();
      }
      if(e.x<tgt.x-1300||e.x>tgt.x+1300){e.dead=true;
        if(e.model){scene.remove(e.model.group);e.model=null;}}
    }
  }
  G.enemies=G.enemies.filter(e=>!e.dead);
  // projectiles
  for(const p of G.projs){
    p.t+=dt;
    if(p.kind==='fireball'){
      p.vh-=295*dt; /* slight arc */
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.h+=p.vh*dt;
      fireP(p.x,p.h,p.y,3);
      spawnP(p.x,p.h,p.y,rnd(-24,24),rnd(-6,36),rnd(-24,24),.55,'#8d6e63',-30,true);
      let boom=p.h<=18||p.t>2.6;
      if(!boom)for(const b of G.buildings)
        if(b.alive&&Math.abs(b.x-p.x)<b.w*.55+20&&Math.abs(b.y-p.y)<b.d*.6+20&&p.h<b.h+16){boom=true;break;}
      if(!boom)for(const e of G.enemies)
        if(!e.dead&&dist2(e.x,e.y,p.x,p.y)<66*66&&Math.abs((e.alt||30)-p.h)<120){boom=true;break;}
      if(!boom)for(const o of allActors())
        if(o!==p.owner&&!o.dead&&dist2(o.x,o.y,p.x,p.y)<70*70&&p.h<230+(o.alt||0)){boom=true;break;}
      if(boom){p.t=99;explodeFireball(p);}
    }else if(p.kind==='missile'&&p.friendly){
      if(p.delay>0){p.delay-=dt;continue;}
      if(p.mesh)p.mesh.visible=true;
      let tx,ty,th;
      if(p.targetKaiju&&!p.targetKaiju.dead){tx=p.targetKaiju.x;ty=p.targetKaiju.y;th=110+(p.targetKaiju.alt||0);}
      else if(p.target&&!p.target.dead){tx=p.target.x;ty=p.target.y;th=(p.target.alt||36)+14;}
      else if(p.targetB&&p.targetB.alive){tx=p.targetB.x;ty=p.targetB.y;th=p.targetB.h*.55;}
      else{ /* target already gone: re-aim at the nearest rival, enemy or building */
        const rival=p.owner?nearestOf(allActors().filter(o=>o!==p.owner&&!o.dead),p):null;
        let best=null,bd=1e12;
        for(const e of G.enemies)if(!e.dead){const dd=dist2(e.x,e.y,p.x,p.y);if(dd<bd){bd=dd;best=e;}}
        if(rival&&rival.d<900){p.targetKaiju=rival.o;tx=rival.o.x;ty=rival.o.y;th=110+(rival.o.alt||0);}
        else if(best){p.target=best;tx=best.x;ty=best.y;th=(best.alt||36)+14;}
        else{tx=p.x+p.vx;ty=p.y+p.vy;th=Math.max(30,p.h+p.vh);}
      }
      const dx=tx-p.x,dy=ty-p.y,dh=th-p.h,d=Math.hypot(dx,dy,dh)||1;
      if(p.t>.3){ /* auto-aim: steer velocity onto the target (never orbits it) */
        const blend=1-Math.exp(-dt*3.4),sp=700;
        p.vx+=(dx/d*sp-p.vx)*blend;
        p.vy+=(dy/d*sp-p.vy)*blend;
        p.vh+=(dh/d*sp-p.vh)*blend;
      }
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.h+=p.vh*dt;   /* missiles actually fly */
      spawnP(p.x,p.h,p.y,rnd(-16,16),rnd(-10,22),rnd(-16,16),.6,'#e8e8e8',-16,true);
      fireP(p.x,p.h,p.y,1);
      if(p.t>.22&&d<68){
        p.t=99;
        explodeAt(p.x,p.h,p.y,1.15);
        scheduleBoom(.16,p.x+rnd(-36,36),Math.max(24,p.h-30),p.y+rnd(-36,36),.7);
        SFX.boom(false);shakeNear(p.x,p.y,5);
        for(const e of G.enemies)if(!e.dead&&dist2(e.x,e.y,p.x,p.y)<128*128&&Math.abs((e.alt||36)-p.h)<150)
          damageEnemy(e,p.dmg*(p.owner?atkMult(p.owner):1),p.owner);
        for(const b of G.buildings)if(b.alive&&dist2(b.x,b.y,p.x,p.y)<138*138)
          damageBuilding(b,58,p.x,p.h,p.y,p.owner);
        for(const o of allActors())
          if(o!==p.owner&&!o.dead&&dist2(o.x,o.y,p.x,p.y)<142*142)
            hurtActor(o,30*(p.owner?atkMult(p.owner):1),p.owner);
      }
    }else if(p.kind==='missile'&&p.home){
      const tgt=(p.targetActor&&!p.targetActor.dead)?p.targetActor:null;
      if(tgt){
        const dx=tgt.x-p.x,dy=tgt.y-p.y,dh=(104+(tgt.alt||0))-p.h,d=Math.hypot(dx,dy,dh)||1;
        p.vx+=dx/d*560*dt;p.vy+=dy/d*560*dt;p.vh+=dh/d*560*dt;
        const sp=Math.hypot(p.vx,p.vy,p.vh),max=430;
        if(sp>max){p.vx*=max/sp;p.vy*=max/sp;p.vh*=max/sp;}
      }
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.h+=p.vh*dt;
      if(Math.random()<.75)spawnP(p.x,p.h,p.y,0,6,0,.45,'#ffc8b4',-10,true);
      for(const o of aliveActors()){
        if(dist2(p.x,p.y,o.x,o.y)<56*56&&Math.abs(p.h-(104+(o.alt||0)))<80){
          p.t=99;hurtActor(o,p.dmg,{x:p.x-p.vx*.1,y:p.y-p.vy*.1});burst(p.x,p.h,p.y,18,['#ff7043','#ffd54f'],270,.7,200);
          SFX.boom(false);shakeNear(p.x,p.y,6);break;
        }
      }
      if(p.h<=3)p.t=99;
    }else{
      if(p.kind==='bomb')p.vh-=560*dt;
      else if(p.kind==='shell')p.vh-=120*dt;
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.h+=p.vh*dt;
      let hitActor=null;
      for(const o of aliveActors())
        if(dist2(p.x,p.y,o.x,o.y)<54*54&&p.h>26+(o.alt||0)&&p.h<196+(o.alt||0)){hitActor=o;break;}
      if(hitActor){
        p.t=99;hurtActor(hitActor,p.dmg,{x:p.x-p.vx*.1,y:p.y-p.vy*.1});burst(p.x,p.h,p.y,14,['#ff7043','#ffd54f'],230,.6,160);
        SFX.hit();shakeNear(p.x,p.y,4);
      }else if(p.h<=4){
        p.t=99;
        burst(p.x,14,p.y,p.kind==='bomb'?44:16,['#ff7043','#8d6e63','#ffd54f'],350,1.1,320);
        if(p.kind==='bomb')explodeAt(p.x,26,p.y,.95);
        fireP(p.x,20,p.y,p.kind==='bomb'?24:8);
        dust(p.x,p.y,10,true,10);
        if(p.kind==='bomb'){SFX.boom(false);
          for(const o of aliveActors())
            if(dist2(p.x,p.y,o.x,o.y)<118*118)hurtActor(o,12,{x:p.x,y:p.y});
          /* army bombs chip buildings and landmarks too (no score for anyone) */
          for(const b of G.buildings)
            if(b.alive&&dist2(b.x,b.y,p.x,p.y)<115*115)damageBuilding(b,26,p.x,b.h*.4,p.y,null);
        }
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
  // building fires + collapse anim + landmark respawn + label fade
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
    if(!b.alive&&b.landmark&&G.mode!=='city'&&b.respawnT>0&&!G.over){
      b.respawnT-=dt;
      if(b.respawnT<=0)respawnLandmark(b);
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
  if(G.over&&G.won&&!k.dead){
    G.confettiT-=dt;
    if(G.confettiT<=0){G.confettiT=.4;
      burst(k.x+rnd(-260,260),rnd(240,380),k.y+rnd(-260,260),36,
        ['#ffd23f','#ff5d7a','#4dd8ff','#69f0ae','#ce93d8'],300,1.6,60);}
  }
  G.shake=Math.max(0,G.shake-dt*48);
  updateHUD();
}
function buffText(a){
  const parts=[];
  for(const t of['atk','spd','def'])if(a.buffs[t]>0)parts.push(RELICS[t].icon+Math.ceil(a.buffs[t])+'s');
  if(a.healFx>0)parts.push('💚');
  return parts.length?' '+parts.join(' '):'';
}
function drawPie(cv,actors){
  const g=cv.getContext('2d'),S=cv.width,cx=S/2,cy=S/2,R=S/2-4;
  g.clearRect(0,0,S,S);
  const total=actors.reduce((s,a)=>s+Math.max(0,a.score),0);
  let ang=-Math.PI/2;
  actors.forEach(a=>{
    const frac=total>0?Math.max(0,a.score)/total:1/actors.length;
    const sweep=frac*Math.PI*2;
    g.beginPath();g.moveTo(cx,cy);
    g.arc(cx,cy,R,ang,ang+Math.max(sweep,.001));g.closePath();
    g.fillStyle=cfgOf(a).color;g.globalAlpha=total>0?.95:.4;g.fill();
    g.globalAlpha=1;g.lineWidth=3;g.strokeStyle='rgba(20,12,44,.9)';g.stroke();
    ang+=sweep;
  });
  g.beginPath();g.arc(cx,cy,R*.52,0,7);
  g.fillStyle='#1a1238';g.fill();
  g.lineWidth=3;g.strokeStyle='rgba(255,255,255,.5)';g.stroke();
  const leader=actors.slice().sort((x,y)=>y.score-x.score)[0];
  g.font='900 '+(S*.30)+'px sans-serif';g.textAlign='center';g.textBaseline='middle';
  g.fillText(total>0?cfgOf(leader).emoji:'🏙️',cx,cy+2);
}
function updateHUD(){
  const k=G.kaiju;
  document.getElementById('hpname').textContent=G.mp
    ?(cfgOf(k).emoji+' '+(k.pname||'YOU')+' ⭐Lv'+k.level)
    :(cfgOf(k).emoji+' '+cfgOf(k).name.replace(' GODZILLA','')+(G.mode==='city'?'':' ⭐Lv'+k.level));
  document.getElementById('hpfill').style.width=(k.hp/k.maxhp*100)+'%';
  document.getElementById('hpfill').style.background=k.hp/k.maxhp<.28?'linear-gradient(90deg,#ff5252,#d50000)':'linear-gradient(90deg,#69f0ae,#00c853)';
  document.getElementById('hptext').textContent=Math.ceil(k.hp)+buffText(k);
  { /* beam energy: blue = ready, striped gold = reserved by charge */
    const pow=k.charging?chargePow(k):0;
    const reserved=pow*100;
    const enfill=document.getElementById('enfill');
    enfill.style.width=Math.max(0,k.en-reserved)+'%';
    enfill.classList.toggle('full',k.en>=99.5&&!k.charging);
    const cf=document.getElementById('chargefill');
    cf.style.left=Math.max(0,k.en-reserved)+'%';
    cf.style.width=reserved+'%';
    document.getElementById('chargeLabel').textContent=k.charging
      ?('⚡ '+TIER_LABEL[chargeTier(pow)]+(pow>=Math.min(1,k.chargeStartEn/100)-.001&&pow<.99?' MAX':''))
      :(k.en<BEAM_MIN_COST?'charging…':k.en>=99.5?'FULL!':'');
    const bb=document.getElementById('btnBeam');
    bb.classList.toggle('charging',k.charging);
    bb.classList.toggle('empty',!k.charging&&k.en<BEAM_MIN_COST);
    bb.style.setProperty('--chg',pow);
  }
  if(G.mode==='city'){
    document.getElementById('scoretext').textContent=G.score.toLocaleString();
    document.getElementById('destext').textContent='🏙️ '+Math.round(destruction()*100)+'%/80% · Wave '+G.wave;
  }else if(G.mode==='vs'){
    document.getElementById('scoretext').textContent=Math.round(k.score).toLocaleString();
    document.getElementById('destext').textContent='🏙️ '+k.buildings+' · Wave '+G.wave;
  }
  if(G.cpuBars)G.cpus.forEach((cpu,i)=>{
    const bar=G.cpuBars[i];if(!bar)return;
    bar.name.textContent=G.mp
      ?(cfgOf(cpu).emoji+' '+(cpu.pname||'CPU')+' ⭐Lv'+cpu.level)
      :(cfgOf(cpu).emoji+' '+(G.mode==='vs'?'CPU '+cfgOf(cpu).name+' ⭐Lv'+cpu.level:cfgOf(cpu).name.split(' ')[0]+' ⭐'+cpu.level));
    bar.name.style.color=cfgOf(cpu).color;
    bar.text.textContent=cpu.dead?"💥 KO'd":Math.ceil(cpu.hp)+buffText(cpu);
    const frac=clamp(cpu.hp/cpu.maxhp,0,1);
    bar.fill.style.width=(frac*100)+'%';
    bar.fill.style.background=frac<.28?'linear-gradient(90deg,#ff5252,#d50000)':'linear-gradient(90deg,#ff8a65,#e53935)';
  });
  if(G.mode==='royale'){
    const t=Math.max(0,G.timeLeft);
    const pill=document.getElementById('timerPill');
    pill.textContent='⏱ '+Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
    pill.classList.toggle('urgent',t<=10&&!G.over);
    G.pieT-=1/60;
    if(G.pieT<=0){
      G.pieT=.3;
      drawPie(document.getElementById('pieCanvas'),allActors());
      const leader=allActors().slice().sort((x,y)=>y.score-x.score)[0];
      document.getElementById('pieLegend').innerHTML=allActors().map(a=>
        '<span style="color:'+cfgOf(a).color+'">'+cfgOf(a).emoji+' '+(G.mp?escHtml(a.pname||'CPU')+' ':'')+Math.round(a.score).toLocaleString()+
        (a===leader&&a.score>0?' 👑':'')+(a.dead?' 💥':'')+'</span>').join('<br>');
    }
  }
  document.querySelector('#btnStomp .cd').style.height=(k.stompCd/.85*100)+'%';
  document.querySelector('#btnRoar .cd').style.height=(k.roarCd/KAIJU[selKaiju].specialCd*100)+'%';
  document.querySelector('#btnBeam .cd').style.height=(100-Math.max(0,k.en-(k.charging?chargePow(k)*100:0)))+'%';
  const hurt=k.hurtT>0||(k.hp/k.maxhp<.22&&!k.dead);
  document.getElementById('vignette').style.background=hurt
    ?'radial-gradient(ellipse at center,transparent 52%,rgba(255,30,30,'+(k.hurtT>0?.44:.3+Math.sin(G.time*5)*.1)+') 100%)'
    :'radial-gradient(ellipse at center,transparent 58%,rgba(255,30,30,0) 100%)';
}

/* ============ SYNC + RENDER ============ */
function syncActor(a,t){
  if(!a.model)return;
  const g=a.model.group;
  g.position.set(a.x-WORLD.w/2,a.alt||0,a.y-WORLD.h/2);
  g.rotation.y=a.heading+(a.lift?t*6.5:0);
  g.rotation.x=a.dead?-a.fallT*1.32:(a.lift?Math.sin(t*9)*.22:0);
  const s=cfgOf(a).scale*(1+Math.min(a.level,10)*.015);
  g.scale.setScalar(s);
  const tuck=a.kind==='gamera'&&a.jetT>0
    ?clamp(Math.min((3-a.jetT)/.28,a.jetT/.38),0,1):0;
  animateKaiju(a.model,t,a.moving&&!a.lift,a.walk,
    {beamOn:a.beamOn,roarT:a.roarT,stompT:a.stompT,happy:G.over&&G.won&&a.isPlayer,
     tuck:tuck,spinAngle:a.jetAngle||0,dizzy:a.dizzyT>0,
     charge:a.charging?chargePow(a):(a.blastT>0?a.blastPow*.6:0)});
  updateAura(a,t);
  updateChargeFx(a,t);
}
function syncScene(dt){
  const t=sceneT;
  explosionLight.intensity*=Math.exp(-dt*6.5);
  for(const fn of sceneAnims)fn(t,dt);
  if(G&&(G.state==='playing'||G.state==='over')){
    const k=G.kaiju;
    syncActor(k,t);
    for(const cpu of G.cpus)syncActor(cpu,t);
    for(const relic of G.relics){
      const bob=Math.sin(t*3.4+relic.x)*9;
      relic.crystal.position.y=86+bob;
      relic.crystal.rotation.y=t*2.6;
      relic.crystal.rotation.x=Math.sin(t*2)*.35;
      relic.glow.position.y=86+bob;
      const pulse=1+Math.sin(t*5)*.14;
      relic.glow.scale.set(230*pulse,230*pulse,1);
      relic.icon.position.y=172+Math.sin(t*3.4+relic.x+1)*7;
      relic.ring.scale.setScalar(1+Math.sin(t*4)*.12);
      const blink=relic.life-relic.t<5?(Math.sin(t*14)>0?1:.25):1;
      relic.group.visible=blink>.5;
    }
    for(const b of G.buildings){
      if(b.alive&&b.group){
        const wob=b.shakeT>0?Math.sin(t*46+b.seed)*.014*(b.shakeT/.3):0;
        b.group.rotation.z=b.tilt+wob;
        b.group.rotation.x=wob*.7;
      }
      if(b.landmark&&b.hpBar){
        const show=G.mode!=='city'&&b.alive;
        b.hpBar.visible=show;
        if(show){
          const frac=clamp(b.hp/b.maxhp,0,1);
          b.hpBarFg.scale.x=Math.max(1,164*frac);
          b.hpBarFg.position.x=-82*(1-frac);
          b.hpBarFg.material.color.set(frac>.5?0x69f0ae:frac>.25?0xffd54f:0xff5252);
        }
      }
      if(b.landmark&&b.timerSp){
        const show=G.mode!=='city'&&!b.alive&&b.respawnT>0;
        b.timerSp.visible=show;
        if(show){
          const sec=Math.ceil(b.respawnT);
          if(sec!==b.timerShown){
            b.timerShown=sec;
            const g=b.timerCanvas.getContext('2d');
            g.clearRect(0,0,320,96);
            g.fillStyle='rgba(20,12,44,.82)';
            g.beginPath();g.roundRect(30,12,260,72,36);g.fill();
            g.strokeStyle='#ffd23f';g.lineWidth=5;
            g.beginPath();g.roundRect(30,12,260,72,36);g.stroke();
            g.font='900 42px sans-serif';g.textAlign='center';g.textBaseline='middle';
            g.fillStyle='#ffe082';g.fillText('⭐ back in '+sec+'s',160,50);
            b.timerSp.material.map.needsUpdate=true;
          }
        }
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
    renderBeams(G.beams,t);
    // camera follow
    const portrait=camera.aspect<.85;
    const dist=portrait?820:640,height=portrait?600:452;
    const fx=Math.sin(camYaw),fz=Math.cos(camYaw);
    _v1.set(k.x-WORLD.w/2-fx*dist,height+(k.alt||0)*.45,k.y-WORLD.h/2-fz*dist);
    camPos.lerp(_v1,Math.min(1,dt*5.2));
    camera.position.copy(camPos);
    if(G.shake>0){
      camera.position.x+=rnd(-G.shake,G.shake)*.55;
      camera.position.y+=rnd(-G.shake,G.shake)*.4;
      camera.position.z+=rnd(-G.shake,G.shake)*.55;
    }
    camera.lookAt(k.x-WORLD.w/2+fx*96,86+(k.alt||0)*.6,k.y-WORLD.h/2+fz*96);
    sun.position.set(k.x-WORLD.w/2+820,1250,k.y-WORLD.h/2+430);
    sun.target.position.set(k.x-WORLD.w/2,0,k.y-WORLD.h/2);
  }else{
    // menu preview: slow orbit around the kaiju in its city
    renderBeams([],t);
    if(kaijuModel&&kaijuModel._aura)kaijuModel._aura.visible=false;
    if(previewPos&&kaijuModel){
      kaijuModel.group.position.set(previewPos.x-WORLD.w/2,0,previewPos.y-WORLD.h/2);
      kaijuModel.group.rotation.y=Math.sin(t*.32)*.9+2.4;
      kaijuModel.group.rotation.x=0;
      kaijuModel.group.scale.setScalar(KAIJU[selKaiju].scale);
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
