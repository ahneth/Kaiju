/* Kaiju Rampage 3D v1.6.2 — update.js: per-frame update + scene sync */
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
  if(a.dead){a.fallT=Math.min(1,a.fallT+dt/2.8); /* slow dramatic collapse */a.beamOn=false;a.beams=[];cancelCharge(a,false);a.blastT=0;return;}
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
  if(a.moving&&!a.lift&&(!cineActive()||cineWinner(a)))for(const b of G.buildings){
    if(!b.alive)continue;b.crushCd-=dt;
    if(Math.abs(b.x-a.x)<b.w*.55+38&&Math.abs(b.y-a.y)<b.d*.6+34&&b.crushCd<=0){
      b.crushCd=.28;damageBuilding(b,36,a.x,b.h*.35,a.y,a);
      if(a.isPlayer||cineWinner(a)){addShake(3.5);SFX.crumble();}
      dust(b.x,b.y,4,false,14);
    }
  }
  /* charged beam: charge builds in tickCharge, release fires one
     blast (blastT) that spends the energy; energy refills ~7s */
  const cfg=cfgOf(a);
  tickCharge(a,dt);
  if(a.blastT>0&&!a.lift&&a.stunT<=0&&(!G.over||cineWinner(a))){
    a.blastT-=dt;a.beamOn=true;
    a.beamTick-=dt;
    const hit=beamHitTest(a,dt);
    a.beams=makeBeams(a,hit);
    if(a.beamTick<=0){a.beamTick=.09;
      if(nearPlayer(a)||cineWinner(a))SFX.beamLoop(a.kind);
      if(a.isPlayer||cineWinner(a))addShake(.8+a.blastPow*2.2);}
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
  const cine=cineActive();
  if(cine)updateCinematic(dt);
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
      else if(tied)endBattle(false,'⏱ TIME UP — DRAW!','Nobody could split them! Final scores:',top,true);
      else endBattle(top.isPlayer,'⏱ TIME UP!',
        (top.isPlayer?'You win':cfgOf(top).name+' wins')+' with '+Math.round(top.score).toLocaleString()+' points! Final scores:',top);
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
  if(!cine)k.moving=mm>.1&&!k.dead&&!G.over&&k.stunT<=0&&!k.lift;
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
  if(!cine&&held&&!k.charging)startCharge(k);
  else if(!cine&&!held&&k.charging){
    if(k.dead||k.stunT>0||k.lift||k.jetT>0||G.over)cancelCharge(k,false);
    else releaseCharge(k);
  }
  if(!cine&&(k.charging||k.blastT>0)&&G.mode!=='city'){
    const foe=nearestOf(allActors(),k,o=>o!==k&&!o.dead);
    if(foe&&foe.d<680){
      const want=Math.atan2(foe.o.x-k.x,foe.o.y-k.y);
      let diff=(want-k.heading)%(Math.PI*2);
      if(diff>Math.PI)diff-=Math.PI*2;if(diff<-Math.PI)diff+=Math.PI*2;
      if(Math.abs(diff)<.55)k.heading=angLerp(k.heading,want,dt*2.4);
    }
  }
  /* CPU rivals (in multiplayer, only CPU-filled / taken-over slots) */
  if(!cine)for(const cpu of G.cpus)if(cpu.cpuControlled)updateCPU(cpu,dt);
  /* remote human players: host applies their streamed inputs */
  if(!cine&&G.mp&&G.mpHost)for(const a of G.cpus){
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
  if(!cine)for(let i=0;i<actors.length;i++)for(let j=i+1;j<actors.length;j++){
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
  if(!cine)updateRelics(dt);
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
    if(cine){cineFleeEnemy(e,dt);continue;}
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
      if(!boom&&!cine)for(const o of allActors())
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
        const rival=(!cine&&p.owner)?nearestOf(allActors().filter(o=>o!==p.owner&&!o.dead),p):null;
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
        if(!cine)for(const o of allActors())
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
        b.group.scale.y=Math.max(.09,1-e*.92)*(b.scale||1);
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
  if(G.over&&G.won&&!k.dead&&!cine){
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
      ?(cfgOf(cpu).emoji+' '+(cpu.pname||'CPU')+' ⭐'+cpu.level)
      :(cfgOf(cpu).emoji+' '+(G.mode==='vs'?'CPU '+cfgOf(cpu).name+' ⭐'+cpu.level:cfgOf(cpu).name.split(' ')[0]+' ⭐'+cpu.level));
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
        '<span style="color:'+cfgOf(a).color+'">'+cfgOf(a).emoji+' '+(G.mp?escHtml((a.pname||'CPU').length>11?(a.pname||'CPU').slice(0,10)+'…':(a.pname||'CPU'))+' ':'')+Math.round(a.score).toLocaleString()+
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


/* ============ v1.6.2 END-OF-BATTLE CINEMATIC ============
   Winner view: slow orbit/push-in while the winning kaiju roars,
   stomps, charges a beam/fireball, fires its special and roars again,
   really collapsing the buildings around it. Loser view: the local
   kaiju sways, knees buckle and it falls slowly (dust burst, X eyes,
   dizzy stars, weak breathing) while the camera sits low beside it
   looking toward the victor performing in the distance. City death
   looks toward the skyline/army instead. Then the translucent
   scoreboard fades in over the still-animating scene; tap skips.
   All cinematic destruction is local-only: no score, no relics, no
   multiplayer events (see cineActive guards in game.js/net.js). */
function cineActorName(a){
  if(!a)return '';
  return a.pname?a.pname:cfgOf(a).name; /* raw name: only ever rendered via textContent, never innerHTML */
}
function cineNearestBuilding(a,maxD){
  let best=null,bd=(maxD||1150)*(maxD||1150);
  for(const b of G.buildings){
    if(!b.alive||b.landmark&&Math.random()<.35)continue;
    const d=dist2(b.x,b.y,a.x,a.y);
    if(d<bd&&d>110*110){bd=d;best=b;}
  }
  return best;
}
function cineFaceTarget(cine,a,dt,rate){
  const b=cineNearestBuilding(a,1150);
  let want=a.heading;
  if(b)want=Math.atan2(b.x-a.x,b.y-a.y);
  else if(cine.stage)want=Math.atan2(cine.stage.x-a.x,cine.stage.y-a.y);
  if(cine.loser&&a!==cine.loser){
    const toLoser=Math.atan2(cine.loser.x-a.x,cine.loser.y-a.y);
    let diff=(want-toLoser)%(Math.PI*2);
    if(diff>Math.PI)diff-=Math.PI*2;if(diff<-Math.PI)diff+=Math.PI*2;
    if(Math.abs(diff)<.42)want=toLoser+(diff>=0?.62:-.62); /* smash beside them, not at them */
  }
  a.heading=angLerp(a.heading,want,dt*(rate||3.2));
  a.dirX=Math.sin(a.heading);a.dirY=Math.cos(a.heading);
}

/* Ground-level cameras need a clear street: score how much building
   blocks the sight line, then pick the clearest pan arc / viewpoint. */
function cineSightScore(x1,y1,h1,x2,y2,h2,clearX,clearY,clearR){
  let score=0;
  const dx=x2-x1,dy=y2-y1,len2=dx*dx+dy*dy||1;
  for(const b of G.buildings){
    if(!b.alive)continue;
    if(clearR&&Math.hypot(b.x-clearX,b.y-clearY)<clearR&&!b.landmark)continue;
    const u=clamp(((b.x-x1)*dx+(b.y-y1)*dy)/len2,0,1);
    const px=x1+dx*u,py=y1+dy*u;
    const d=Math.hypot(b.x-px,b.y-py);
    const rad=b.landmark?240:125; /* landmark models sprawl far past their point */
    if(d>rad)continue;
    const sightH=lerp(h1,h2,u);
    if(b.h>sightH-12)score+=(b.h-sightH+12)*(1-d/rad)*(u<.08?2.2:1);
  }
  if(sceneData&&sceneData.trees)for(const tr of sceneData.trees){
    const u=clamp(((tr.x-x1)*dx+(tr.y-y1)*dy)/len2,0,1);
    const d=Math.hypot(tr.x-(x1+dx*u),tr.y-(y1+dy*u));
    if(d>72)continue;
    const sightH=lerp(h1,h2,u),th=78*(tr.s||1);
    if(th>sightH)score+=(th-sightH)*(1-d/72)*.85;
  }
  return score;
}
function cineCrowdScore(x,y){
  let score=0;
  for(const b of G.buildings){
    if(!b.alive)continue;
    const d=Math.hypot(b.x-x,b.y-y);
    if(d<190)score+=(190-d)*4.2;
    if(d<92)score+=(92-d)*11; /* never inside a wall */
    if(b.landmark&&d<430)score+=(430-d)*6.5; /* tower/bridge models sprawl */
  }
  if(sceneData&&sceneData.trees)for(const tr of sceneData.trees){
    const d=Math.hypot(tr.x-x,tr.y-y);
    if(d<95)score+=(95-d)*3.4;
    if(d<72)score+=(72-d)*15; /* never inside a canopy */
  }
  return score;
}
function cineAngDiff(a,b){
  let d=(a-b)%(Math.PI*2);
  if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;
  return d;
}
/* Clearest ground-level pan arc around the victor: sight lines to the
   victor and to where the losers will collapse behind it, sampled at
   both ends of the pan, with a mild preference for seeing its face. */
function cinePickOrbit(winner){
  let best=winner.heading+Math.PI*.82,bestScore=1e18;
  let landmarkPenalty=0;
  for(const b of G.buildings){
    if(!b.alive||!b.landmark)continue;
    const d=Math.hypot(b.x-winner.x,b.y-winner.y);
    if(d<760)landmarkPenalty+=(760-d)*4.2;
  }
  for(let i=0;i<72;i++){
    const ang=i/72*Math.PI*2;
    let score=landmarkPenalty+Math.pow(cineAngDiff(ang,winner.heading+.55),2)*240;
    for(const off of[-.45,0,.45]){
      const a=ang+off,r=500;
      const px=winner.x+Math.sin(a)*r,py=winner.y+Math.cos(a)*r;
      if(px<40||px>WORLD.w-40||py<40||py>WORLD.h-40){score+=2600;continue;}
      const wgt=off===0?1:.55;
      score+=wgt*cineSightScore(px,py,42,winner.x,winner.y,150,winner.x,winner.y,365);
      score+=wgt*1.25*cineCrowdScore(px,py);
      /* losers collapse on the far side: keep them visible too */
      const bx=winner.x-Math.sin(a)*520,by=winner.y-Math.cos(a)*520;
      score+=wgt*.32*cineSightScore(px,py,42,bx,by,95,winner.x,winner.y,365);
    }
    if(score<bestScore){bestScore=score;best=ang;}
  }
  return{ang:best,score:bestScore};
}
/* If the victor won in a corner/park where no ground-level angle can
   see it, stage the ending nearer the city centre instead (a cut, like
   the losers being arranged). Only moves when clearly better. */
function cineStageWinner(winner){
  const home={x:winner.x,y:winner.y};
  const homePick=cinePickOrbit(winner);
  let best={x:home.x,y:home.y,ang:homePick.ang,score:homePick.score};
  const cands=[];
  for(const f of[.3,.6,1])
    cands.push({x:home.x+(WORLD.w/2-home.x)*f,y:home.y+(WORLD.h/2-home.y)*f});
  for(const o of[[430,0],[-430,0],[0,430],[0,-430],[430,430],[-430,430],[430,-430],[-430,-430]])
    cands.push({x:WORLD.w/2+o[0],y:WORLD.h/2+o[1]});
  for(const c of cands){
    c.x=clamp(c.x,560,WORLD.w-560);c.y=clamp(c.y,540,WORLD.h-540);
    winner.x=c.x;winner.y=c.y;
    const pick=cinePickOrbit(winner);
    const moved=Math.hypot(c.x-home.x,c.y-home.y);
    const score=pick.score+moved*.3;
    if(score<best.score-150)best={x:c.x,y:c.y,ang:pick.ang,score:score};
  }
  winner.x=best.x;winner.y=best.y;
  return best.ang;
}
/* Never let the ground camera sit inside a building or tree canopy:
   lift just over the obstacle as the pan passes it. */
function cineCamLift(px,py,ph){
  let lift=ph;
  for(const b of G.buildings){
    if(!b.alive)continue;
    const d=Math.hypot(b.x-px,b.y-py);
    if(d<72)lift=Math.max(lift,Math.min(205,b.h+26));
  }
  if(sceneData&&sceneData.trees)for(const tr of sceneData.trees){
    if(Math.hypot(tr.x-px,tr.y-py)<68)lift=Math.max(lift,104*(tr.s||1));
  }
  return lift;
}
/* Loser viewpoint: well back and well to the side, so your fallen
   kaiju frames the shot instead of filling it, victor centred. */
function cinePickLoserCam(loser,winner){
  const dir={x:winner.x-loser.x,y:winner.y-loser.y};
  const d=Math.hypot(dir.x,dir.y)||1;dir.x/=d;dir.y/=d;
  const perp={x:-dir.y,y:dir.x};
  let best={back:430,side:300},bestScore=1e18;
  for(const back of[340,430,520,620])for(const sideMag of[360,300,240,170])for(const sign of[-1,1]){
    const px=loser.x-dir.x*back+perp.x*sideMag*sign;
    const py=loser.y-dir.y*back+perp.y*sideMag*sign;
    if(px<36||px>WORLD.w-36||py<36||py>WORLD.h-36)continue;
    let score=cineSightScore(px,py,36,winner.x,winner.y,150,winner.x,winner.y,365)
      +.65*cineSightScore(px,py,36,loser.x,loser.y,85,loser.x,loser.y,155)
      +cineCrowdScore(px,py)
      +(back-340)*.07+(360-sideMag)*.05;
    if(score<bestScore){bestScore=score;best={back:back,side:sideMag*sign};}
  }
  return best;
}
/* Nudge a collapse spot out of any building standing there. */
function cineClearSpot(x,y){
  let best={x:x,y:y},bestScore=1e18;
  for(const r of[0,55,110,165])for(let i=0;i<(r?8:1);i++){
    const a=i/8*Math.PI*2;
    const px=clamp(x+Math.sin(a)*r,105,WORLD.w-105);
    const py=clamp(y+Math.cos(a)*r,115,WORLD.h-85);
    let score=r*1.25;
    for(const b of G.buildings){
      if(!b.alive)continue;
      const d=Math.hypot(b.x-px,b.y-py);
      if(d<80)score+=(80-d)*2.4;
    }
    if(score<bestScore){bestScore=score;best={x:px,y:py};}
  }
  return best;
}
function startEndCinematic(opts){
  if(!G||G.cine)return;
  opts=opts||{};
  const winner=opts.winner||null;
  const loser=opts.draw?null:(opts.loser||(!opts.won?G.kaiju:null));
  const losers=opts.draw?[]:allActors().filter(a=>a!==winner&&(winner||a===loser));
  /* Stage the ending: the victor stays where it won, and EVERY loser
     is arranged in an arc behind it (local visual only in multiplayer)
     so all of them sway, buckle and collapse slowly in frame, staggered.
     The local loser takes the centre slot: from their greyed-out view
     the camera sits behind them looking straight at the victor. */
  const orbit0=winner?cineStageWinner(winner):G.kaiju.heading+Math.PI*.82;
  let camPick=null;
  let stage=null,faceDir={x:Math.sin(G.kaiju.heading),y:Math.cos(G.kaiju.heading)};
  if(winner){
    stage={x:winner.x,y:winner.y};
    faceDir={x:Math.sin(winner.heading),y:Math.cos(winner.heading)};
    if(losers.length){
      const camDir={x:Math.sin(orbit0),y:Math.cos(orbit0)};
      const toCx=WORLD.w/2-winner.x,toCy=WORLD.h/2-winner.y;
      const toCd=Math.hypot(toCx,toCy)||1;
      let bx=-camDir.x*.68+toCx/toCd*.62,by=-camDir.y*.68+toCy/toCd*.62;
      const bd=Math.hypot(bx,by)||1;bx/=bd;by/=bd;
      const baseAng=Math.atan2(bx,by);
      const slots=losers.length===1?[0]:losers.length===2?[-.42,.42]:[-.54,.14,.6];
      const others=losers.filter(a=>a!==loser);
      const slotOf=new Map();
      if(loser&&losers.includes(loser)){
        slotOf.set(loser,losers.length===3?.14:slots[0]);
        const rest=slots.filter(v=>v!==slotOf.get(loser));
        others.forEach((a,i)=>slotOf.set(a,rest[i]));
      }else losers.forEach((a,i)=>slotOf.set(a,slots[i]));
      let delayN=0;
      for(const a of losers){
        const off=slotOf.get(a)||0;
        const dist=475+Math.abs(off)*55;
        const spot=cineClearSpot(
          clamp(winner.x+Math.sin(baseAng+off)*dist,105,WORLD.w-105),
          clamp(winner.y+Math.cos(baseAng+off)*dist,115,WORLD.h-85));
        a.x=spot.x;a.y=spot.y;
        a.heading=Math.atan2(winner.x-a.x,winner.y-a.y);
        a.dirX=Math.sin(a.heading);a.dirY=Math.cos(a.heading);
        a.alt=0;a.jetT=0;a.lift=null;
        a.cineDelay=(a===loser)?0:(loser?.5:0)+delayN*.55;
        if(a!==loser)delayN++;
      }
    }
    if(loser&&loser!==winner){
      const dx=winner.x-loser.x,dy=winner.y-loser.y,d=Math.hypot(dx,dy)||1;
      faceDir={x:dx/d,y:dy/d};
      camPick=cinePickLoserCam(loser,winner);
    }
  }else if(loser){
    const lm=nearestOf(G.buildings,loser,b=>b.landmark);
    if(lm&&lm.d>60)faceDir={x:(lm.o.x-loser.x)/lm.d,y:(lm.o.y-loser.y)/lm.d};
    stage={x:loser.x+faceDir.x*520,y:loser.y+faceDir.y*520};
    loser.cineDelay=0;
  }
  for(const a of allActors()){
    a.moving=false;a.beamOn=false;a.beams=[];cancelCharge(a,false);
    a.blastT=0;a.blastPow=0;a.lift=null;a.alt=0;a.kx=0;a.ky=0;
    if(a!==winner)a.jetT=0;
  }
  if(winner){
    if(winner.dead){winner.dead=false;winner.fallT=0;winner.hp=Math.max(winner.hp,1);}
    winner.cineFall=0;winner.en=100;winner.stompCd=0;winner.roarCd=0;winner.fireCd=0;
    winner.stunT=0;winner.dizzyT=0;
  }
  for(const a of losers){
    /* everyone collapses slowly in the cinematic, even if they were
       already KO'd during the battle */
    a.cineFall=0;
    a.cineFallDir=Math.random()<.5?-1:1;
    a.cineLanded=false;a.cineStarT=rnd(.4,1.1);
    a.roarT=0;
  }
  /* The victor stands in a smashed arena: buildings around it (and
     around each fallen loser) are already rubble, so the ground-level
     camera can actually see the performance. Visual only, no score. */
  const clearArena=(cx,cy,r)=>{
    for(const b of G.buildings){
      if(!b.alive||b.landmark)continue;
      if(Math.hypot(b.x-cx,b.y-cy)>r)continue;
      b.alive=false;b.hp=0;b.deadT=1;b.burnT=2.6;b.fire=0;
      if(b.group)b.group.visible=false;
      if(b.rubble)b.rubble.visible=true;
      if(b.label)b.label.visible=false;
      if(b.hpBar)b.hpBar.visible=false;
    }
  };
  if(winner){
    clearArena(winner.x,winner.y,365);
    for(const a of losers)clearArena(a.x,a.y,155);
  }else if(loser)clearArena(loser.x,loser.y,300);
  /* clear stray army projectiles; the army stops attacking and flees */
  for(const p of G.projs)if(p.mesh)scene.remove(p.mesh);
  G.projs.length=0;G.beams=[];
  const dur=REDUCED?4.2:(opts.draw?5.8:(winner&&winner.kind==='gamera'?7.9:7.3));
  G.cine={active:true,phase:'play',t:0,dur:dur,won:!!opts.won,draw:!!opts.draw,
    winner:winner,loser:loser,losers:losers,stage:stage,faceDir:faceDir,
    onScore:opts.onScore||null,actionIdx:0,ambientT:3.6,ambientFlip:false,
    orbit0:orbit0,camPick:camPick,
    look:new THREE.Vector3(G.kaiju.x-WORLD.w/2,110,G.kaiju.y-WORLD.h/2),
    jetCenter:null,fanfare:false};
  const fx=document.getElementById('cineFx');
  const title=document.getElementById('cineTitle');
  const sub=document.getElementById('cineSub');
  title.textContent=opts.draw?'🤝 DRAW!':(opts.won?'🏆 VICTORY!':'💤 DEFEAT');
  /* escHtml on the remote-supplied winner name: markup in a guest's
     player name can never execute in another player's browser */
  sub.innerHTML=opts.draw?'Nobody could split them!'
    :winner?(escHtml(cineActorName(winner))+' '+cfgOf(winner).emoji+' rules '+escHtml(CITIES[selCity].name)+'!')
    :('The army holds '+escHtml(CITIES[selCity].name)+'… this time.');
  fx.classList.toggle('defeat',!opts.won&&!opts.draw);
  fx.classList.remove('hidden');
  requestAnimationFrame(()=>fx.classList.add('on'));
  document.body.classList.toggle('cine-victory',!!opts.won);
  document.body.classList.toggle('cine-defeat',!opts.won&&!opts.draw);
  document.getElementById('hud').classList.add('cinematic');
  document.getElementById('banner').classList.remove('show');
  hideChargeHint();
}
function clearCinematic(){
  const fx=document.getElementById('cineFx');
  if(fx){fx.classList.add('hidden');fx.classList.remove('on','defeat');}
  document.body.classList.remove('cine-victory','cine-defeat');
  const hud=document.getElementById('hud');
  if(hud)hud.classList.remove('cinematic');
  if(G)G.cine=null;
}
function cineFinale(skipped){
  const cine=G&&G.cine;if(!cine||cine.fanfare)return;
  cine.fanfare=true;
  if(cine.winner){
    cine.winner.roarT=1.05;
    SFX.roarAt(cine.winner.kind,cine.winner.x,cine.winner.y,1);
    if(cine.won)for(let i=0;i<3;i++)
      burst(cine.winner.x+rnd(-300,300),rnd(280,430),cine.winner.y+rnd(-300,300),42,
        ['#ffd23f','#ff5d7a','#4dd8ff','#69f0ae','#ce93d8'],330,1.7,70);
  }
  if(cine.won)SFX.win(cine.winner?cine.winner.kind:selKaiju,true);
  else if(!cine.draw)SFX.lose(selKaiju,false);
}
function finishCinematic(skipped){
  const cine=G&&G.cine;
  if(!cine||cine.phase!=='play')return;
  if(skipped){
    for(const a of cine.losers){a.cineFall=1;a.fallT=Math.max(a.fallT,1);a.cineLanded=true;}
    if(cine.winner){
      cancelCharge(cine.winner,false);
      cine.winner.blastT=0;cine.winner.beamOn=false;cine.winner.beams=[];
      cine.winner.jetT=0;cine.winner.alt=0;cine.winner.moving=false;
    }
    G.beams=[];
  }
  cine.phase='score';cine.ambientT=3.8;
  cineFinale(skipped);
  const fx=document.getElementById('cineFx');
  fx.classList.remove('on');
  setTimeout(()=>{if(G&&G.cine===cine)fx.classList.add('hidden');},520);
  if(cine.onScore)cine.onScore();
}
function skipCinematic(){
  if(G&&G.cine&&G.cine.phase==='play')finishCinematic(true);
}
(function(){
  const fx=document.getElementById('cineFx');
  if(fx)fx.addEventListener('pointerdown',e=>{e.preventDefault();initAudio();skipCinematic();});
})();
function cineCollapseUpdate(cine,dt){
  const ts=7.3/Math.max(4,cine.dur); /* reduced-motion cut still finishes */
  for(const a of cine.losers){
    let p=0;
    if(cine.phase==='play'){
      const lt=(cine.t-(a.cineDelay||0))*ts;
      if(lt<=0)p=0;
      else if(lt<.8)p=.12*(lt/.8);                        /* sway, knees buckle */
      else if(lt<3.9){const u=(lt-.8)/3.1;p=.12+.88*(u*u*(3-2*u));} /* slow topple */
      else p=1;
    }else p=1;
    a.cineFall=clamp(p,0,1);
    if(a.dead)a.fallT=Math.max(a.fallT,a.cineFall);
    a.dizzyT=a.cineFall>.55?.6:a.dizzyT;
    if(a.cineFall>=.86&&!a.cineLanded){
      a.cineLanded=true;
      stompImpact(a,1.12); /* ground shake, shockwaves, debris, crack */
      floater(a.x,300,a.y,'💫💫','#ffe082',30);
    }
    if(a.cineFall>=.9){
      a.cineStarT-=dt;
      if(a.cineStarT<=0){a.cineStarT=rnd(1.3,2.1);
        floater(a.x+rnd(-46,46),285,a.y+rnd(-30,30),'💫','#ffe082',25);}
    }
  }
}
function cineWinnerAction(cine,what){
  const w=cine.winner;if(!w||w.dead)return;
  if(what==='roar'){
    w.roarT=1.1;SFX.roarAt(w.kind,w.x,w.y,1);
    spawnRing(w.x,130,w.y,330,cfgOf(w).color,true);
  }else if(what==='stomp'){
    w.stompCd=0;cineFaceTarget(cine,w,1,10);doStomp(w);
  }else if(what==='charge'){
    w.en=100;w.fireCd=0;cineFaceTarget(cine,w,1,10);startCharge(w);
  }else if(what==='release'){
    if(w.charging)releaseCharge(w);
    else{w.en=100;if(startCharge(w)){w.chargeT=CHARGE_TIME;releaseCharge(w);}}
  }else if(what==='special'){
    w.roarCd=0;cineFaceTarget(cine,w,1,10);
    if(w.kind==='gamera')cine.jetCenter={x:w.x,y:w.y};
    doSpecial(w);
  }else if(what==='final'){
    cineFinale(false);
  }
}
function updateCinematic(dt){
  const cine=G&&G.cine;if(!cine||!cine.active)return;
  cine.t+=dt;
  cineCollapseUpdate(cine,dt);
  const w=cine.winner;
  if(cine.phase==='play'){
    const acts=cine.draw
      ?[[0,'roar'],[.9,'stomp'],[1.8,'charge'],[2.9,'release'],[4.4,'final']]
      :[[0,'roar'],[.85,'stomp'],[1.65,'charge'],[2.75,'release'],[3.85,'special'],
        [5.55,'stomp'],[6.35,'final']];
    const scale=cine.dur/(w&&w.kind==='gamera'?7.9:7.3);
    while(cine.actionIdx<acts.length&&cine.t>=acts[cine.actionIdx][0]*scale){
      const what=acts[cine.actionIdx++][1];
      if(!(what==='stomp'&&w&&w.jetT>0))cineWinnerAction(cine,what);
    }
    if(cine.t>=cine.dur)finishCinematic(false);
  }else{
    /* scoreboard phase: the scene keeps living behind the glass */
    cine.ambientT-=dt;
    if(cine.ambientT<=0&&w&&!w.dead){
      cine.ambientT=rnd(3.6,5.2);cine.ambientFlip=!cine.ambientFlip;
      if(cine.ambientFlip){w.roarT=1;SFX.roarAt(w.kind,w.x,w.y,.75);}
      else{w.stompCd=0;cineFaceTarget(cine,w,1,10);doStomp(w);}
    }
    if(cine.won&&w){
      G.confettiT-=dt;
      if(G.confettiT<=0){G.confettiT=.55;
        burst(w.x+rnd(-280,280),rnd(250,400),w.y+rnd(-280,280),30,
          ['#ffd23f','#ff5d7a','#4dd8ff','#69f0ae','#ce93d8'],300,1.6,60);}
    }
  }
  if(!w||w.dead)return;
  /* winner staging movement */
  w.moving=false;
  if(w.jetT>0&&cine.jetCenter){
    const c=cine.jetCenter,ang=cine.t*2.15;
    const tx=clamp(c.x+Math.cos(ang)*175,80,WORLD.w-80);
    const ty=clamp(c.y+Math.sin(ang)*175,100,WORLD.h-70);
    const dx=tx-w.x,dy=ty-w.y,d=Math.hypot(dx,dy)||1;
    const sp=Math.min(470,d/Math.max(dt,.001));
    w.x=clamp(w.x+dx/d*sp*dt,60,WORLD.w-60);
    w.y=clamp(w.y+dy/d*sp*dt,80,WORLD.h-50);
    w.heading=angLerp(w.heading,Math.atan2(dx,dy),dt*5);
    w.moving=true;w.walk+=dt*7.4;
  }else if(cine.phase==='play'&&cine.t<2.45&&cine.stage&&!w.charging&&w.blastT<=0){
    const dx=cine.stage.x-w.x,dy=cine.stage.y-w.y,d=Math.hypot(dx,dy);
    const nearB=cineNearestBuilding(w,520);
    if(d>42&&(cine.loser||!nearB)){
      const sp=clamp(d*1.35,185,545);
      w.x=clamp(w.x+dx/d*sp*dt,60,WORLD.w-60);
      w.y=clamp(w.y+dy/d*sp*dt,80,WORLD.h-50);
      w.heading=angLerp(w.heading,Math.atan2(dx,dy),dt*4.2);
      w.moving=true;w.walk+=dt*7.4;
      w.stepT-=dt;
      if(w.stepT<=0){w.stepT=.42;SFX.stomp();dust(w.x,w.y,4,false,9);addShake(2);}
    }else cineFaceTarget(cine,w,dt,2.6);
  }else if(w.charging||w.blastT>0){
    /* sweep the beam/fireball aim across the surroundings */
    const sweep=Math.sin(cine.t*1.7)*.5;
    cineFaceTarget(cine,w,dt,1.6);
    w.heading+=sweep*dt*.55;
    w.dirX=Math.sin(w.heading);w.dirY=Math.cos(w.heading);
  }else if(cine.phase==='score'){
    cineFaceTarget(cine,w,dt,1.1);
  }
  w.dirX=Math.sin(w.heading);w.dirY=Math.cos(w.heading);
  /* guest client: local-only beam/jet/anti-grav/projectile damage */
  if(G.mp&&!G.mpHost){
    if(w.charging&&!w.isPlayer)tickCharge(w,dt);
    if(w.blastT>0&&w.kind!=='gamera'){
      const hit=beamHitTest(w,dt);
      burst(hit.ex,84,hit.ey,10,[cfgOf(w).beamColor,'#ffffff','#ffb74d'],320,.6,240);
      fireP(hit.ex,70,hit.ey,4);
    }
    if(w.jetT>0){
      w.jetHitCd-=dt;
      if(w.jetHitCd<=0){w.jetHitCd=.2;
        for(const b of G.buildings)if(b.alive&&dist2(b.x,b.y,w.x,w.y)<138*138)
          damageBuilding(b,88,b.x,b.h*.4,b.y,w);
        for(const e of G.enemies)if(!e.dead&&dist2(e.x,e.y,w.x,w.y)<145*145)
          damageEnemy(e,74*atkMult(w),w);
      }
    }
    for(const e of G.enemies)if(e.ag&&!e.dead)updateAntiGrav(e,dt);
    for(const p of G.projs){
      if(!p.cine)continue;
      if(p.kind==='fireball'){
        let boom=p.h<=18||p.t>2.6;
        if(!boom)for(const b of G.buildings)
          if(b.alive&&Math.abs(b.x-p.x)<b.w*.55+20&&Math.abs(b.y-p.y)<b.d*.6+20&&p.h<b.h+16){boom=true;break;}
        if(boom){p.t=99;explodeFireball(p);if(p.mesh){scene.remove(p.mesh);p.mesh=null;}}
      }else if(p.kind==='missile'&&p.friendly){
        const tgt=(p.targetB&&p.targetB.alive)?p.targetB:(p.target&&!p.target.dead)?p.target:null;
        if(tgt&&p.t>.25){
          const th=tgt.h?tgt.h*.55:(tgt.alt||36)+14;
          const dx=tgt.x-p.x,dy=tgt.y-p.y,dh=th-p.h,d=Math.hypot(dx,dy,dh)||1;
          const blend=1-Math.exp(-dt*3.4);
          p.vx+=(dx/d*700-p.vx)*blend;p.vy+=(dy/d*700-p.vy)*blend;p.vh+=(dh/d*700-p.vh)*blend;
          if(d<72){
            p.t=99;explodeAt(p.x,p.h,p.y,1.15);SFX.boom(false);shakeNear(p.x,p.y,5);
            for(const b of G.buildings)if(b.alive&&dist2(b.x,b.y,p.x,p.y)<138*138)
              damageBuilding(b,58,p.x,p.h,p.y,p.owner);
            for(const e of G.enemies)if(!e.dead&&dist2(e.x,e.y,p.x,p.y)<128*128)
              damageEnemy(e,p.dmg,p.owner);
            if(p.mesh){scene.remove(p.mesh);p.mesh=null;}
          }
        }else if(p.t>3.2){p.t=99;if(p.mesh){scene.remove(p.mesh);p.mesh=null;}}
      }
    }
  }
}
function cineFleeEnemy(e,dt){
  const cine=G.cine,anchor=cine.winner||cine.loser||G.kaiju;
  if(e.ag){updateAntiGrav(e,dt);return true;}
  let dx=e.x-anchor.x,dy=e.y-anchor.y,d=Math.hypot(dx,dy)||1;
  if(e.kind==='jet'){
    e.x+=e.vx*dt;e.dirX=e.vx>0?1:-1;e.dirY=0;
    if(e.x<anchor.x-1500||e.x>anchor.x+1500)e.dead=true;
    return true;
  }
  const sp=e.kind==='heli'?215:138;
  e.x=clamp(e.x+dx/d*sp*dt,50,WORLD.w-50);
  e.y=clamp(e.y+dy/d*sp*dt,70,WORLD.h-50);
  e.dirX=dx/d;e.dirY=dy/d;
  if(e.kind==='heli')e.alt=Math.min(330,(e.alt||205)+42*dt);
  if(Math.random()<dt*3)dust(e.x,e.y,1,false,7);
  return true;
}
function cinematicCamera(dt,t){
  const cine=G&&G.cine;if(!cine||!cine.active)return false;
  const portrait=camera.aspect<.85;
  const u=clamp(cine.t/Math.max(1,cine.dur),0,1);
  let cx,cy,px,py,ph,lx,ly,lh;
  if(cine.loser&&!cine.won){
    /* Greyed-out loser view: human height beside your fallen kaiju,
       looking up the street toward the victor performing its moves,
       the other losers collapsing around it. */
    const L=cine.loser,dir=cine.faceDir;
    const perp={x:-dir.y,y:dir.x};
    const pick=cine.camPick||{back:430,side:300};
    const back=lerp(pick.back,pick.back-78,u);
    const side=lerp(pick.side,pick.side*.64,u)*(REDUCED?.7:1);
    cx=L.x;cy=L.y;
    px=L.x-dir.x*back+perp.x*side;
    py=L.y-dir.y*back+perp.y*side;
    ph=lerp(34,60,u)+(cine.phase==='score'?8:0);
    if(cine.winner){ /* victor off-centre, your fallen kaiju at the frame edge */
      const sgn=pick.side<0?-1:1;
      lx=cine.winner.x-perp.x*sgn*150;ly=cine.winner.y-perp.y*sgn*150;lh=146;}
    else{lx=L.x+dir.x*520;ly=L.y+dir.y*520;lh=118;}
  }else{
    /* Victor view: ground level, like tiny humans looking UP at the
       kaiju towering over the street while it does all its moves.
       Slow pan around at human height; losers collapse behind it. */
    const w=cine.winner||G.kaiju;
    cx=w.x;cy=w.y;
    /* slow pan across the clear arc picked at the start */
    const pan=lerp(-.45,.45,u)*(REDUCED?.5:1)
      +(cine.phase==='score'?Math.sin((cine.t-cine.dur)*.25)*.16:0);
    const ang=cine.orbit0+pan;
    const radius=lerp(portrait?552:522,portrait?492:465,u)
      +(cine.phase==='score'?Math.sin(cine.t*.35)*26:0);
    px=w.x+Math.sin(ang)*radius;
    py=w.y+Math.cos(ang)*radius;
    ph=lerp(30,50,u)+(cine.phase==='score'?Math.sin(cine.t*.3)*5+4:0);
    lx=w.x+Math.sin(w.heading)*34;
    ly=w.y+Math.cos(w.heading)*34;
    lh=152;
  }
  px=clamp(px,26,WORLD.w-26);py=clamp(py,26,WORLD.h-26);
  ph=cineCamLift(px,py,ph);
  _v1.set(px-WORLD.w/2,ph,py-WORLD.h/2);
  camPos.lerp(_v1,Math.min(1,dt*3.1));
  camera.position.copy(camPos);
  if(G.shake>0){
    camera.position.x+=rnd(-G.shake,G.shake)*.5;
    camera.position.y+=rnd(-G.shake,G.shake)*.42;
    camera.position.z+=rnd(-G.shake,G.shake)*.5;
  }
  _v2.set(lx-WORLD.w/2,lh,ly-WORLD.h/2);
  cine.look.lerp(_v2,Math.min(1,dt*3));
  camera.lookAt(cine.look);
  sun.position.set(cx-WORLD.w/2+820,1250,cy-WORLD.h/2+430);
  sun.target.position.set(cx-WORLD.w/2,0,cy-WORLD.h/2);
  return true;
}

/* ============ SYNC + RENDER ============ */
function syncActor(a,t){
  if(!a.model)return;
  const g=a.model.group;
  const fall=(G.cine&&G.cine.active&&a!==G.cine.winner)
    ?clamp(a.cineFall||0,0,1)
    :clamp(Math.max(a.dead?a.fallT:0,a.cineFall||0),0,1);
  const down=fall>.86;
  g.position.set(a.x-WORLD.w/2,(a.alt||0)+fall*24,a.y-WORLD.h/2);
  g.rotation.y=a.heading+(a.lift?t*6.5:0);
  if(a.lift){g.rotation.x=Math.sin(t*9)*.22;g.rotation.z=0;}
  else if(fall>0){
    const sway=Math.sin(t*5.2+a.x*.01)*.09*(1-fall);
    g.rotation.x=-fall*fall*.74+sway*.6;
    g.rotation.z=(a.cineFallDir||1)*fall*fall*1.04+sway;
  }else{g.rotation.x=0;g.rotation.z=0;}
  const s=cfgOf(a).scale*(1+Math.min(a.level,10)*.015);
  g.scale.setScalar(s);
  const tuck=a.kind==='gamera'&&a.jetT>0
    ?clamp(Math.min((3-a.jetT)/.28,a.jetT/.38),0,1):0;
  animateKaiju(a.model,t,a.moving&&!a.lift,a.walk,
    {beamOn:a.beamOn,roarT:a.roarT,stompT:a.stompT,
     happy:!!(G.cine&&G.cine.winner===a&&G.cine.won),
     collapse:fall,down:down,
     tuck:tuck,spinAngle:a.jetAngle||0,dizzy:a.dizzyT>0||down,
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
          billboardHpBar(b.hpBar);
          const frac=clamp(b.hp/b.maxhp,0,1);
          /* fill origin is its left edge: scale alone shrinks it
             from the right, pinned inside the black backing */
          b.hpBarFg.scale.x=Math.max(.001,164*frac);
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
      billboardHpBar(e.model.hpFg.userData.barGroup);
      e.model.hpFg.scale.x=Math.max(.001,49*frac);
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
    if(cinematicCamera(dt,t)){
      updateParticles(dt);updateFloaters(dt);updateRings(dt);
      renderer.render(scene,camera);return;
    }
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
  }else if(typeof startupOn!=='undefined'&&startupOn&&typeof updateStartupScene==='function'){
    updateStartupScene(dt,t);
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
