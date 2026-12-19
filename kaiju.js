/* Kaiju Rampage 3D v1.5.1 — kaiju.js: SD kaiju models */
"use strict";
/* ============ SD KAIJU MODELS ============ */
function addEyes(p,y,z,spread,s,eyeCol,glow){
  const refs={};
  const xEyes=new THREE.Group();xEyes.visible=false;p.add(xEyes);
  for(const sx of[-1,1]){
    const e=sph(p,eyeCol||'#1c2430',sx*spread,y,z,6.6*s,8.8*s,4*s,.3);
    if(glow){e.material=mat(eyeCol,.3,0,{emissive:new THREE.Color(eyeCol),emissiveIntensity:1.5});}
    sph(p,'#ffffff',sx*spread+2.4*s,y+3.2*s,z+3.4*s,2.5*s,2.5*s,1.6*s,.3);
    sph(p,'#ff8fab',sx*(spread+13*s),y-11*s,z-2*s,8.6*s,5.2*s,3.4*s,.7);
    for(const rz of[-.72,.72]){ /* dizzy X over each eye, shown when down */
      const bar=box(xEyes,'#263238',sx*spread,y,z+5.2*s,17*s,3.6*s,2.4*s,0,0,rz,.5);
      bar.castShadow=false;
    }
  }
  p.userData.eyeXs=xEyes;
  return refs;
}
function addMouth(p,x,y,z,s){
  const smile=add(p,new THREE.TorusGeometry(13*s,2.6*s,8,20,Math.PI*.8),mat('#40262a',.6),
    x,y,z,0,0,Math.PI*1.1);
  smile.castShadow=false;
  const open=new THREE.Group();open.position.set(x,y-3*s,z);
  sph(open,'#7b1f2a',0,0,0,17*s,13*s,7*s,.5);
  sph(open,'#ff8fa3',0,-6*s,3*s,10*s,5*s,4*s,.5);
  for(const dx of[-11,-4,3,10])cone(open,'#ffffff',dx*s,8*s,3*s,3*s,9*s,Math.PI,0,0,8,.4);
  open.visible=false;p.add(open);
  return{smile,open};
}
function limb(p,color,x,y,z,len,rad,footCol){
  const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
  sph(g,color,0,-len*.42,0,rad,len*.55,rad,.62);
  sph(g,footCol||color,0,-len+4,rad*.55,rad*1.12,rad*.52,rad*1.45,.62);
  for(const dx of[-.62,0,.62])sph(g,'#fff8e1',dx*rad*1.3,-len+3,rad*1.85,rad*.26,rad*.2,rad*.3,.5);
  return g;
}
function tailChain(p,color,segs,rad,len,rise){
  const g=new THREE.Group();p.add(g);
  let x=0,y=0,z=0;
  for(let i=0;i<segs;i++){
    const r=rad*(1-i/(segs+1.6));
    sph(g,color,x,y,z-len*(i+.5)/segs,r,r*.88,r*1.25,.62);
    y+=rise/segs;
  }
  return g;
}
function addChargeGlow(parent,x,y,z,color){
  const g=sph(parent,color,x,y,z,8,8,8,.35);
  g.material=mat(color,.35,0,{emissive:new THREE.Color(color),emissiveIntensity:2.6,transparent:true,opacity:.95});
  g.visible=false;g.castShadow=false;return g;
}
function buildKaiju(kind){
  const group=new THREE.Group(),body=new THREE.Group();group.add(body);
  const R={group,body,kind,heads:[],wings:[]};
  if(kind==='godzilla'){
    const skin='#4a4f55',dark='#34383e',light='#5d646c';
    R.tail=tailChain(body,dark,5,25,150,26);R.tail.position.set(0,52,-38);
    R.legL=limb(body,dark,-27,54,4,54,21,'#2b2f34');
    R.legR=limb(body,dark,27,54,4,54,21,'#2b2f34');
    sph(body,skin,0,86,0,54,60,50,.58);
    sph(body,'#8b9299',0,72,30,34,44,26,.65);
    for(let i=0;i<3;i++){
      const ring=add(body,new THREE.TorusGeometry(25-i*2,2.2,8,24,Math.PI*.85),mat('#6e757c',.7),
        0,92-i*19,52,0,0,Math.PI*1.08);
      ring.castShadow=false;
    }
    R.armL=limb(body,'#40454c',-48,112,10,44,14);
    R.armR=limb(body,'#40454c',48,112,10,44,14);
    R.armL.rotation.z=.5;R.armR.rotation.z=-.5;
    // bluish spikes all down the back spine
    R.finMat=new THREE.MeshStandardMaterial({color:new THREE.Color('#6db3e8'),roughness:.38,
      emissive:new THREE.Color('#2f8fe8'),emissiveIntensity:.45});
    [[0,168,-22,27],[0,158,-42,33],[0,140,-58,36],[0,116,-68,31],[0,90,-74,26],[0,64,-76,21]].forEach(f=>{
      const fin=add(body,new THREE.ConeGeometry(f[3]*.62,f[3]*1.55,4),R.finMat,f[0],f[1],f[2],-.32,Math.PI/4,0);
      fin.scale.z=.42;
    });
    for(let i=0;i<4;i++){ // spikes continue down the tail
      const fin=add(R.tail,new THREE.ConeGeometry(11-i*1.8,26-i*3.4,4),R.finMat,0,24-i*1.5,-34-i*30,-.5,Math.PI/4,0);
      fin.scale.z=.42;
    }
    const head=new THREE.Group();head.position.set(0,158,8);body.add(head);R.heads.push(head);
    sph(head,skin,0,0,0,50,45,46,.58);
    sph(head,light,0,-13,32,35,27,30,.58);
    sph(head,'#22262b',-13,2,58,4.6,3.6,3);sph(head,'#22262b',13,2,58,4.6,3.6,3);
    sph(head,'#3a3f45',-19,22,34,16,9,12);sph(head,'#3a3f45',19,22,34,16,9,12);
    for(let i=0;i<3;i++){const fin=add(head,new THREE.ConeGeometry(8-i,19-i*2.5,4),R.finMat,0,42-i*3,-14-i*13,-.4,Math.PI/4,0);fin.scale.z=.42;}
    addEyes(head,6,42,19,1.05);
    R.mouth=addMouth(head,0,-24,54,1.05);
    R.chargeGlow=addChargeGlow(head,0,-22,62,'#7fe3ff');
    R.mouthY=134;
  }
  else if(kind==='ghidorah'){
    const skin='#f2b63c',dark='#d99a26',light='#ffd166';
    R.tail=tailChain(body,dark,4,17,128,20);R.tail.position.set(-15,50,-36);
    const tail2=tailChain(body,dark,4,17,128,20);tail2.position.set(15,50,-36);R.tail2=tail2;
    sph(body,dark,-52,26,-150,17,11,20);sph(body,dark,52,26,-150,17,11,20);
    R.legL=limb(body,dark,-26,54,4,54,20,'#b97e14');
    R.legR=limb(body,dark,26,54,4,54,20,'#b97e14');
    sph(body,light,0,86,0,52,59,49,.55);
    sph(body,'#fff3d6',0,72,29,33,43,25,.65);
    for(let i=0;i<3;i++){
      const ring=add(body,new THREE.TorusGeometry(24-i*2,2.2,8,24,Math.PI*.85),mat('#d9a84e',.7),
        0,92-i*19,50,0,0,Math.PI*1.08);
      ring.castShadow=false;
    }
    // wings
    for(const sx of[-1,1]){
      const wing=new THREE.Group();wing.position.set(sx*34,124,-16);body.add(wing);
      const shape=new THREE.Shape();
      shape.moveTo(0,0);shape.quadraticCurveTo(sx*88,64,sx*140,34);
      shape.quadraticCurveTo(sx*104,8,sx*112,-24);
      shape.quadraticCurveTo(sx*66,-8,sx*60,-40);
      shape.quadraticCurveTo(sx*28,-18,0,-30);shape.closePath();
      const mem=add(wing,new THREE.ExtrudeGeometry(shape,{depth:4,bevelEnabled:false}),
        mat(sx<0?'#e0a12e':'#f6c453',.6,0,{side:THREE.DoubleSide}),0,0,-2);
      cyl(wing,dark,sx*56,26,0,5,7,124,0,0,sx*1.12,10);
      wing.rotation.z=sx*.18;
      R.wings.push({g:wing,sx});
    }
    // three necks + heads
    const headPos=[[-52,196,6],[0,228,14],[52,196,6]];
    headPos.forEach((hp,i)=>{
      const curve=new THREE.CatmullRomCurve3([
        new THREE.Vector3(hp[0]*.32,118,4),
        new THREE.Vector3(hp[0]*.78,152,2),
        new THREE.Vector3(hp[0],hp[1]-24,hp[2]-2)]);
      add(body,new THREE.TubeGeometry(curve,12,16.5,12),mat('#e8aa2e',.58),0,0,0);
      const head=new THREE.Group();head.position.set(hp[0],hp[1],hp[2]);body.add(head);
      head.userData.base={x:hp[0],y:hp[1],z:hp[2],ph:i*2.1};
      sph(head,'#f6c453',0,0,0,32,28,30,.55);
      sph(head,'#ffd98a',0,-9,22,21,16,20,.55);
      sph(head,'#8a5f10',-8,1,40,3.6,2.8,2.4);sph(head,'#8a5f10',8,1,40,3.6,2.8,2.4);
      for(const sx of[-1,1])
        cone(head,'#fff3d6',sx*17,30,-6,5,42,.5,0,-sx*.55,10,.45);
      for(const dx of[-13,0,13])cone(head,dark,dx,27,-13,6,24,-.35,0,0,8);
      addEyes(head,4,27,13,.78);
      head.userData.chargeGlow=addChargeGlow(head,0,-15,44,'#ffe14d');
      const m=addMouth(head,0,-17,38,.78);
      head.userData.mouth=m;
      R.heads.push(head);
    });
    R.mouth=R.heads[1].userData.mouth;
    R.mouthY=212;
  }
  else if(kind==='gamera'){
    /* SD Gamera: chubby green body, cream belly, huge domed shell with
       hexagon plates readable from behind, lower-jaw tusks. */
    const skin='#5da85a',dark='#3f7d43',light='#8fce7e',shellCol='#4e5d3a';
    R.tail=tailChain(body,dark,3,15,78,10);R.tail.position.set(0,42,-46);
    R.legL=limb(body,dark,-30,54,8,54,22,'#356b39');
    R.legR=limb(body,dark,30,54,8,54,22,'#356b39');
    sph(body,skin,0,84,4,56,58,50,.58);
    sph(body,'#f3e5c3',0,70,34,37,47,26,.66); /* cream belly / plastron */
    for(let i=0;i<3;i++){
      const ring=add(body,new THREE.TorusGeometry(26-i*2,2.4,8,24,Math.PI*.85),mat('#d9c69a',.72),
        0,92-i*20,56,0,0,Math.PI*1.08);
      ring.castShadow=false;
    }
    box(body,'#e7d7ae',0,70,58,5,74,4,0,0,0,.7);
    /* domed shell */
    const shell=new THREE.Group();shell.position.set(0,96,-24);body.add(shell);R.shell=shell;
    sph(shell,shellCol,0,-4,-10,63,57,42,.72);
    const rim=add(shell,new THREE.TorusGeometry(57,8.5,12,40),mat('#8a9a5b',.68),0,-4,6,0,0,0);
    rim.scale.set(1.06,.98,1);
    const plateCols=['#5c6e42','#687a4a','#54663c','#71834f'];
    const plates=[[0,28],[0,0],[0,-30],[-27,18],[27,18],[-31,-12],[31,-12],[-21,-40],[21,-40],[-47,-2],[47,-2]];
    plates.forEach((pp,i)=>{
      const px=pp[0],py=pp[1];
      const pz=-10-Math.sqrt(Math.max(60,42*42*(1-(px/63)*(px/63)-((py+4)/57)*((py+4)/57))))*.92;
      const plate=cyl(shell,plateCols[i%4],px,py,pz,17,19,8,Math.PI/2,0,0,6,.78);
      plate.rotation.y=px*.006;plate.rotation.x=Math.PI/2-py*.005;
      const dot=sph(shell,'#93a86b',px,py,pz-5,4.4,4.4,2.6,.7);dot.castShadow=false;
    });
    for(let i=0;i<9;i++){ /* shell-edge spikes */
      const a=(i/8-.5)*Math.PI*1.5;
      cone(shell,'#d9c69a',Math.sin(a)*63,Math.cos(a)*55-4,-2,6,20,0,0,-a,8,.6);
    }
    /* jet holes + fire jets for JET SPIN (hidden until spinning) */
    R.jets=[];
    [[-60,2,1],[60,2,-1],[-40,-48,1],[40,-48,-1]].forEach(jp=>{
      sph(shell,'#26331f',jp[0],jp[1],10,11,11,6,.8);
      const jet=cone(shell,'#ff9a3c',jp[0]-jp[2]*26,jp[1],10,13,52,0,0,jp[2]*Math.PI/2,14,.4);
      jet.material=mat('#ff9a3c',.4,0,{emissive:new THREE.Color('#ff7a00'),emissiveIntensity:2,transparent:true,opacity:.94});
      jet.castShadow=false;jet.visible=false;R.jets.push(jet);
      const core=cone(shell,'#ffe082',jp[0]-jp[2]*18,jp[1],10,6.5,34,0,0,jp[2]*Math.PI/2,12,.4);
      core.material=mat('#ffe082',.4,0,{emissive:new THREE.Color('#ffb300'),emissiveIntensity:2.2,transparent:true,opacity:.95});
      core.castShadow=false;core.visible=false;R.jets.push(core);
    });
    R.armL=limb(body,skin,-54,112,16,44,15,dark);
    R.armR=limb(body,skin,54,112,16,44,15,dark);
    R.armL.rotation.z=.5;R.armR.rotation.z=-.5;
    const head=new THREE.Group();head.position.set(0,166,16);body.add(head);R.heads.push(head);
    sph(head,skin,0,0,0,47,43,43,.58);
    sph(head,light,0,-14,30,34,26,29,.58);
    sph(head,'#2e4d2a',-12,0,56,4.4,3.4,3);sph(head,'#2e4d2a',12,0,56,4.4,3.4,3);
    sph(head,dark,-20,20,32,16,9,12);sph(head,dark,20,20,32,16,9,12);
    for(const sx of[-1,1]) /* white tusks up from the lower jaw */
      cone(head,'#fff8e1',sx*24,-22,48,7,30,0,0,-sx*.16,10,.42);
    for(let i=0;i<3;i++)cone(head,dark,(i-1)*16,42,-8-Math.abs(i-1)*4,6,20,-.35,0,(1-i)*.3,8,.6);
    addEyes(head,7,40,19,1.05);
    R.mouth=addMouth(head,0,-26,52,1.02);
    R.chargeGlow=addChargeGlow(head,0,-24,62,'#ffb74d');
    R.mouthY=142;
    /* base transforms so JET SPIN can tuck limbs/head into the shell */
    R.base={head:head.position.clone(),armL:R.armL.position.clone(),armR:R.armR.position.clone(),
      legL:R.legL.position.clone(),legR:R.legR.position.clone(),tail:R.tail.position.clone()};
  }
  else{ // MECHA
    const steel='#d3dbe0',darkSteel='#a7b4bc',darker='#7e8d96';
    R.tail=tailChain(body,darkSteel,5,22,140,22);R.tail.position.set(0,54,-40);
    for(let i=0;i<4;i++)add(R.tail,new THREE.TorusGeometry(19-i*2.6,2.6,8,20),mat(darker,.45,.6),
      0,4+i*5,-30-i*27,0,0,0);
    // rocket pack + fins
    box(body,darkSteel,0,116,-52,44,74,26,0,0,0,.42,.55);
    box(body,'#e8eef2',0,146,-52,44,16,27,0,0,0,.5,.3);
    R.finMat=new THREE.MeshStandardMaterial({color:new THREE.Color('#e2e9ed'),roughness:.28,metalness:.65,
      emissive:new THREE.Color('#a9cfe8'),emissiveIntensity:.18});
    [[0,176,-44,26],[0,164,-60,30],[0,140,-70,26]].forEach(f=>{
      const fin=add(body,new THREE.ConeGeometry(f[3]*.6,f[3]*1.5,4),R.finMat,f[0],f[1],f[2],-.3,Math.PI/4,0);
      fin.scale.z=.4;
    });
    R.flame=cone(body,'#cfe6f5',0,62,-58,15,46,Math.PI,0,0,16,.4);
    R.flame.material=mat('#cfe6f5',.4,0,{emissive:new THREE.Color('#7fc4ff'),emissiveIntensity:1.7,transparent:true,opacity:.92});
    R.flame.visible=false;
    R.legL=new THREE.Group();R.legL.position.set(-27,56,2);body.add(R.legL);
    R.legR=new THREE.Group();R.legR.position.set(27,56,2);body.add(R.legR);
    for(const leg of[R.legL,R.legR]){
      box(leg,darkSteel,0,-26,0,36,54,40,0,0,0,.42,.55);
      box(leg,darker,0,-52,8,44,15,58,0,0,0,.45,.55);
      for(const dx of[-14,0,14])box(leg,'#e2e9ed',dx,-54,40,10,8,14,0,0,0,.4,.5);
    }
    box(body,steel,0,96,0,104,98,88,0,0,0,.38,.55);
    box(body,'#f2f6f8',0,104,40,74,64,16,0,0,0,.35,.5);
    cyl(body,'#8b99a3',0,104,52,23,23,16,Math.PI/2,0,0,24,.4,.6);
    R.chest=sph(body,'#f4f9fb',0,104,60,15,15,9,.3);
    R.chestMat=new THREE.MeshStandardMaterial({color:new THREE.Color('#f4f9fb'),roughness:.25,metalness:.4,
      emissive:new THREE.Color('#bfe0ff'),emissiveIntensity:1.1});
    R.chest.material=R.chestMat;
    sph(body,'#ffffff',-5,110,67,4.6,4.6,3,.3);
    for(let i=0;i<3;i++)box(body,darkSteel,0,58-i*13,44,52,6,6,0,0,0,.45,.5);
    // arms with missile pods
    for(const sx of[-1,1]){
      const arm=new THREE.Group();arm.position.set(sx*56,126,4);body.add(arm);
      box(arm,steel,sx*8,-16,0,40,44,44,0,0,0,.4,.55);
      box(arm,'#e8eef2',sx*8,2,0,41,13,45,0,0,0,.5,.3);
      for(const dy of[-6,-20,-34])cyl(arm,'#5d6b74',sx*8,dy,23,6.4,6.4,6,Math.PI/2,0,0,14,.5,.4);
      box(arm,darkSteel,sx*10,-58,4,32,34,36,0,0,0,.42,.55);
      for(const dx of[-10,0,10])cone(arm,'#e2e9ed',sx*10+dx,-82,10,4.6,15,Math.PI,0,0,8,.4);
      arm.rotation.z=sx*.22;
      if(sx<0)R.armL=arm;else R.armR=arm;
    }
    const head=new THREE.Group();head.position.set(0,172,6);body.add(head);R.heads.push(head);
    box(head,steel,0,0,0,88,68,76,0,0,0,.36,.55);
    box(head,darkSteel,0,-18,38,58,34,30,0,0,0,.4,.55);
    for(const dx of[-16,0,16])box(head,'#5d6b74',dx,-16,54,6,17,3);
    for(const dx of[-16,0,16])cone(head,'#ffffff',dx,-40,48,4.4,13,Math.PI,0,0,8,.4);
    cone(head,'#e8eef2',-52,14,-8,13,44,0,0,1.25,4,.5);
    cone(head,'#e8eef2',52,14,-8,13,44,0,0,-1.25,4,.5);
    cyl(head,darkSteel,-8,52,-6,3,4,46,0,0,.22,10,.4,.6);
    R.beacon=sph(head,'#eef4f8',-14,76,-6,8);
    R.beaconMat=new THREE.MeshStandardMaterial({color:new THREE.Color('#eef4f8'),roughness:.25,metalness:.4,
      emissive:new THREE.Color('#cfe8ff'),emissiveIntensity:1.6});
    R.beacon.material=R.beaconMat;
    addEyes(head,12,39,20,1.02,'#eaf6ff',true);
    R.mouth=addMouth(head,0,-30,52,.9);
    R.chargeGlow=addChargeGlow(body,0,104,72,'#cfe8ff');
    R.mouthY=142;
  }
  return R;
}
function animateKaiju(R,t,moving,walk,opts){
  opts=opts||{};
  const tuck=R.kind==='gamera'?(opts.tuck||0):0;
  let bob=moving?Math.abs(Math.sin(walk))*8:Math.sin(t*2.2)*2.6;
  if(R.kind==='gamera'&&opts.stompT>0) /* shell-bounce hop, belly-first landing */
    bob+=Math.sin(clamp((.45-opts.stompT)/.45,0,1)*Math.PI)*40;
  if(tuck>0)bob+=tuck*30; /* jet spin hovers */
  const squash=opts.stompT>0?1-Math.sin((.32-opts.stompT)/.32*Math.PI)*.15:1;
  const happy=opts.happy?Math.abs(Math.sin(t*6))*16:0;
  const collapse=opts.collapse||0;
  if(collapse>0&&collapse<1)bob-=Math.sin(collapse*Math.PI)*13; /* knees buckle */
  if(opts.down)bob+=Math.sin(t*1.55)*2.4; /* weak breathing while down */
  R.body.position.y=bob+happy;
  if(R.kind==='gamera'){
    R.body.rotation.y=(opts.spinAngle||0)*tuck;
    R.body.rotation.z=opts.dizzy?Math.sin(t*9)*.13:Math.sin(t*2.2)*.015;
    if(R.base){
      const tuckPart=(obj,base,tx,ty,tz,shrink)=>{
        if(!obj)return;
        obj.position.set(lerp(base.x,tx,tuck),lerp(base.y,ty,tuck),lerp(base.z,tz,tuck));
        const sc=1-tuck*shrink;obj.scale.set(sc,sc,sc);obj.visible=tuck<.96;
      };
      tuckPart(R.heads[0],R.base.head,0,118,-8,.88);
      tuckPart(R.armL,R.base.armL,-30,96,-6,.9);
      tuckPart(R.armR,R.base.armR,30,96,-6,.9);
      tuckPart(R.legL,R.base.legL,-18,58,-8,.9);
      tuckPart(R.legR,R.base.legR,18,58,-8,.9);
      tuckPart(R.tail,R.base.tail,0,52,-40,.9);
      if(R.heads[0]&&opts.dizzy)R.heads[0].rotation.z=Math.sin(t*10)*.34;
      else if(R.heads[0])R.heads[0].rotation.z=0;
    }
    if(R.jets)for(const jet of R.jets){
      jet.visible=tuck>.45;
      if(jet.visible){const fs=(.8+Math.sin(t*34+jet.position.x)*.35)*tuck;jet.scale.set(fs,fs,fs);}
    }
  }
  { /* charge glow: mouth / chest / all three heads, grows with power */
    const ch=opts.charge||0;
    const glows=R.kind==='ghidorah'?R.heads.map(h=>h.userData.chargeGlow):[R.chargeGlow];
    for(const gl of glows){if(!gl)continue;
      gl.visible=ch>0;
      if(ch>0){const cs=(5+ch*30+Math.sin(t*26)*2.2)*(R.kind==='ghidorah'?.72:1);
        gl.scale.set(cs,cs,cs);}
    }
  }
  const breathe=opts.down?1+Math.sin(t*1.55)*.028:1;
  R.body.scale.set(2-squash>1.12?1.12:1+(1-squash)*.7,squash*breathe,1+(1-squash)*.7);
  const swing=moving?Math.sin(walk)*.62:Math.sin(t*2.2)*.05;
  if(R.legL){
    if(collapse>0){ /* legs fold, then sprawl */
      R.legL.rotation.x=lerp(swing,-.85,collapse);
      R.legR.rotation.x=lerp(-swing,.55,collapse);
    }else{R.legL.rotation.x=swing;R.legR.rotation.x=-swing;}
  }
  if(R.armL){const base=R.kind==='mecha'?.22:.5;
    if(collapse>0){ /* arms flail for balance, then droop */
      const flail=Math.sin(t*7.5)*.55*(1-collapse);
      R.armL.rotation.x=lerp(-swing*.8,-.5+flail,collapse);
      R.armR.rotation.x=lerp(swing*.8,.45-flail,collapse);
      R.armL.rotation.z=base+collapse*.85+flail*.4;
      R.armR.rotation.z=-base-collapse*.85+flail*.4;
    }else{
      R.armL.rotation.x=-swing*.8;R.armR.rotation.x=swing*.8;
      R.armL.rotation.z=base+(opts.roarT>0?.55:0);
      R.armR.rotation.z=-base-(opts.roarT>0?.55:0);
    }}
  if(R.tail)R.tail.rotation.y=Math.sin(t*(moving?4.4:2.6))*.24;
  if(R.tail2)R.tail2.rotation.y=Math.sin(t*(moving?4.4:2.6)+1.6)*.24;
  for(const w of R.wings)w.g.rotation.z=w.sx*(.18+Math.sin(t*(moving?10:4.6))*.38);
  R.heads.forEach((h,i)=>{
    if(h.userData.base){
      const b=h.userData.base;
      h.position.x=b.x+Math.sin(t*2.6+b.ph)*6;
      h.position.y=b.y+Math.cos(t*3.1+b.ph)*5;
      h.rotation.y=Math.sin(t*1.8+b.ph)*.22;
    }else{
      h.rotation.x=(opts.roarT>0?-.34:0)+(opts.beamOn?.1:0)+Math.sin(t*2.2)*.03
        +collapse*.38; /* head droops as it goes down */
      h.rotation.y=Math.sin(t*1.4)*.07;
      h.rotation.z=collapse*Math.sin(t*3.2)*.1*(1-collapse)+collapse*.22;
    }
    if(h.userData.eyeXs)h.userData.eyeXs.visible=!!opts.down;
  });
  const mouthOpen=opts.roarT>0||opts.beamOn||(opts.charge||0)>0||opts.dizzy||opts.down;
  const mouths=R.kind==='ghidorah'?R.heads.map(h=>h.userData.mouth):[R.mouth];
  for(const m of mouths){if(!m)continue;
    m.open.visible=!!mouthOpen;m.smile.visible=!mouthOpen;
    if(mouthOpen){const s=opts.roarT>0?1.3:1;m.open.scale.set(s,s,s);}}
  const chg=opts.charge||0;
  if(R.finMat)R.finMat.emissiveIntensity=(opts.beamOn?2.2+Math.sin(t*26)*.7:(R.kind==='mecha'?.18:.45+Math.sin(t*3)*.14))+chg*2.6;
  if(R.chestMat)R.chestMat.emissiveIntensity=(opts.beamOn?3:1+Math.sin(t*4)*.45)+chg*3.2;
  if(R.beaconMat)R.beaconMat.emissiveIntensity=chg>0?(Math.sin(t*22)>0?3.4:.6):(Math.sin(t*6)>0?2.2:.4);
  if(R.flame){R.flame.visible=!!moving;
    if(moving){const s=.85+Math.sin(t*27)*.3;R.flame.scale.set(s,1.1+Math.sin(t*31)*.35,s);}}
}

