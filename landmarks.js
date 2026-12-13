/* Kaiju Rampage 3D v1.1.1 — landmarks.js: landmark models */
"use strict";

function beacon(parent,x,y,z,color){
  const m=sph(parent,color,x,y,z,7);
  m.material=mat(color,.4,0,{emissive:new THREE.Color(color),emissiveIntensity:1.4});
  sceneAnims.push(t=>{m.material.emissiveIntensity=.6+Math.abs(Math.sin(t*2.6))*1.8;const s=6+Math.sin(t*5)*1.4;m.scale.set(s,s,s);});
  return m;
}
function buildLandmarkTop(g,b){
  const top=b.baseH;
  switch(b.type){
    case 'liberty':{
      box(g,'#8d9e8b',0,16,0,86,32,86);
      cyl(g,'#7fc8a9',0,top*.52,0,17,34,top*.95,0,0,0,20,.55);
      sph(g,'#8fd4b5',0,top+16,0,21,23,21,.55);
      for(let i=0;i<7;i++){const a=(i/6-.5)*2.1;
        cone(g,'#7fc8a9',Math.sin(a)*19,top+40+Math.cos(a)*6,0,4.5,30,0,0,-a*1.15);}
      cyl(g,'#7fc8a9',30,top-6,10,7,9,64,0,0,-.65);
      const flame=sph(g,'#ffb74d',52,top+30,10,11,16,11);
      flame.material=mat('#ffb74d',.4,0,{emissive:new THREE.Color('#ff9800'),emissiveIntensity:1.6});
      sceneAnims.push(t=>{const s=1+Math.sin(t*9)*.13;flame.scale.set(11*s,16*(2-s)*.9+4,11*s);});
      sph(g,'#263238',-8,top+18,19,3,4,2);sph(g,'#263238',8,top+18,19,3,4,2);
      break;}
    case 'empire':{
      box(g,'#d7ccc8',0,top+26,0,64,52,64);
      box(g,'#e6ddd6',0,top+72,0,42,44,42);
      cyl(g,'#bcaaa4',0,top+128,0,3,9,72);
      beacon(g,0,top+168,0,'#ff5252');
      break;}
    case 'chrysler':{
      cyl(g,'#cfd8dc',0,top+38,0,10,34,78,0,0,0,24,.35,.55);
      for(let i=0;i<4;i++){const r=30-i*6.4;
        add(g,new THREE.TorusGeometry(r,2.6,8,28),mat('#90a4ae',.35,.6),0,top+8+i*19,0,Math.PI/2,0,0);}
      cyl(g,'#78909c',0,top+102,0,1.6,4,58,0,0,0,10,.35,.6);
      beacon(g,0,top+134,0,'#ffd54f');
      break;}
    case 'wtc':case 'icc':case 'ifc':{
      const col=b.type==='ifc'?'#b0bec5':'#7fb6e8';
      const tw=cyl(g,col,0,top*.5+40,0,26,46,top+80,0,Math.PI/4,0,4,.22,.35);
      tw.scale.z=.78;
      for(let i=0;i<7;i++)box(g,'rgba(255,255,255,.85)',0,26+i*(top+52)/7,0,58-i*2.6,3,45-i*2,0,0,0,.3);
      if(b.type==='wtc'){cyl(g,'#eceff1',0,top+118,0,2.4,5,84);beacon(g,0,top+164,0,'#ff5252');}
      break;}
    case 'boc':{
      const bh=top+60,bw=66,braceAng=Math.atan2(bw,bh),braceLen=Math.hypot(bw,bh);
      box(g,'#eceff1',0,bh/2,0,bw,bh,66,0,0,0,.4);
      for(const zz of[-34,34]){
        for(const s of[-1,1])
          box(g,'#546e7a',0,bh/2,zz,7,braceLen,4,0,0,s*braceAng,.4);
        for(const fy of[1/3,2/3])box(g,'#546e7a',0,bh*fy,zz,68,6,4);
      }
      cone(g,'#546e7a',0,top+84,0,20,52,0,Math.PI/4,0,4);
      break;}
    case 'tower':{
      for(const sx of[-1,1])for(const sz of[-1,1])
        cyl(g,'#e53935',sx*24,top*.5,sz*24,4.5,6,top+26,sz*.19,0,-sx*.19,10,.5);
      for(let i=0;i<4;i++){const y=22+i*top/4,w=72-i*15;
        box(g,'#e53935',0,y,0,w,5,5);box(g,'#e53935',0,y,0,5,5,w);}
      box(g,'#ffffff',0,top*.68,0,52,26,52);
      box(g,'#81d4fa',0,top*.68+2,0,54,12,54,0,0,0,.25);
      cyl(g,'#e53935',0,top+34,0,3,5,76);
      beacon(g,0,top+76,0,'#ffd54f');
      break;}
    case 'skytree':{
      cyl(g,'#b0bec5',0,top*.5,0,11,34,top,0,0,0,14,.4,.4);
      const wire=add(g,new THREE.CylinderGeometry(13,37,top,10,7,true),
        new THREE.MeshBasicMaterial({color:0x78909c,wireframe:true,transparent:true,opacity:.5}),0,top*.5,0);
      wire.castShadow=false;
      cyl(g,'#eceff1',0,top*.72,0,34,34,20,0,0,0,26,.4);
      cyl(g,'#81d4fa',0,top*.72+3,0,35,35,9,0,0,0,26,.25);
      cyl(g,'#eceff1',0,top*.9,0,24,24,17,0,0,0,24,.4);
      cyl(g,'#78909c',0,top+38,0,2.2,5,86);
      beacon(g,0,top+84,0,'#ff8a65');
      break;}
    case 'torii':{
      for(const sx of[-1,1])cyl(g,'#d84315',sx*52,62,0,11,13,124,0,0,0,16,.55);
      box(g,'#e64a19',0,132,0,168,17,20);
      box(g,'#d84315',0,104,0,132,13,15);
      box(g,'#bf360c',0,118,0,15,34,13);
      break;}
    case 'castle':{
      const tiers=[[112,44],[86,40],[60,36]];
      let y=0;
      tiers.forEach((tr,i)=>{
        box(g,'#eceff1',0,y+tr[1]/2,0,tr[0],tr[1],tr[0]*.82);
        const roof=cone(g,'#37474f',0,y+tr[1]+17,0,tr[0]*.78,36,0,Math.PI/4,0,4,.7);
        roof.scale.z=.82;
        y+=tr[1]+22;
      });
      sph(g,'#ffd54f',-16,y+8,0,6,9,6,.35);sph(g,'#ffd54f',16,y+8,0,6,9,6,.35);
      break;}
    case 'fuji':case 'peak':{
      const col=b.type==='fuji'?'#8fa3d9':'#4e9a6b';
      cone(g,col,0,95,0,158,196,0,0,0,28,.85);
      if(b.type==='fuji')cone(g,'#ffffff',0,168,0,52,64,0,0,0,28,.7);
      else{
        box(g,'#ffffff',0,196,0,58,30,44);
        box(g,'#e53935',0,216,0,68,11,52);
        cyl(g,'#6d4c41',52,96,30,2.6,2.6,215,.62,0,-.48,8);
        const tram=box(g,'#ffd54f',86,42,52,26,20,26);
        sceneAnims.push(t=>{const u=(Math.sin(t*.35)+1)/2;
          tram.position.set(lerp(96,26,u),lerp(30,168,u),lerp(58,12,u));});
      }
      sph(g,'#263238',-17,74,104,5,6.6,4);sph(g,'#263238',17,74,104,5,6.6,4);
      break;}
    case 'buddha':{
      cyl(g,'#a1887f',0,16,0,72,84,32,0,0,0,26,.8);
      sph(g,'#8d9e8b',0,58,14,58,30,44,.75);
      sph(g,'#93a892',0,112,0,42,50,38,.75);
      sph(g,'#93a892',0,178,0,29,31,28,.75);
      for(let i=0;i<5;i++)sph(g,'#7c8f7a',-18+i*9,204-Math.abs(i-2)*4,0,7.4);
      sph(g,'#8d9e8b',-34,166,0,9,19,8,.75);sph(g,'#8d9e8b',34,166,0,9,19,8,.75);
      sph(g,'#263238',-11,182,26,3.2,2,2);sph(g,'#263238',11,182,26,3.2,2,2);
      break;}
    case 'bridge':{
      box(g,'#78909c',0,58,0,330,13,54,0,0,0,.5,.3);
      for(const sx of[-1,1]){
        box(g,'#90a4ae',sx*96,86,-19,17,176,15);box(g,'#90a4ae',sx*96,86,19,17,176,15);
        box(g,'#90a4ae',sx*96,150,0,17,14,54);
      }
      for(const zz of[-24,24]){
        const curve=new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(-168,64,zz),new THREE.Vector3(0,196,zz),new THREE.Vector3(168,64,zz));
        add(g,new THREE.TubeGeometry(curve,24,2.6,6),mat('#cfd8dc',.4,.5),0,0,0);
        for(let i=-6;i<=6;i++){
          const p=curve.getPoint((i+6)/12);
          cyl(g,'#b0bec5',p.x,(p.y+64)/2,zz,1.3,1.3,Math.max(4,p.y-64),0,0,0,6);
        }
      }
      break;}
    case 'ferry':case 'times':case 'shibuya':{
      if(b.type==='ferry'){ /* pier deck so the signs stand on something, not in the harbour */
        box(g,'#8d6e63',0,7,0,216,14,88,0,0,0,.85);
        box(g,'#a1887f',0,16,0,200,5,74,0,0,0,.85);
        for(const px of[-96,-32,32,96])for(const pz of[-34,34])
          cyl(g,'#6d4c41',px,-8,pz,5,5,34,0,0,0,10,.85);
      }
      const signs=b.type==='times'?['#ff4081','#00e5ff','#ffea00','#69f0ae']
        :b.type==='shibuya'?['#ff5252','#448aff','#ffd740','#e040fb']
        :['#2e7d32','#00838f','#ffd54f','#ffffff'];
      signs.forEach((col,i)=>{
        const x=-66+i*44,y=86+(i%2)*52;
        cyl(g,'#546e7a',x,y-52,0,4,5,104,0,0,0,10,.5,.4);
        const board=add(g,BOX,new THREE.MeshStandardMaterial({
          map:signTexture(b.type==='ferry'?'⛴':'★',col),roughness:.5,
          emissive:new THREE.Color(col),emissiveIntensity:.34}),x,y,0,0,(i-1.5)*.16,0,42,54,7);
        sceneAnims.push(t=>{board.material.emissiveIntensity=.26+Math.abs(Math.sin(t*2.2+i*1.7))*.4;});
      });
      break;}
  }
}
/* Landmark heights: baseH is the reference height each landmark model is
   built around in buildLandmarkTop. Only Empire State and Chrysler sit on a
   plain facade tower (their models are just the crown) — every other
   landmark model is a full body from the ground up, so putting a base tower
   under it swallows the model and leaves it looking stuck in the ground.
   Skytree's model is built around its full height, so baseH must not be 0. */
const LM_TOP={liberty:112,empire:112,chrysler:112,wtc:143,icc:143,ifc:112,boc:112,tower:150,skytree:245};
const LM_LABEL_Y={liberty:212,empire:308,chrysler:276,wtc:338,icc:254,ifc:222,boc:252,tower:258,
  skytree:362,torii:176,castle:224,fuji:224,peak:248,buddha:242,bridge:206,ferry:198,times:198,shibuya:198};
function buildBuildingMesh(b){
  const g=new THREE.Group();
  g.position.set(b.x-WORLD.w/2,2.4,b.y-WORLD.h/2); /* sit on the raised land mesh, not sunk into it */
  if(b.landmark){
    b.baseH=LM_TOP[b.type]||0;
    if(b.type==='empire'||b.type==='chrysler'){
      const m=add(g,BOX,new THREE.MeshStandardMaterial({map:facadeTexture(b.color),roughness:.75}),
        0,b.baseH/2,0,0,0,0,b.w,b.baseH,b.d);
      b.mat=m.material;
      box(g,shadeHex(b.color,1.25),0,b.baseH+4,0,b.w+10,9,b.d+10);
    }
    buildLandmarkTop(g,b);
  }else{
    const side=new THREE.MeshStandardMaterial({map:facadeTexture(b.color),roughness:.78});
    const geo=new THREE.BoxGeometry(b.w,b.h,b.d);
    const m=new THREE.Mesh(geo,side);
    m.position.y=b.h/2;m.castShadow=true;m.receiveShadow=true;
    g.add(m);b.mat=side;
    box(g,shadeHex(b.color,1.22),0,b.h+3.5,0,b.w+7,7,b.d+7);
    if(b.h>150)box(g,'#b0bec5',rnd(-16,16),b.h+15,rnd(-12,12),26,17,22);
  }
  // rubble (shown on collapse)
  const rubble=new THREE.Group();rubble.visible=false;
  const cols=['#9e9e9e','#757575',shadeHex(b.color,.72),'#bcaaa4'];
  for(let i=0;i<10;i++){
    const a=b.seed+i*2.4;
    const rock=add(rubble,new THREE.DodecahedronGeometry(rnd(11,22),0),mat(cols[i%4],.9),
      Math.cos(a)*b.w*.36,rnd(4,13),Math.sin(a)*b.d*.38,rnd(0,3),rnd(0,3),0,1,.62,1);
    rock.castShadow=true;
  }
  g.add(rubble);b.rubble=rubble;b.group=g;
  if(b.landmark){
    const sp=labelSprite(b.name);
    const ly=LM_LABEL_Y[b.type]||b.h+86;
    sp.position.set(0,ly,0);sp.visible=false;g.add(sp);b.label=sp;
    /* floating HP bar (battle modes) under the name label */
    const barG=new THREE.Group();barG.position.y=ly-42;barG.visible=false;
    const bg=new THREE.Sprite(new THREE.SpriteMaterial({color:0x1a1030,transparent:true,opacity:.78,depthWrite:false}));
    bg.scale.set(170,17,1);barG.add(bg);
    const fg=new THREE.Sprite(new THREE.SpriteMaterial({color:0x69f0ae,transparent:true,opacity:.97,depthWrite:false}));
    fg.scale.set(164,11,1);barG.add(fg);
    const starC=document.createElement('canvas');starC.width=starC.height=96;
    const sg2=starC.getContext('2d');sg2.font='72px sans-serif';sg2.textAlign='center';sg2.fillText('⭐',48,74);
    const star=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(starC),transparent:true,depthWrite:false}));
    star.scale.set(34,34,1);star.position.set(-104,0,0);barG.add(star);
    g.add(barG);b.hpBar=barG;b.hpBarFg=fg;
    /* respawn countdown shown over the rubble in battle modes */
    const tc=document.createElement('canvas');tc.width=320;tc.height=96;
    const tsp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(tc),transparent:true,depthWrite:false}));
    tsp.scale.set(215,64,1);tsp.position.y=118;tsp.visible=false;g.add(tsp);
    b.timerSp=tsp;b.timerCanvas=tc;b.timerShown=-1;
  }
  return g;
}
