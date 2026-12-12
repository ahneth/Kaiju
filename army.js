/* Kaiju Rampage 3D v1.0.0 — army.js: tanks, helicopters, jets */
"use strict";

/* ============ ARMY MODELS ============ */
function hpSprites(parent,y,w){
  const bg=new THREE.Sprite(new THREE.SpriteMaterial({color:0x1a1030,transparent:true,opacity:.72,depthWrite:false}));
  bg.scale.set(w,7.5,1);bg.position.y=y;parent.add(bg);
  const fg=new THREE.Sprite(new THREE.SpriteMaterial({color:0x69f0ae,transparent:true,opacity:.95,depthWrite:false}));
  fg.scale.set(w-3,4.6,1);fg.position.y=y;parent.add(fg);
  return fg;
}
function buildEnemy(kind){
  const g=new THREE.Group();const R={group:g,kind};
  if(kind==='tank'){
    box(g,'#4e5d3a',-21,13,0,17,24,74,0,0,0,.8);
    box(g,'#4e5d3a',21,13,0,17,24,74,0,0,0,.8);
    for(const sx of[-1,1])for(let i=0;i<4;i++)
      cyl(g,'#2f3a22',sx*30,11,-27+i*18,8,8,4,0,0,Math.PI/2,12,.85);
    box(g,'#6b7f4e',0,30,0,58,22,78,0,0,0,.72);
    sph(g,'#7d9459',0,46,-4,24,17,28,.7);
    cyl(g,'#54663c',0,50,40,5.4,6.4,52,Math.PI/2,0,0,12,.55,.3);
    sph(g,'#37474f',0,50,66,6.4,6.4,5,.5);
    sph(g,'#ffffff',-10,52,20,5.6,6.8,4,.35);sph(g,'#ffffff',10,52,20,5.6,6.8,4,.35);
    sph(g,'#1c2430',-9,51,24,2.8,3.6,2,.35);sph(g,'#1c2430',11,51,24,2.8,3.6,2,.35);
    sph(g,'#ffd54f',0,34,40,5,5,2.4,.5);
    R.hpY=82;
  }else if(kind==='heli'){
    sph(g,'#607d8b',0,0,0,34,27,46,.5);
    sph(g,'#b3e5fc',0,5,26,23,19,24,.2);
    sph(g,'#1c2430',-8,7,46,3.4,4.2,2.4,.35);sph(g,'#1c2430',8,7,46,3.4,4.2,2.4,.35);
    box(g,'#e53935',0,-15,2,58,10,72,0,0,0,.55);
    cyl(g,'#455a64',0,4,-66,5,8.5,58,Math.PI/2,0,0,12,.55);
    box(g,'#607d8b',0,16,-94,5,34,18,0,0,0,.55);
    R.tailRotor=box(g,'#263238',4,16,-96,2.4,30,5,0,0,0,.5);
    cyl(g,'#37474f',0,29,0,4.4,5.4,12,0,0,0,10,.5,.4);
    R.rotor=new THREE.Group();R.rotor.position.y=36;g.add(R.rotor);
    box(R.rotor,'#263238',0,0,0,158,2.6,11,0,0,0,.5);
    box(R.rotor,'#263238',0,0,0,11,2.6,158,0,0,0,.5);
    const blur=add(g,new THREE.CircleGeometry(80,28),
      new THREE.MeshBasicMaterial({color:0x37474f,transparent:true,opacity:.16,side:THREE.DoubleSide,depthWrite:false}),
      0,36,0,-Math.PI/2,0,0);
    blur.castShadow=false;
    for(const sx of[-1,1]){
      cyl(g,'#37474f',sx*22,-34,2,2.6,2.6,64,Math.PI/2,0,0,8,.5,.4);
      cyl(g,'#37474f',sx*20,-24,20,2.2,2.2,20,.5,0,sx*.3,8);
      cyl(g,'#37474f',sx*20,-24,-18,2.2,2.2,20,-.5,0,sx*.3,8);
    }
    R.hpY=64;
  }else{ // jet
    cyl(g,'#b8c6cf',0,0,0,13,16,96,Math.PI/2,0,0,18,.38,.45);
    cone(g,'#cfd8dc',0,0,66,13,42,Math.PI/2,0,0,18,.38);
    sph(g,'#64b5f6',0,10,26,12,8.5,24,.2);
    for(const sx of[-1,1]){
      const wing=box(g,'#90a4ae',sx*40,-3,-12,66,4,34,0,sx*.5,0,.45,.4);
      box(g,'#e53935',sx*68,-3,-28,16,5,22,0,sx*.5,0,.5);
      box(g,'#90a4ae',sx*22,2,-46,38,3.4,20,0,sx*.42,0,.45,.4);
    }
    box(g,'#e53935',0,17,-44,4.4,34,26,-.28,0,0,.5);
    R.flame=cone(g,'#ff9a3c',0,0,-62,10,36,-Math.PI/2,0,0,14,.4);
    R.flame.material=mat('#ff9a3c',.4,0,{emissive:new THREE.Color('#ff7a00'),emissiveIntensity:1.8,transparent:true,opacity:.92});
    R.hpY=46;
  }
  /* blue anti-gravity aura, shown while Ghidorah is lifting this enemy */
  const aura=new THREE.Group();
  aura.position.y=kind==='tank'?38:0;
  const auraGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:SOFT,color:0x2196ff,transparent:true,
    opacity:.72,depthWrite:false,blending:THREE.AdditiveBlending}));
  auraGlow.scale.set(168,168,1);aura.add(auraGlow);
  const auraCore=new THREE.Sprite(new THREE.SpriteMaterial({map:SOFT,color:0xb3ecff,transparent:true,
    opacity:.55,depthWrite:false,blending:THREE.AdditiveBlending}));
  auraCore.scale.set(96,96,1);aura.add(auraCore);
  const auraRings=[];
  [[50,3.2,0x38bfff,1.15],[63,2.2,0x7fdcff,.72]].forEach(cfg=>{
    const ring=new THREE.Mesh(new THREE.TorusGeometry(cfg[0],cfg[1],8,40),
      new THREE.MeshBasicMaterial({color:cfg[2],transparent:true,opacity:.9,
        depthWrite:false,blending:THREE.AdditiveBlending}));
    ring.rotation.x=cfg[3];aura.add(ring);auraRings.push(ring);
  });
  aura.visible=false;g.add(aura);
  R.aura=aura;R.auraGlow=auraGlow;R.auraCore=auraCore;R.auraRings=auraRings;
  R.hpFg=hpSprites(g,R.hpY,52);
  const stunC=document.createElement('canvas');stunC.width=stunC.height=96;
  const sg=stunC.getContext('2d');sg.font='72px sans-serif';sg.textAlign='center';sg.fillText('💫',48,74);
  const stunTex=new THREE.CanvasTexture(stunC);
  R.stunSp=new THREE.Sprite(new THREE.SpriteMaterial({map:stunTex,transparent:true,depthWrite:false}));
  R.stunSp.scale.set(44,44,1);R.stunSp.position.y=R.hpY+26;R.stunSp.visible=false;g.add(R.stunSp);
  return R;
}
