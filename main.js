/* Kaiju Rampage 3D v1.0.1 — main.js: menu flow + main loop */
"use strict";

/* ============ FLOW ============ */
const $=id=>document.getElementById(id);
function startGame(reuseScene){
  initAudio();newGame(reuseScene);
  $('menu').classList.add('hidden');$('pauseMenu').classList.add('hidden');$('overMenu').classList.add('hidden');
  $('hud').classList.remove('hidden');
  stopBGM();startBGM();
}
function clearEntities(){
  if(G){
    for(const e of G.enemies)if(e.model)scene.remove(e.model.group);
    for(const p of G.projs)if(p.mesh)scene.remove(p.mesh);
  }
  parts.length=0;
  for(const f of floaters)scene.remove(f.sp);floaters.length=0;
  for(const r of rings)scene.remove(r.mesh);rings.length=0;
  for(const f of flashes)scene.remove(f.sp);flashes.length=0;
  renderBeams([],KAIJU[selKaiju],0);
}
function toMenu(){
  clearEntities();G=null;stopBGM();beamHeld=false;
  $('hud').classList.add('hidden');$('pauseMenu').classList.add('hidden');$('overMenu').classList.add('hidden');
  $('menu').classList.remove('hidden');
  document.getElementById('vignette').style.background='radial-gradient(ellipse at center,transparent 58%,rgba(255,30,30,0) 100%)';
  sceneData=buildScene(selCity,selKaiju);
}
function togglePause(){
  if(!G||G.over)return;
  if(G.state==='playing'){G.state='paused';$('pauseMenu').classList.remove('hidden');stopBGM();}
  else if(G.state==='paused'){G.state='playing';$('pauseMenu').classList.add('hidden');initAudio();startBGM();}
}
function endGame(won){
  if(!G||G.over)return;G.over=true;G.state='over';stopBGM();
  G.beams=[];G.kaiju.beamOn=false;
  if(won){SFX.win();showBanner('🏆 CITY SMASHED!');}
  else SFX.lose();
  setTimeout(()=>{
    if(!G)return;
    $('overTitle').textContent=won?'🏆 CITY SMASHED!':'💤 KAIJU DOWN…';
    $('overText').textContent=won
      ?KAIJU[selKaiju].name+' flattened '+Math.round(destruction()*100)+'% of '+CITIES[selCity].name+'! The tiny army is taking a nap now. 😴'
      :'The army finally tired '+KAIJU[selKaiju].name+' out at '+Math.round(destruction()*100)+'% smashed. So close — stomp again!';
    $('stScore').textContent=G.score.toLocaleString();
    $('stDes').textContent=Math.round(destruction()*100)+'%';
    $('stKills').textContent=G.kills;
    $('overMenu').classList.remove('hidden');
  },won?1100:400);
}
function setMuted(m){
  muted=m;
  $('muteBtn').textContent=m?'🔇':'🔊';
  $('soundBtn').textContent=m?'🔇 Sound: Off':'🔊 Sound: On';
  if(master)master.gain.value=m?0:.9;
}
$('startBtn').onclick=()=>{initAudio();SFX.pop();startGame(true);};
$('pauseBtn').onclick=()=>togglePause();
$('resumeBtn').onclick=()=>togglePause();
$('restartBtn').onclick=()=>{clearEntities();startGame(false);};
$('quitBtn').onclick=()=>toMenu();
$('againBtn').onclick=()=>{clearEntities();startGame(false);};
$('overQuitBtn').onclick=()=>toMenu();
$('muteBtn').onclick=()=>{initAudio();setMuted(!muted);};
$('soundBtn').onclick=()=>{initAudio();setMuted(!muted);};

/* ============ MENU CARDS ============ */
function makeCards(){
  const kc=$('kaijuCards');kc.innerHTML='';
  Object.keys(KAIJU).forEach(key=>{
    const k=KAIJU[key],btn=document.createElement('button');
    btn.className='card'+(key===selKaiju?' sel':'');
    btn.innerHTML='<div class="emoji">'+k.emoji+'</div><div class="name">'+k.name+'</div><div class="desc">'+k.desc+'</div><div class="stat">'+k.stat+'</div>';
    btn.onclick=()=>{if(selKaiju!==key){selKaiju=key;initAudio();SFX.pop();makeCards();
      if(!G&&worldGroup){ // swap just the kaiju model, keep the city
        worldGroup.remove(kaijuModel.group);
        kaijuModel=buildKaiju(selKaiju);
        kaijuModel.group.scale.setScalar(KAIJU[selKaiju].scale);
        worldGroup.add(kaijuModel.group);
      }}};
    kc.appendChild(btn);
  });
  const cc=$('cityCards');cc.innerHTML='';
  Object.keys(CITIES).forEach(key=>{
    const ct=CITIES[key],btn=document.createElement('button');
    btn.className='card city'+(key===selCity?' sel':'');
    btn.innerHTML='<div class="emoji">'+ct.emoji+'</div><div class="name">'+ct.name+'</div><div class="desc">'+ct.desc+'</div><div class="stat">'+ct.stat+'</div>';
    btn.onclick=()=>{if(selCity!==key){selCity=key;initAudio();SFX.pop();makeCards();
      if(!G)sceneData=buildScene(selCity,selKaiju);}};
    cc.appendChild(btn);
  });
}

/* ============ MAIN LOOP ============ */
let lastT=performance.now(),menuAcc=0;
function loop(now){
  requestAnimationFrame(loop);
  let dt=Math.min(.05,(now-lastT)/1000);lastT=now;
  if(!G){menuAcc+=dt;if(menuAcc<1/20)return;dt=Math.min(.08,menuAcc);menuAcc=0;}
  try{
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
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (reloadedForUpdate) return;
    reloadedForUpdate = true;
    location.reload();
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
