/* Kaiju Rampage 3D v1.5.1 — input.js: keyboard, joystick, buttons */
"use strict";
/* ============ INPUT ============ */
const keys={};let joy={active:false,dx:0,dy:0,id:null};
let beamHeld=false;
addEventListener('keydown',e=>{
  if(e.target&&(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA'))return;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();
  keys[e.key.toLowerCase()]=true;
  if(G&&G.cine&&G.cine.phase==='play'&&(e.key===' '||e.key==='Enter')){
    e.preventDefault();initAudio();skipCinematic();return;
  }
  if(!G)return;
  if(e.key==='p'||e.key==='P'||e.key==='Escape')togglePause();
  if(G.state!=='playing')return;
  if(e.key===' ')playerAction('stomp');
  if(e.key==='k'||e.key==='K'||e.key==='l'||e.key==='L')playerAction('special');
});
addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false;});
function bindHold(id,down,up){
  const el=document.getElementById(id);
  const start=e=>{e.preventDefault();initAudio();
    try{el.setPointerCapture(e.pointerId);}catch(err){}
    down();};
  const end=e=>{e.preventDefault();if(up)up();};
  el.addEventListener('pointerdown',start);
  el.addEventListener('pointerup',end);el.addEventListener('pointerleave',end);el.addEventListener('pointercancel',end);
  el.addEventListener('contextmenu',e=>e.preventDefault());
}
bindHold('btnStomp',()=>{if(G&&G.state==='playing')playerAction('stomp');});
bindHold('btnRoar',()=>{if(G&&G.state==='playing')playerAction('special');});
bindHold('btnBeam',()=>{beamHeld=true;},()=>{beamHeld=false;});
(function(){
  const stick=document.getElementById('stick'),nub=document.getElementById('nub');
  function setNub(dx,dy){nub.style.transform='translate(calc(-50% + '+(dx*36)+'px),calc(-50% + '+(dy*36)+'px))';}
  stick.addEventListener('pointerdown',e=>{joy.active=true;joy.id=e.pointerId;stick.setPointerCapture(e.pointerId);move(e);initAudio();});
  stick.addEventListener('pointermove',e=>{if(joy.active&&e.pointerId===joy.id)move(e);});
  const end=e=>{if(e.pointerId===joy.id){joy.active=false;joy.dx=joy.dy=0;setNub(0,0);}};
  stick.addEventListener('pointerup',end);stick.addEventListener('pointercancel',end);
  function move(e){
    const r=stick.getBoundingClientRect();
    let dx=(e.clientX-(r.left+r.width/2))/(r.width/2),dy=(e.clientY-(r.top+r.height/2))/(r.height/2);
    const m=Math.hypot(dx,dy);if(m>1){dx/=m;dy/=m;}
    if(m<.16){dx=0;dy=0;}
    joy.dx=dx;joy.dy=dy;setNub(dx,dy);
  }
})();
/* drag to orbit camera */
(function(){
  const el=renderer.domElement;let dragId=null,lastX=0,lastY=0;
  el.addEventListener('pointerdown',e=>{dragId=e.pointerId;lastX=e.clientX;lastY=e.clientY;initAudio();});
  el.addEventListener('pointermove',e=>{
    if(e.pointerId!==dragId)return;
    camYaw-=(e.clientX-lastX)*.0052;
    lastX=e.clientX;lastY=e.clientY;
  });
  const end=e=>{if(e.pointerId===dragId)dragId=null;};
  el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
})();

