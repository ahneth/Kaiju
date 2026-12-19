/* Kaiju Rampage 3D v1.4.0 — main.js: menu flow + main loop */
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
  renderBeams([],0);
}
function toMenu(){
  if(typeof netLeaveRoom==='function')netLeaveRoom(true);
  clearEntities();G=null;stopBGM();beamHeld=false;hideChargeHint();
  $('pingPill').classList.add('hidden');
  $('hud').classList.add('hidden');$('pauseMenu').classList.add('hidden');$('overMenu').classList.add('hidden');
  $('menu').classList.remove('hidden');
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
function showOver(title,text){
  const g=G;
  setTimeout(()=>{
    if(!G||G!==g)return;
    $('overTitle').textContent=title;
    $('overText').textContent=text;
    const battle=G.mode!=='city';
    $('overStats').classList.toggle('hidden',battle);
    $('overStandings').classList.toggle('hidden',!battle);
    $('overPie').classList.toggle('hidden',G.mode!=='royale');
    if(battle){
      const ranked=allActors().slice().sort((x,y)=>y.score-x.score);
      $('overStandings').innerHTML=ranked.map((a,i)=>
        '<div class="srow"><span>'+(i===0?'👑':(i+1)+'.')+'</span>'+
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
    $('overMenu').classList.remove('hidden');
  },G.won?1100:500);
}
function endGame(won){
  if(!G||G.over)return;G.over=true;G.won=won;G.state='over';stopBGM();hideChargeHint();
  G.beams=[];G.kaiju.beamOn=false;cancelCharge(G.kaiju,false);G.kaiju.blastT=0;
  if(won){SFX.win(selKaiju);showBanner('🏆 CITY SMASHED!');}
  else SFX.lose(selKaiju);
  showOver(won?'🏆 CITY SMASHED!':'💤 KAIJU DOWN…',won
    ?KAIJU[selKaiju].name+' flattened '+Math.round(destruction()*100)+'% of '+CITIES[selCity].name+'! The tiny army is taking a nap now. 😴'
    :'The army finally tired '+KAIJU[selKaiju].name+' out at '+Math.round(destruction()*100)+'% smashed. So close — stomp again!');
}
function endBattle(won,title,text){
  if(!G||G.over)return;G.over=true;G.won=won;G.state='over';stopBGM();
  G.beams=[];hideChargeHint();
  for(const a of allActors()){a.beamOn=false;a.beams=[];cancelCharge(a,false);a.blastT=0;}
  if(won){SFX.win(selKaiju);showBanner(title,2400);}
  else SFX.lose(selKaiju);
  showOver(title,text);
}
function setMuted(m){
  muted=m;
  $('muteBtn').textContent=m?'🔇':'🔊';
  $('soundBtn').textContent=m?'🔇 Sound: Off':'🔊 Sound: On';
  const ms=$('menuSoundBtn');if(ms)ms.textContent=m?'🔇':'🔊';
  if(master)master.gain.value=m?0:.9;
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

/* ============ MENU: 1 Mode → 2 Kaiju (side-scroll) → 3 City ============ */
let menuStep=1;
function showStep(n){
  menuStep=n;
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
  $('menu').scrollTop=0;
  if(n===2)requestAnimationFrame(()=>scrollKaijuTo(selKaiju,false));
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
  if(!G&&worldGroup){ /* swap just the kaiju model, keep the city */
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
      '<div class="portrait" style="background:radial-gradient(circle at 50% 38%,'+k.color+'55,rgba(10,6,30,.65) 72%)">'+
        k.emoji+'<span class="picked">✓ PICKED</span></div>'+
      '<div class="name" style="color:'+k.color+'">'+k.name+'</div>'+
      '<div class="tag">'+k.tag+'</div>'+
      '<div class="kstats"><span>❤️ HP '+k.hp.toLocaleString()+'</span>'+
        '<span>⚔️ Battle HP '+(k.hp*10).toLocaleString()+'</span>'+
        '<span>'+k.trait+'</span></div>'+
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
  Object.keys(CITIES).forEach(key=>{
    const ct=CITIES[key],btn=document.createElement('button');
    btn.className='card wide city'+(key===selCity?' sel':'');
    btn.innerHTML='<div class="emoji">'+ct.emoji+'</div><div class="grow">'+
      '<div class="name">'+ct.name+'</div><div class="desc">'+ct.desc+'</div>'+
      '<div class="stat">'+ct.stat+' · ⭐ 6 landmarks</div></div><div class="check">✓</div>';
    btn.onclick=()=>{
      if(selCity!==key){selCity=key;initAudio();SFX.pop();
        if(!G)sceneData=buildScene(selCity,selKaiju);}
      makeCards();
    };
    cc.appendChild(btn);
  });
  updateHow();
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
  let dt=Math.min(.05,(now-lastT)/1000);lastT=now;
  if(!G){menuAcc+=dt;if(menuAcc<1/20)return;dt=Math.min(.08,menuAcc);menuAcc=0;}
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
