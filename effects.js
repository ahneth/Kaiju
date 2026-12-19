/* Kaiju Rampage 3D v1.5.1 — effects.js: particles, beams, explosions */
"use strict";
/* ============ PARTICLES / FLOATERS / BEAMS ============ */
const PMAX=2800;
const parts=[];
function makePoints(size,opacity,additive){
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(PMAX*3),3));
  geo.setAttribute('color',new THREE.BufferAttribute(new Float32Array(PMAX*3),3));
  geo.setDrawRange(0,0);
  const m=new THREE.PointsMaterial({size,map:SOFT,transparent:true,opacity,vertexColors:true,
    depthWrite:false,blending:additive?THREE.AdditiveBlending:THREE.NormalBlending,sizeAttenuation:true});
  const pts=new THREE.Points(geo,m);pts.frustumCulled=false;scene.add(pts);
  return pts;
}
const sparkPts=makePoints(13.5,.95,true);
const smokePts=makePoints(46,.34,false);
function spawnP(x,h,z,vx,vh,vz,life,color,grav,smoke){
  if(parts.length>=PMAX)parts.shift();
  const c=new THREE.Color(color);
  parts.push({x,h,z,vx,vh,vz,t:0,life,r:c.r,g:c.g,b:c.b,grav:grav==null?300:grav,smoke:!!smoke});
}
function burst(x,h,z,n,colors,spd,life,up){
  for(let i=0;i<n;i++){
    const a=rnd(0,Math.PI*2),v=rnd(spd*.25,spd);
    spawnP(x+rnd(-8,8),h+rnd(-8,8),z+rnd(-8,8),
      Math.cos(a)*v,rnd(30,up||190),Math.sin(a)*v,
      rnd(life*.5,life),colors[irnd(0,colors.length-1)],330,false);
  }
}
function dust(x,z,n,big,h){
  for(let i=0;i<n;i++)
    spawnP(x+rnd(-34,34),(h||12)+rnd(0,22),z+rnd(-34,34),
      rnd(-52,52),rnd(22,74),rnd(-52,52),rnd(.9,2.1),
      big?'#c9beb2':'#bfb4a8',-34,true);
}
function fireP(x,h,z,n){
  for(let i=0;i<n;i++)
    spawnP(x+rnd(-34,34),h+rnd(-10,18),z+rnd(-34,34),
      rnd(-42,42),rnd(85,215),rnd(-42,42),rnd(.4,1.05),
      ['#ff7043','#ffb74d','#ff5722','#ffd54f','#ff3d00'][irnd(0,4)],-210,false);
}
function updateParticles(dt){
  for(let i=parts.length-1;i>=0;i--){
    const p=parts[i];p.t+=dt;
    if(p.t>=p.life){parts.splice(i,1);continue;}
    p.vh-=p.grav*dt;
    p.x+=p.vx*dt;p.h+=p.vh*dt;p.z+=p.vz*dt;
    if(p.h<3&&!p.smoke){p.h=3;p.vh*=-.34;p.vx*=.72;p.vz*=.72;}
    if(p.h<2)p.h=2;
  }
  let si=0,mi=0;
  const sp=sparkPts.geometry.attributes,mp=smokePts.geometry.attributes;
  for(const p of parts){
    const fade=1-p.t/p.life;
    if(p.smoke){
      mp.position.setXYZ(mi,p.x-WORLD.w/2,p.h,p.z-WORLD.h/2);
      mp.color.setXYZ(mi,p.r,p.g,p.b);mi++;
    }else{
      sp.position.setXYZ(si,p.x-WORLD.w/2,p.h,p.z-WORLD.h/2);
      sp.color.setXYZ(si,p.r*fade,p.g*fade,p.b*fade);si++;
    }
  }
  sparkPts.geometry.setDrawRange(0,si);
  smokePts.geometry.setDrawRange(0,mi);
  sp.position.needsUpdate=true;sp.color.needsUpdate=true;
  mp.position.needsUpdate=true;mp.color.needsUpdate=true;
}
const floaters=[];
function floater(x,h,z,txt,color,size){
  const c=document.createElement('canvas');c.width=384;c.height=112;
  const g=c.getContext('2d');
  g.font='900 58px sans-serif';g.textAlign='center';g.textBaseline='middle';
  g.lineWidth=11;g.strokeStyle='rgba(30,16,50,.9)';g.strokeText(txt,192,58);
  g.fillStyle=color||'#ffd23f';g.fillText(txt,192,58);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));
  const s=(size||22)/22;
  sp.scale.set(190*s,55*s,1);
  sp.position.set(x-WORLD.w/2,h,z-WORLD.h/2);
  scene.add(sp);
  floaters.push({sp,t:0,life:1.3});
}
function updateFloaters(dt){
  for(let i=floaters.length-1;i>=0;i--){
    const f=floaters[i];f.t+=dt;
    f.sp.position.y+=58*dt;
    f.sp.material.opacity=clamp(1.5-f.t/f.life,0,1);
    if(f.t>=f.life){scene.remove(f.sp);f.sp.material.map.dispose();f.sp.material.dispose();floaters.splice(i,1);}
  }
}
/* beams: pooled cylinders */
const beamGroup=new THREE.Group();scene.add(beamGroup);
const beamMeshes=[];
for(let i=0;i<110;i++){
  const m=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,12,1,true),
    new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.8,
      blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));
  m.visible=false;m.frustumCulled=false;beamGroup.add(m);beamMeshes.push(m);
}
const impactGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:SOFT,color:0xffffff,transparent:true,
  opacity:.95,depthWrite:false,blending:THREE.AdditiveBlending}));
impactGlow.visible=false;scene.add(impactGlow);
const UP=new THREE.Vector3(0,1,0),_v1=new THREE.Vector3(),_v2=new THREE.Vector3(),_v3=new THREE.Vector3();
function setBeam(mesh,ax,ah,az,bx,bh,bz,radius,color,opacity){
  _v1.set(ax-WORLD.w/2,ah,az-WORLD.h/2);
  _v2.set(bx-WORLD.w/2,bh,bz-WORLD.h/2);
  _v3.subVectors(_v2,_v1);
  const len=_v3.length()||1;
  mesh.position.copy(_v1).addScaledVector(_v3,.5);
  mesh.quaternion.setFromUnitVectors(UP,_v3.normalize());
  mesh.scale.set(radius,len,radius);
  mesh.material.color.set(color);mesh.material.opacity=opacity;
  mesh.visible=true;
}
function renderBeams(beams,t){
  let idx=0;
  const flick=.78+Math.random()*.45;
  for(const bm of beams){
    const cfg=KAIJU[bm.kind||selKaiju];
    const pow=bm.pow||0;
    if(bm.kind==='ghidorah'){
      // jagged lightning chain, thicker when charged
      const segs=7;let px=bm.x1,ph=bm.h1,pz=bm.z1;
      for(let s=1;s<=segs&&idx<beamMeshes.length;s++){
        const u=s/segs;
        const nx=lerp(bm.x1,bm.x2,u)+(s<segs?rnd(-26,26):0);
        const nh=lerp(bm.h1,bm.h2,u)+(s<segs?rnd(-20,20):0);
        const nz=lerp(bm.z1,bm.z2,u)+(s<segs?rnd(-26,26):0);
        setBeam(beamMeshes[idx++],px,ph,pz,nx,nh,nz,7.5*(1+pow*1.5)*flick,cfg.beamColor,.55);
        if(idx<beamMeshes.length)setBeam(beamMeshes[idx++],px,ph,pz,nx,nh,nz,2.8*(1+pow*1.5)*flick,cfg.beamCore,.95);
        px=nx;ph=nh;pz=nz;
      }
    }else{
      const main=bm.main,bs=(main?(cfg.beamScale||1):1)*(1+pow*1.45); /* charged = much fatter */
      if(idx<beamMeshes.length)setBeam(beamMeshes[idx++],bm.x1,bm.h1,bm.z1,bm.x2,bm.h2,bm.z2,(main?21:9)*bs*flick,cfg.beamColor,.30);
      if(idx<beamMeshes.length)setBeam(beamMeshes[idx++],bm.x1,bm.h1,bm.z1,bm.x2,bm.h2,bm.z2,(main?11:5)*bs*flick,cfg.beamColor,.75);
      if(idx<beamMeshes.length)setBeam(beamMeshes[idx++],bm.x1,bm.h1,bm.z1,bm.x2,bm.h2,bm.z2,(main?4.6:2.4)*bs*flick,cfg.beamCore,.98);
    }
  }
  for(let i=idx;i<beamMeshes.length;i++)beamMeshes[i].visible=false;
  if(beams.length){
    const b0=beams.find(b=>b.main&&b.kind===selKaiju)||beams.find(b=>b.main)||beams[0];
    const cfg0=KAIJU[b0.kind||selKaiju];
    impactGlow.visible=true;
    impactGlow.position.set(b0.x2-WORLD.w/2,b0.h2,b0.z2-WORLD.h/2);
    const s=150*(cfg0.beamScale||1)*(1+(b0.pow||0)*1.3)*flick;impactGlow.scale.set(s,s,1);
    impactGlow.material.color.set(cfg0.beamColor);
    impactLight.position.copy(impactGlow.position);
    impactLight.color.set(cfg0.beamColor);
    impactLight.intensity=2600*(cfg0.beamScale||1)*(1+(b0.pow||0))*flick;
  }else{
    impactGlow.visible=false;impactLight.intensity=0;
  }
}
/* rings / shockwaves */
const rings=[];
function spawnRing(x,h,z,max,color,sphere,delay){
  let mesh;
  if(sphere){
    mesh=new THREE.Mesh(new THREE.SphereGeometry(1,26,18),
      new THREE.MeshBasicMaterial({color:new THREE.Color(color),transparent:true,opacity:.4,
        depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));
    mesh.position.set(x-WORLD.w/2,h,z-WORLD.h/2);
  }else{
    mesh=new THREE.Mesh(new THREE.RingGeometry(.73,1,48),
      new THREE.MeshBasicMaterial({color:new THREE.Color(color),transparent:true,opacity:.8,
        depthWrite:false,side:THREE.DoubleSide}));
    mesh.rotation.x=-Math.PI/2;
    mesh.position.set(x-WORLD.w/2,4,z-WORLD.h/2);
  }
  mesh.visible=!(delay>0);
  scene.add(mesh);
  rings.push({mesh,r:16,max,t:0,sphere:!!sphere,delay:delay||0});
}
const flashes=[];
const explosionLight=new THREE.PointLight(0xff9040,0,1150,1.5);scene.add(explosionLight);
function spawnFlash(x,h,z,max,color){
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:SOFT,color:new THREE.Color(color||'#ffb74d'),
    transparent:true,opacity:.95,depthWrite:false,blending:THREE.AdditiveBlending}));
  sp.position.set(x-WORLD.w/2,h,z-WORLD.h/2);
  sp.scale.set(max*.35,max*.35,1);scene.add(sp);
  flashes.push({sp,t:0,life:.42,max});
}
function explodeAt(x,h,z,scale){
  scale=scale||1;
  burst(x,h,z,Math.round(52*scale),['#ff7043','#ffb74d','#ffd54f','#ffffff','#ff5722'],390*scale,1.35,330);
  fireP(x,h,z,Math.round(30*scale));
  dust(x,z,Math.round(12*scale),true,Math.max(12,h*.5));
  spawnFlash(x,h+8,z,300*scale,'#ffab40');
  spawnRing(x,4,z,215*scale,'#ffb74d',false);
  explosionLight.position.set(x-WORLD.w/2,h+46,z-WORLD.h/2);
  explosionLight.intensity=3400*scale;
}
function scheduleBoom(delay,x,h,z,scale){
  if(G)G.pendingBooms.push({t:delay,x,h,z,scale:scale||1});
}
function updateRings(dt){
  updateStompFx(dt);
  for(let i=flashes.length-1;i>=0;i--){
    const f=flashes[i];f.t+=dt;
    const u=f.t/f.life,sc=f.max*(.35+u*1.15);
    f.sp.scale.set(sc,sc,1);
    f.sp.material.opacity=.95*(1-u);
    if(u>=1){scene.remove(f.sp);f.sp.material.dispose();flashes.splice(i,1);}
  }
  for(let i=rings.length-1;i>=0;i--){
    const r=rings[i];r.t+=dt;
    if(r.delay>0){r.delay-=dt;r.mesh.visible=r.delay<=0;continue;}
    r.r=lerp(r.r,r.max,dt*6.5);
    r.mesh.scale.set(r.r,r.sphere?r.r*.82:r.r,r.r);
    r.mesh.material.opacity=clamp(1-r.r/r.max,0,1)*(r.sphere?.38:.95);
    if(r.r>r.max-5){scene.remove(r.mesh);r.mesh.geometry.dispose();r.mesh.material.dispose();rings.splice(i,1);}
  }
}

/* ===== v1.5.1 stomp impact: layered shockwave rings, ground-hugging
   dust, flying debris chunks and a cracked-ground decal ===== */
const debris=[],cracks=[];
const DEBRIS_COLORS=['#8d6e63','#a1887f','#6d4c41','#b0a49a','#795548'];
let crackTex=null;
function makeCrackTex(){
  const c=document.createElement('canvas');c.width=c.height=256;
  const g=c.getContext('2d');
  const grad=g.createRadialGradient(128,128,4,128,128,74);
  grad.addColorStop(0,'rgba(24,16,12,.55)');grad.addColorStop(1,'rgba(24,16,12,0)');
  g.fillStyle=grad;g.beginPath();g.arc(128,128,74,0,7);g.fill();
  g.lineCap='round';
  for(let i=0;i<11;i++){ /* jagged radial cracks with a branch or two */
    let ang=i/11*Math.PI*2+rnd(-.16,.16),x=128,y=128,r=6;
    const segs=irnd(4,6);
    for(let j=0;j<segs;j++){
      const step=rnd(16,30),nx=x+Math.cos(ang)*step,ny=y+Math.sin(ang)*step;
      g.strokeStyle='rgba(26,18,14,'+(.92-j*.13)+')';
      g.lineWidth=Math.max(1.2,5.2-j*1.05);
      g.beginPath();g.moveTo(x,y);g.lineTo(nx,ny);g.stroke();
      if(j===2&&Math.random()<.7){ /* branch */
        const ba=ang+rnd(.5,.9)*(Math.random()<.5?-1:1);
        g.lineWidth=2;g.beginPath();g.moveTo(nx,ny);
        g.lineTo(nx+Math.cos(ba)*rnd(20,38),ny+Math.sin(ba)*rnd(20,38));g.stroke();
      }
      x=nx;y=ny;r+=step;ang+=rnd(-.24,.24);
      if(r>122)break;
    }
  }
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  return tex;
}
function spawnCrack(x,z,radius){
  if(!crackTex)crackTex=makeCrackTex();
  while(cracks.length>=10){const old=cracks.shift();scene.remove(old.mesh);old.mesh.material.dispose();}
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),
    new THREE.MeshBasicMaterial({map:crackTex,transparent:true,opacity:.9,depthWrite:false}));
  mesh.rotation.set(-Math.PI/2,0,rnd(0,Math.PI*2));
  mesh.position.set(x-WORLD.w/2,3.2,z-WORLD.h/2);
  mesh.scale.set(radius*2.15,radius*2.15,1);
  mesh.renderOrder=1;
  scene.add(mesh);
  cracks.push({mesh,t:0,life:3.1});
}
function spawnDebris(x,z,n,scale){
  for(let i=0;i<n;i++){
    while(debris.length>=90){const old=debris.shift();scene.remove(old.mesh);}
    const mesh=new THREE.Mesh(BOX,mat(DEBRIS_COLORS[irnd(0,DEBRIS_COLORS.length-1)],.9));
    const sz=rnd(5,14)*(scale||1);
    mesh.scale.set(sz*rnd(.7,1.5),sz*rnd(.55,1),sz*rnd(.7,1.4));
    mesh.castShadow=false;mesh.receiveShadow=false;
    const ang=rnd(0,Math.PI*2),rr=rnd(24,88)*(scale||1);
    mesh.position.set(x+Math.cos(ang)*rr-WORLD.w/2,rnd(8,30),z+Math.sin(ang)*rr-WORLD.h/2);
    mesh.rotation.set(rnd(0,3),rnd(0,3),rnd(0,3));
    scene.add(mesh);
    const sp=rnd(150,430)*(scale||1);
    debris.push({mesh,x:x+Math.cos(ang)*rr,h:mesh.position.y,z:z+Math.sin(ang)*rr,
      vx:Math.cos(ang)*sp,vh:rnd(240,520)*(scale||1),vz:Math.sin(ang)*sp,
      rx:rnd(-7,7),ry:rnd(-7,7),rz:rnd(-7,7),t:0,life:rnd(1.15,1.7),bounced:false});
  }
}
function updateStompFx(dt){
  for(let i=debris.length-1;i>=0;i--){
    const d=debris[i];d.t+=dt;
    if(d.t>=d.life){scene.remove(d.mesh);debris.splice(i,1);continue;}
    d.vh-=760*dt;
    d.x+=d.vx*dt;d.h+=d.vh*dt;d.z+=d.vz*dt;
    if(d.h<7){d.h=7;
      if(!d.bounced&&d.vh<-120){d.vh*=-.34;d.vx*=.62;d.vz*=.62;d.bounced=true;}
      else{d.vh=0;d.vx*=.8;d.vz*=.8;d.rx*=.7;d.ry*=.7;d.rz*=.7;}}
    d.mesh.position.set(d.x-WORLD.w/2,d.h,d.z-WORLD.h/2);
    d.mesh.rotation.x+=d.rx*dt;d.mesh.rotation.y+=d.ry*dt;d.mesh.rotation.z+=d.rz*dt;
    const fade=clamp((d.life-d.t)/.35,0,1);
    if(fade<1)d.mesh.scale.multiplyScalar(.92);
  }
  for(let i=cracks.length-1;i>=0;i--){
    const c=cracks[i];c.t+=dt;
    c.mesh.material.opacity=.9*clamp(1-c.t/c.life,0,1);
    if(c.t>=c.life){scene.remove(c.mesh);c.mesh.geometry.dispose();c.mesh.material.dispose();cracks.splice(i,1);}
  }
}
function clearStompFx(){
  for(const d of debris)scene.remove(d.mesh);debris.length=0;
  for(const c of cracks){scene.remove(c.mesh);c.mesh.geometry.dispose();c.mesh.material.dispose();}
  cracks.length=0;
}
/* One shared stomp impact for gameplay, cinematic, startup and remote
   multiplayer stomps. Shake and sound scale with distance from the
   local kaiju; Gamera's belly-flop is the biggest. */
function stompImpact(a,scale){
  if(!a)return;
  const cfg=KAIJU[a.kind]||{stompR:150};
  const big=a.kind==='gamera',s=scale||1;
  const R=(cfg.stompR+(big?98:58))*s;
  spawnRing(a.x,4,a.y,R,big?'#ff8a3c':'#ffb450',false);
  spawnRing(a.x,4,a.y,R*1.4,'#ffe0b2',false,.13);
  spawnRing(a.x,4,a.y,R*1.82,'#ffffff',false,.27);
  spawnCrack(a.x,a.y,R*1.02);
  spawnFlash(a.x,32,a.y,(big?305:238)*s,'#ffb74d');
  dust(a.x,a.y,Math.round((big?58:40)*s),true,10);
  burst(a.x,26,a.y,Math.round((big?56:44)*s),
    ['#a1887f','#8d6e63','#d7ccc8','#ffb74d'],405,1.3,385);
  const n=big?46:34; /* dust shockwave hugging the ground */
  for(let i=0;i<n;i++){
    const ang=i/n*Math.PI*2+rnd(-.06,.06),sp=rnd(300,565)*s;
    spawnP(a.x+Math.cos(ang)*52*s,rnd(6,34),a.y+Math.sin(ang)*52*s,
      Math.cos(ang)*sp,rnd(16,92),Math.sin(ang)*sp,rnd(.5,1),
      ['#d7ccc8','#c9beb2','#ffb74d'][irnd(0,2)],185,false);
  }
  spawnDebris(a.x,a.y,big?30:22,s);
  fireP(a.x,22,a.y,big?14:9);
  const d=(G&&G.kaiju)?Math.hypot(a.x-G.kaiju.x,a.y-G.kaiju.y):0;
  const vol=clamp(1-d/1500,.14,1);
  if(G)shakeNear(a.x,a.y,(big?20:16)*s);
  SFX.stomp((big?1.28:1.05)*s*vol);
  if(vol>.34)setTimeout(()=>SFX.crumble(),95);
}
/* projectile meshes */
function buildProjectileMesh(p){
  const g=new THREE.Group();
  if(p.kind==='fireball'){
    const sc=p.size||1;
    const core=sph(g,'#ffe082',0,0,0,17*sc,17*sc,17*sc,.3);
    core.material=mat('#ffe082',.3,0,{emissive:new THREE.Color('#ffb300'),emissiveIntensity:2.4});
    core.castShadow=false;
    const shell=sph(g,'#ff6d00',0,0,0,27*sc,27*sc,27*sc,.35);
    shell.material=mat('#ff6d00',.35,0,{emissive:new THREE.Color('#ff5722'),emissiveIntensity:1.7,transparent:true,opacity:.72});
    shell.castShadow=false;p.flame=shell;
    const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:SOFT,color:0xff8a3c,transparent:true,
      opacity:.85,depthWrite:false,blending:THREE.AdditiveBlending}));
    glow.scale.set(150*sc,150*sc,1);g.add(glow);
  }else if(p.kind==='shell'){
    const m=sph(g,'#ffd54f',0,0,0,7,4.6,11,.3);
    m.material=mat('#ffd54f',.3,0,{emissive:new THREE.Color('#ff9800'),emissiveIntensity:1.8});
    m.castShadow=false;
  }else if(p.kind==='bomb'){
    sph(g,'#37474f',0,0,0,13,13,19,.5);
    box(g,'#e53935',0,0,-18,26,26,5,0,0,.78,.55);
  }else{
    cyl(g,p.friendly?'#eef3f6':'#ffccbc',0,0,0,7,7,34,Math.PI/2,0,0,14,.35,.55);
    cone(g,p.friendly?'#aebcc4':'#d84315',0,0,25,7,17,Math.PI/2,0,0,14,.4);
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2;
      box(g,p.friendly?'#c3cfd6':'#d84315',Math.cos(a)*9,Math.sin(a)*9,-15,3,13,13,0,0,a,.45);
    }
    const fl=cone(g,'#ff9a3c',0,0,-27,6.4,22,-Math.PI/2,0,0,12,.4);
    fl.material=mat('#ff9a3c',.4,0,{emissive:new THREE.Color('#ff7a00'),emissiveIntensity:1.8,transparent:true,opacity:.92});
    fl.castShadow=false;p.flame=fl;
  }
  scene.add(g);p.mesh=g;
}

