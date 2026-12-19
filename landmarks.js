/* Kaiju Rampage 3D v1.6.2 — landmarks.js: landmark models */
"use strict";
function beacon(parent,x,y,z,color){
  const m=sph(parent,color,x,y,z,7);
  m.material=mat(color,.4,0,{emissive:new THREE.Color(color),emissiveIntensity:1.4});
  sceneAnims.push(t=>{m.material.emissiveIntensity=.6+Math.abs(Math.sin(t*2.6))*1.8;const s=6+Math.sin(t*5)*1.4;m.scale.set(s,s,s);});
  return m;
}
/* straight beam between two points (lattice legs, spokes, cables) */
function beam(p,color,x1,y1,z1,x2,y2,z2,r,rough,metal){
  const a=new THREE.Vector3(x1,y1,z1),c=new THREE.Vector3(x2,y2,z2);
  const d=c.clone().sub(a),len=d.length();
  const m=add(p,new THREE.CylinderGeometry(r,r,len,8),
    mat(color,rough==null?.55:rough,metal||0),
    (x1+x2)/2,(y1+y2)/2,(z1+z2)/2);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
  return m;
}
function dome(p,color,x,y,z,r,h,rough){
  const d=sph(p,color,x,y,z,r,h==null?r*.92:h,r,rough==null?.6:rough);
  return d;
}
function clockFace(p,x,y,z,r,ry){
  const f=cyl(p,'#ffffff',x,y,z,r,r,5,Math.PI/2,0,0,26,.4);
  if(ry)f.rotation.set(0,ry,Math.PI/2);
  const rim2=add(p,new THREE.TorusGeometry(r,2.6,8,30),mat('#37474f',.45,.3),x,y,z,0,ry||0,0);
  const hz=ry?0:4,hx=ry?4:0;
  box(p,'#263238',x+hx,y+r*.3,z+hz,3.4,r*.62,2.4,0,ry||0,0);
  box(p,'#263238',x+hx+(ry?0:r*.26),y,z+hz+(ry?r*.26:0),r*.55,3.4,2.4,0,ry||0,0);
  return f;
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
    /* ===== PARIS ===== */
    case 'eiffel':{
      const iron='#7a5c3e',iron2='#93765a';
      /* four splayed lattice legs curving into the shaft */
      for(const sx of[-1,1])for(const sz of[-1,1]){
        beam(g,iron,sx*74,0,sz*74,sx*40,96,sz*40,8.5,.6,.25);
        beam(g,iron,sx*40,96,sz*40,sx*22,178,sz*22,6.5,.6,.25);
        box(g,iron2,sx*74,7,sz*74,30,14,30);
      }
      for(const lvl of[[52,60],[96,44],[140,32],[178,25]]){
        const y=lvl[0],w=lvl[1];
        box(g,iron2,0,y,w,7,7);box(g,iron2,0,y,-w,7,7);
        box(g,iron2,w,y,0,7,7,2*w);box(g,iron2,-w,y,0,7,7,2*w);
        box(g,iron,0,y,w,2*w,5,5);box(g,iron,0,y,-w,2*w,5,5);
      }
      /* the great arch between the legs */
      const arch=add(g,new THREE.TorusGeometry(56,6,8,26,Math.PI),mat(iron,.6,.25),0,26,62);
      const arch2=add(g,new THREE.TorusGeometry(56,6,8,26,Math.PI),mat(iron,.6,.25),0,26,-62);
      box(g,iron2,0,100,0,104,13,104);           /* first floor */
      box(g,iron2,0,182,0,62,11,62);             /* second floor */
      for(const sx of[-1,1])for(const sz of[-1,1])
        beam(g,iron,sx*22,178,sz*22,sx*9,262,sz*9,5,.6,.25);
      box(g,iron2,0,266,0,34,10,34);             /* summit deck */
      cyl(g,iron,0,292,0,2.2,6,46,0,0,0,10,.6,.25);
      beacon(g,0,320,0,'#ffd54f');
      const spark=sph(g,'#fff59d',0,182,34,7);
      spark.material=mat('#fff59d',.35,0,{emissive:new THREE.Color('#ffd54f'),emissiveIntensity:1.5});
      sceneAnims.push(t=>{spark.material.emissiveIntensity=.7+Math.abs(Math.sin(t*3.4))*1.7;});
      break;}
    case 'arc':{
      const stone='#e8dcc0',stone2='#d8c8a4';
      for(const sx of[-1,1])box(g,stone,sx*58,62,0,52,124,58);
      box(g,stone,0,140,0,172,38,62);
      box(g,stone2,0,164,0,184,12,70);
      box(g,stone2,0,8,0,196,16,84);
      /* dark vaulted opening + inner arch */
      box(g,'#4a4038',0,58,0,62,116,64);
      const vault=add(g,new THREE.TorusGeometry(31,7,8,22,Math.PI),mat(stone2,.7),0,86,33);
      const vault2=add(g,new THREE.TorusGeometry(31,7,8,22,Math.PI),mat(stone2,.7),0,86,-33);
      for(const sx of[-1,1]){ /* sculptural relief panels */
        box(g,'#f2e8ce',sx*58,74,31,36,66,4);
        sph(g,'#c9b384',sx*58,88,34,11,15,4,.7);
        box(g,'#f2e8ce',sx*58,140,33,40,24,4);
      }
      for(let i=-3;i<=3;i++)box(g,stone2,i*24,176,0,10,14,54);
      break;}
    case 'notredame':{
      const stone='#e6d7b8',roof='#6b7a8d';
      box(g,stone,0,44,-24,150,88,120);                       /* nave */
      const naveRoof=cone(g,roof,0,112,-24,86,52,0,Math.PI/4,0,4,.75);
      naveRoof.scale.z=1.35;
      for(const sx of[-1,1]){                                  /* twin flat towers */
        box(g,stone,sx*46,86,42,58,172,44);
        box(g,'#d8c8a4',sx*46,176,42,66,10,52);
        for(const ax of[-13,13]){
          box(g,'#3e4a5a',sx*46+ax,128,65,15,52,4);
          cone(g,'#3e4a5a',sx*46+ax,158,65,9,14,0,Math.PI/4,0,4);
        }
        sph(g,'#9a8a72',sx*72,182,60,6,8,6,.8);               /* gargoyle-ish */
      }
      box(g,stone,0,52,42,40,104,44);
      const rose=cyl(g,'#7e57c2',0,92,65,19,19,5,Math.PI/2,0,0,26,.35);
      rose.material=mat('#7e57c2',.35,0,{emissive:new THREE.Color('#5e35b1'),emissiveIntensity:.55});
      add(g,new THREE.TorusGeometry(19,3,8,28),mat('#d8c8a4',.7),0,92,66);
      for(const dx of[-46,0,46]){                              /* three doors */
        box(g,'#4a3428',dx,26,65,24,52,4);
        cone(g,'#d8c8a4',dx,58,65,17,16,0,Math.PI/4,0,4);
      }
      cone(g,roof,0,168,-30,13,74,0,0,0,12,.6);                /* flèche spire */
      beacon(g,0,208,-30,'#ffd54f');
      for(const sx of[-1,1])for(let i=0;i<3;i++)               /* flying buttresses */
        beam(g,stone,sx*82,10,-64+i*42,sx*66,74,-64+i*42,5,.75);
      break;}
    case 'louvre':{
      const stone='#e8dcc0',roof='#5d6d7e';
      box(g,stone,0,42,-64,300,84,52);
      const r1=box(g,roof,0,94,-64,308,22,58);
      for(const sx of[-1,1]){
        box(g,stone,sx*128,42,6,52,84,150);
        box(g,roof,sx*128,94,6,58,22,158);
        for(let i=0;i<4;i++)box(g,'#3e4a5a',sx*128,46,-46+i*36,54,40,16);
      }
      for(let i=-6;i<=6;i++)if(i)box(g,'#3e4a5a',i*21,46,-36,13,44,5);
      dome(g,roof,0,108,-64,34,40,.65);
      cyl(g,stone,0,146,-64,3,5,26,0,0,0,10);
      /* the glass pyramid in the courtyard */
      const pyr=cone(g,'#9fd8ef',0,44,42,62,88,0,Math.PI/4,0,4,.18);
      pyr.material=mat('#9fd8ef',.18,.25,{transparent:true,opacity:.78,
        emissive:new THREE.Color('#4fc3f7'),emissiveIntensity:.32});
      for(const a of[Math.PI/4,3*Math.PI/4,5*Math.PI/4,7*Math.PI/4])
        beam(g,'#546e7a',Math.cos(a)*62,2,42+Math.sin(a)*62,0,88,42,2.6,.4,.5);
      box(g,'#546e7a',0,4,42,96,7,96,0,Math.PI/4,0);
      break;}
    case 'sacre':{
      const white='#f5f0e6',white2='#e6ddcb';
      cone(g,'#7fae7a',0,16,0,150,34,0,0,0,26,.9);            /* Montmartre mound */
      for(let i=0;i<3;i++)box(g,white2,0,10+i*9,86-i*13,150-i*26,9,26);
      box(g,white,0,74,0,150,92,96);
      for(const dx of[-48,0,48]){
        box(g,'#4a4238',dx,58,49,26,62,5);
        cone(g,white2,dx,96,49,18,18,0,Math.PI/4,0,4);
      }
      cyl(g,white,0,140,0,42,46,42,0,0,0,24,.65);             /* drum */
      for(let i=0;i<10;i++){const a=i/10*Math.PI*2;
        box(g,'#5a6a7a',Math.cos(a)*44,140,Math.sin(a)*44,9,26,5,0,-a,0);}
      dome(g,white,0,182,0,44,58,.6);                          /* great dome */
      cyl(g,white2,0,238,0,9,13,26,0,0,0,14);
      cone(g,'#8a9a8d',0,262,0,11,26,0,0,0,14,.6);
      for(const sx of[-1,1]){
        cyl(g,white,sx*62,118,18,22,25,52,0,0,0,18,.65);
        dome(g,white,sx*62,150,18,23,30,.6);
        cone(g,'#8a9a8d',sx*62,182,18,6,22,0,0,0,10,.6);
      }
      break;}
    case 'pantheon':{
      const stone='#e2d4b8',roof='#6b7a8d';
      box(g,stone,0,36,-14,170,72,120);
      box(g,'#d2c2a0',0,8,52,196,16,44);
      for(let i=0;i<8;i++)cyl(g,'#f2e8ce',-77+i*22,52,58,6.5,7.5,78,0,0,0,12,.65);
      box(g,stone,0,96,58,186,14,30);
      const ped=cone(g,stone,0,118,58,96,34,0,Math.PI/4,0,4,.7);
      ped.scale.set(1,1,.2);
      cyl(g,stone,0,118,-14,46,50,44,0,0,0,26,.65);
      for(let i=0;i<12;i++){const a=i/12*Math.PI*2;
        cyl(g,'#f2e8ce',Math.cos(a)*48,118,-14+Math.sin(a)*48,4,4.6,44,0,0,0,8,.65);}
      dome(g,roof,0,162,-14,48,56,.6);
      cyl(g,stone,0,216,-14,8,12,24,0,0,0,12);
      cone(g,roof,0,240,-14,10,26,0,0,0,12,.6);
      break;}
    /* ===== LONDON ===== */
    case 'bigben':{
      const stone='#d9c49a',stone2='#c4ab7c',roof='#4a5a68';
      box(g,stone,52,44,0,210,88,58);                          /* Houses of Parliament */
      box(g,roof,52,94,0,216,16,64);
      for(let i=0;i<7;i++){
        box(g,'#3e4a5a',-28+i*27,48,30,14,52,4);
        cone(g,stone2,-28+i*27,112,0,8,26,0,0,0,8,.7);
      }
      box(g,stone,-86,118,0,56,236,56);                        /* Elizabeth Tower */
      box(g,stone2,-86,196,0,64,14,64);
      clockFace(g,-86,168,29,21);
      clockFace(g,-86,168,-29,21);
      for(const sx of[-1,1])for(const sz of[-1,1])
        cone(g,roof,-86+sx*26,222,sz*26,8,34,0,0,0,8,.65);
      cone(g,roof,-86,248,0,34,76,0,Math.PI/4,0,4,.65);
      cyl(g,'#8a6d3b',-86,292,0,1.8,3,26,0,0,0,8,.5,.4);
      beacon(g,-86,308,0,'#ffd54f');
      break;}
    case 'towerbridge':{
      const stone='#d8cfb8',blue='#4a90c9',roof='#3d6a8d';
      box(g,'#546e7a',0,34,0,360,12,52,.5,.3);                 /* deck over the Thames */
      box(g,blue,0,44,-25,360,9,5);box(g,blue,0,44,25,360,9,5);
      for(const sx of[-1,1]){
        box(g,stone,sx*104,86,0,54,172,58);
        box(g,'#c9bda0',sx*104,150,0,62,13,66);
        for(const tx of[-19,19])for(const tz of[-19,19]){
          cyl(g,stone,sx*104+tx,178,tz,9,11,44,0,0,0,12,.7);
          cone(g,roof,sx*104+tx,216,tz,12,36,0,0,0,12,.6);
        }
        cone(g,roof,sx*104,196,0,30,52,0,Math.PI/4,0,4,.6);
        box(g,'#3e4a5a',sx*104,96,30,20,44,4);
        box(g,'#3e4a5a',sx*104,40,30,24,52,4);                 /* arch opening */
        /* suspension cables to the banks */
        for(const zz of[-24,24]){
          beam(g,blue,sx*104,168,zz,sx*182,44,zz,3.2,.45,.4);
          beam(g,blue,sx*104,168,zz,0,58,zz,3.2,.45,.4);
        }
      }
      box(g,blue,0,158,-17,160,17,14);                         /* high walkways */
      box(g,blue,0,158,17,160,17,14);
      box(g,'#bfe3f5',0,158,-25,160,10,3,.25);
      box(g,'#bfe3f5',0,158,25,160,10,3,.25);
      break;}
    case 'londoneye':{
      const white='#eceff1';
      for(const sx of[-1,1])beam(g,'#90a4ae',sx*66,0,0,0,148,0,7,.5,.4);
      beam(g,'#90a4ae',0,148,0,0,148,44,6,.5,.4);
      box(g,'#b0bec5',0,7,26,120,14,72);
      const wheel=new THREE.Group();wheel.position.set(0,148,0);g.add(wheel);
      const rimM=add(wheel,new THREE.TorusGeometry(122,4.6,10,56),mat(white,.4,.35),0,0,0);
      const rim2=add(wheel,new THREE.TorusGeometry(122,2.6,8,56),mat('#b0bec5',.45,.35),0,0,13);
      const caps=[];
      for(let i=0;i<12;i++){
        const a=i/12*Math.PI*2,cx=Math.cos(a)*122,cy=Math.sin(a)*122;
        beam(wheel,'#cfd8dc',0,0,0,cx,cy,0,2,.45,.35);
        const cap=new THREE.Group();cap.position.set(cx,cy,0);wheel.add(cap);
        const pod=sph(cap,'#bfe3f5',0,-13,0,17,13,15,.25);
        pod.material=mat('#bfe3f5',.25,.15,{transparent:true,opacity:.92});
        box(cap,'#e53935',0,-24,0,26,6,22);
        caps.push(cap);
      }
      sph(wheel,'#e53935',0,0,4,15,15,12,.45);
      sceneAnims.push(t=>{ /* slow rotation, pods stay upright */
        wheel.rotation.z=t*.055;
        for(const c of caps)c.rotation.z=-t*.055;
      });
      break;}
    case 'stpauls':{
      const stone='#e8e0cc',stone2='#d5c9ac',lead='#5d6d7e';
      box(g,stone,0,40,0,220,80,104);
      const naveRoof=box(g,lead,0,88,0,226,17,110);
      for(let i=-4;i<=4;i++)if(i)box(g,'#3e4a5a',i*23,44,53,13,48,4);
      for(const sx of[-1,1]){                                  /* west towers */
        box(g,stone,sx*92,66,38,40,132,40);
        cyl(g,stone2,sx*92,142,38,17,19,22,0,0,0,16,.65);
        dome(g,lead,sx*92,162,38,18,24,.6);
        cone(g,lead,sx*92,190,38,5,24,0,0,0,10,.6);
      }
      cyl(g,stone,0,116,0,54,58,48,0,0,0,28,.65);              /* drum */
      for(let i=0;i<14;i++){const a=i/14*Math.PI*2;
        cyl(g,'#f5efdd',Math.cos(a)*56,116,Math.sin(a)*56,4.4,5,48,0,0,0,8,.65);}
      dome(g,lead,0,168,0,56,66,.55);                          /* the great dome */
      cyl(g,stone2,0,230,0,13,17,26,0,0,0,16,.65);
      dome(g,lead,0,250,0,14,17,.55);
      sph(g,'#ffd54f',0,272,0,6,.35);
      break;}
    case 'buckingham':{
      const stone='#e6dcc4',stone2='#d2c4a4',roof='#6b7a8d';
      box(g,stone,0,46,-16,300,92,66);
      box(g,roof,0,99,-16,308,15,72);
      for(const sx of[-1,1]){
        box(g,stone,sx*138,42,34,58,84,110);
        box(g,roof,sx*138,90,34,64,14,116);
      }
      box(g,stone2,0,58,24,96,116,34);                         /* centre block */
      const ped=cone(g,stone2,0,126,24,58,28,0,Math.PI/4,0,4,.7);
      ped.scale.set(1,1,.34);
      for(let i=0;i<6;i++)cyl(g,'#f5efdd',-38+i*15.2,52,43,4.6,5.2,72,0,0,0,10,.65);
      for(let i=-6;i<=6;i++)if(Math.abs(i)>2)
        box(g,'#3e4a5a',i*22,50,18,12,46,4);
      cyl(g,'#8a6d3b',0,148,-8,2,2.6,52,0,0,0,8,.5,.4);
      const flag=box(g,'#c62828',17,166,-8,34,19,2.6);
      box(g,'#ffffff',17,166,-6.4,34,6,1);
      sceneAnims.push(t=>{flag.rotation.y=Math.sin(t*2.6)*.22;});
      for(let i=-7;i<=7;i++)cyl(g,'#263238',i*21,17,96,2,2,34,0,0,0,6,.6);
      box(g,'#ffd54f',0,36,96,320,5,5,.4,.5);
      cyl(g,'#eceff1',0,20,128,13,17,40,0,0,0,16,.6);          /* Victoria Memorial */
      sph(g,'#ffd54f',0,52,128,9,13,9,.35);
      break;}
    case 'shard':{
      const glass='#7fb6e8';
      const body=cone(g,glass,0,142,0,66,284,0,Math.PI/4,0,4,.2);
      body.scale.z=.82;
      body.material=mat(glass,.2,.3,{transparent:true,opacity:.94,
        emissive:new THREE.Color('#3d7ab8'),emissiveIntensity:.22});
      for(let i=0;i<6;i++){
        const y=34+i*42,w=58-i*7.4;
        box(g,'rgba(255,255,255,.85)',0,y,0,w*1.32,3.4,w*1.08,0,0,0,.3);
      }
      for(const sx of[-1,1])cone(g,glass,sx*13,292,0,13,44,0,Math.PI/4,0,4,.2);
      beacon(g,0,318,0,'#ff5252');
      box(g,'#b0bec5',0,9,0,118,18,96);
      break;}
    case 'towerlondon':{
      const stone='#d8cfb8',roof='#4a5a68';
      box(g,'#8fae7a',0,6,0,240,12,190);
      for(const sx of[-1,1])box(g,stone,sx*108,30,0,20,60,190);
      for(const sz of[-1,1])box(g,stone,0,30,sz*86,236,60,20);
      for(const sx of[-1,1])for(const sz of[-1,1]){
        cyl(g,stone,sx*108,44,sz*86,17,19,88,0,0,0,16,.7);
        cone(g,roof,sx*108,102,sz*86,21,30,0,0,0,16,.65);
      }
      box(g,'#f2ecd9',0,66,0,104,132,88);                      /* the White Tower */
      box(g,roof,0,138,0,112,13,96);
      for(const sx of[-1,1])for(const sz of[-1,1]){
        cyl(g,'#f2ecd9',sx*50,150,sz*42,13,15,62,0,0,0,14,.65);
        dome(g,roof,sx*50,188,sz*42,14,17,.6);
        sph(g,'#ffd54f',sx*50,208,sz*42,4.4,.35);
      }
      for(let i=-2;i<=2;i++)box(g,'#3e4a5a',i*19,76,45,11,42,4);
      cyl(g,'#8a6d3b',0,168,0,1.8,2.4,44,0,0,0,8,.5,.4);
      box(g,'#c62828',15,184,0,30,17,2.6);
      break;}
    /* ===== SAN FRANCISCO ===== */
    case 'goldengate':{
      const orange='#e64a19',orange2='#f26a2e';
      box(g,'#546e7a',0,42,0,430,11,46,.5,.3);                 /* deck across the strait */
      box(g,orange,0,52,-22,430,10,5);box(g,orange,0,52,22,430,10,5);
      for(const sx of[-1,1]){                                  /* the two great towers */
        for(const zz of[-19,19])box(g,orange,sx*118,104,zz,17,208,13);
        for(const y of[66,116,166,202])box(g,orange2,sx*118,y,0,15,13,52);
      }
      for(const zz of[-22,22]){
        const curve=new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(-215,52,zz),new THREE.Vector3(0,-34,zz),
          new THREE.Vector3(215,52,zz));
        /* main cable draped tower to tower (drawn as two spans + side spans) */
        const mid=new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(-118,208,zz),new THREE.Vector3(0,66,zz),
          new THREE.Vector3(118,208,zz));
        add(g,new THREE.TubeGeometry(mid,26,3.4,6),mat(orange,.5,.35),0,0,0);
        beam(g,orange,-215,52,zz,-118,208,zz,3.4,.5,.35);
        beam(g,orange,215,52,zz,118,208,zz,3.4,.5,.35);
        for(let i=-5;i<=5;i++){
          const p=mid.getPoint((i+5)/10);
          if(p.y>58)cyl(g,orange2,p.x,(p.y+48)/2,zz,1.5,1.5,p.y-48,0,0,0,6);
        }
      }
      beacon(g,-118,220,0,'#ff5252');beacon(g,118,220,0,'#ff5252');
      break;}
    case 'transamerica':{
      const stone='#ece5d8';
      const body=cone(g,stone,0,138,0,58,276,0,Math.PI/4,0,4,.55);
      body.scale.z=.8;
      for(let i=0;i<7;i++){
        const y=30+i*34,w=54-i*6.4;
        box(g,'rgba(120,140,160,.75)',0,y,0,w*1.3,3,w*1.04,0,0,0,.4);
      }
      box(g,stone,-52,150,0,17,150,34);                        /* the two wings */
      box(g,stone,52,150,0,17,150,34);
      cyl(g,'#b8ab90',0,292,0,2,5,44,0,0,0,10,.55);
      beacon(g,0,318,0,'#ff5252');
      box(g,'#cfc4ae',0,10,0,128,20,104);
      break;}
    case 'coit':{
      cone(g,'#8fae7a',0,15,0,128,32,0,0,0,24,.9);             /* Telegraph Hill */
      cyl(g,'#e8e0cc',0,104,0,25,34,176,0,0,0,22,.65);         /* fluted column */
      for(let i=0;i<12;i++){const a=i/12*Math.PI*2;
        box(g,'#d5c9ac',Math.cos(a)*30,104,Math.sin(a)*30,5,168,5,0,-a,0);}
      cyl(g,'#d5c9ac',0,196,0,31,28,18,0,0,0,22,.65);
      for(let i=0;i<8;i++){const a=i/8*Math.PI*2;
        box(g,'#4a4238',Math.cos(a)*29,196,Math.sin(a)*29,11,15,5,0,-a+Math.PI/2,0);}
      cyl(g,'#e8e0cc',0,212,0,27,30,14,0,0,0,22,.65);
      box(g,'#c9bda0',0,8,0,96,16,96);
      break;}
    case 'painted':{
      cone(g,'#8fae7a',0,10,-6,190,22,0,0,0,24,.9);
      const cols=['#f4a7b9','#a7d7c5','#f9d976','#b8a9e8','#8ecae6'];
      cols.forEach((col,i)=>{
        const x=-104+i*52;
        box(g,col,x,52,0,46,104,58);
        box(g,'#ffffff',x,30,30,34,58,7);                      /* bay window */
        box(g,'#5a7a8d',x,38,34,26,40,3,.3);
        box(g,'#ffffff',x,86,30,30,26,6);
        const roof=cone(g,'#6b5a6e',x,126,0,38,46,0,Math.PI/4,0,4,.7);
        roof.scale.z=1.15;
        box(g,'#ffffff',x,104,30,48,7,6);
        cyl(g,'#ffffff',x-15,16,34,3,3,32,0,0,0,8,.65);
        cyl(g,'#ffffff',x+15,16,34,3,3,32,0,0,0,8,.65);
        sph(g,'#66bb6a',x+20,16,44,11,13,11,.85);
      });
      break;}
    case 'lombard':{
      cone(g,'#8fae7a',0,52,0,150,106,0,0,0,24,.9);            /* Russian Hill */
      const cols=['#f4a7b9','#a7d7c5','#f9d976','#b8a9e8'];
      cols.forEach((col,i)=>{
        const x=i%2?96:-96,y=34+i*26;
        box(g,col,x,y,-34,44,62,48);
        const roof=cone(g,'#6b5a6e',x,y+42,-34,36,34,0,Math.PI/4,0,4,.7);
      });
      /* the famous zigzag switchbacks down the front */
      for(let i=0;i<6;i++){
        const y=104-i*16,dir=i%2?1:-1;
        const slab=box(g,'#8d6e63',dir*8,y,58,116,7,30,0,dir*.42,0,.85);
        box(g,'#e57373',dir*8,y+5,58,110,3.4,7,0,dir*.42,0,.8);
        for(let j=0;j<5;j++)
          sph(g,j%2?'#f48fb1':'#90caf9',-44+j*22+dir*8,y+8,72,6.5,5.5,6.5,.85);
      }
      const car=box(g,'#e53935',-30,116,58,20,12,30,0,.42,0,.45);
      box(g,'#caf0f8',-30,125,58,17,9,17,0,.42,0,.3);
      break;}
    case 'ferrybldg':{
      const stone='#e8dcc0',roof='#b5654d';
      box(g,stone,0,36,0,250,72,62);
      box(g,roof,0,79,0,258,15,70);
      for(let i=-5;i<=5;i++)if(i){
        box(g,'#3e4a5a',i*21,34,32,13,46,4);
        cone(g,'#d8c8a4',i*21,62,32,10,13,0,Math.PI/4,0,4);
      }
      box(g,stone,0,96,0,54,128,54);                           /* clock tower */
      box(g,'#d8c8a4',0,164,0,62,12,62);
      clockFace(g,0,138,28,19);
      clockFace(g,0,138,-28,19);
      cone(g,roof,0,196,0,40,56,0,Math.PI/4,0,4,.65);
      cyl(g,'#8a6d3b',0,232,0,1.8,3,24,0,0,0,8,.5,.4);
      box(g,'#c62828',14,240,0,28,15,2.6);
      box(g,'#8d6e63',0,6,58,220,12,44,0,0,0,.85);             /* pier */
      break;}
    case 'salesforce':{
      const glass='#8fb8d8';
      const body=cyl(g,glass,0,146,0,33,50,292,0,0,0,26,.22,.3);
      body.scale.z=.78;
      body.material=mat(glass,.22,.3,{transparent:true,opacity:.96,
        emissive:new THREE.Color('#4a7ab0'),emissiveIntensity:.2});
      for(let i=0;i<8;i++){
        const y=30+i*34,r=48-i*2.1;
        const ring=add(g,new THREE.TorusGeometry(r,1.7,6,30),
          mat('rgba(255,255,255,.85)',.35),0,y,0,Math.PI/2,0,0);
        ring.scale.y=.78;
      }
      cyl(g,'#bfe3f5',0,298,0,26,32,16,0,0,0,26,.3,.2);
      beacon(g,0,312,0,'#4dd8ff');
      box(g,'#b0bec5',0,9,0,116,18,92);
      break;}
    case 'alcatraz':{
      const rock=cone(g,'#a89a86',0,26,0,118,54,0,0,0,20,.95); /* the Rock */
      rock.scale.z=.72;
      cone(g,'#8fae7a',0,44,0,84,30,0,0,0,20,.9);
      box(g,'#e8ddc8',-8,74,-6,150,36,52);                     /* cellhouse */
      box(g,'#8d6e63',-8,97,-6,156,12,58);
      for(let i=-3;i<=3;i++)box(g,'#3e4a5a',-8+i*19,76,21,11,22,4);
      cyl(g,'#ffffff',64,96,18,11,14,92,0,0,0,16,.6);          /* lighthouse */
      cyl(g,'#263238',64,118,18,12.4,12.4,17,0,0,0,16,.6);
      cyl(g,'#263238',64,146,18,10,11,14,0,0,0,16,.6);
      const lamp=sph(g,'#fff59d',64,146,18,7);
      lamp.material=mat('#fff59d',.35,0,{emissive:new THREE.Color('#ffd54f'),emissiveIntensity:1.7});
      sceneAnims.push(t=>{lamp.material.emissiveIntensity=.8+Math.abs(Math.sin(t*1.7))*1.6;});
      cone(g,'#263238',64,160,18,12,16,0,0,0,16,.6);
      for(const sx of[-1,1])beam(g,'#78909c',-72+sx*16,52,34,-72+sx*9,104,34,3,.6,.3);
      cyl(g,'#b0bec5',-72,112,34,17,17,20,0,0,0,16,.55,.3);    /* water tower */
      cone(g,'#78909c',-72,128,34,19,14,0,0,0,16,.6);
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
/* new-city models are full bodies from the ground: baseH stays 0 for them */
const LM_LABEL_Y={liberty:212,empire:308,chrysler:276,wtc:338,icc:254,ifc:222,boc:252,tower:258,
  skytree:362,torii:176,castle:224,fuji:224,peak:248,buddha:242,bridge:206,ferry:198,times:198,shibuya:198,
  eiffel:352,arc:208,notredame:244,louvre:196,sacre:306,pantheon:286,
  bigben:342,towerbridge:262,londoneye:312,stpauls:308,buckingham:222,shard:352,towerlondon:246,
  goldengate:258,transamerica:352,coit:252,painted:184,lombard:176,ferrybldg:282,salesforce:346,alcatraz:206};
function buildBuildingMesh(b){
  const g=new THREE.Group();
  g.position.set(b.x-WORLD.w/2,2.4,b.y-WORLD.h/2); /* sit on the raised land mesh, not sunk into it */
  if(b.rot)g.rotation.y=b.rot;
  if(b.scale&&b.scale!==1)g.scale.setScalar(b.scale);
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
    /* per-city roofs: Paris grey mansard, London slate, SF colourful */
    const roofCol=sceneCityKey==='paris'?'#6b7280':sceneCityKey==='london'?'#5d6d7e'
      :sceneCityKey==='sf'?shadeHex(b.color,.72):shadeHex(b.color,1.22);
    if(sceneCityKey==='paris'||sceneCityKey==='sf'){
      const rf=cone(g,roofCol,0,b.h+11,0,Math.max(b.w,b.d)*.72,23,0,Math.PI/4,0,4,.8);
      rf.scale.set(b.w/Math.max(b.w,b.d),1,b.d/Math.max(b.w,b.d));
    }else box(g,roofCol,0,b.h+3.5,0,b.w+7,7,b.d+7);
    if(b.h>150)box(g,'#b0bec5',rnd(-16,16),b.h+15,rnd(-12,12),26,17,22);
    if(sceneCityKey==='paris'&&b.seed%3<1){ /* café awning */
      const awn=['#c62828','#2e7d32','#1565c0','#ef6c00'][Math.floor(b.seed)%4];
      box(g,awn,0,26,b.d/2+9,b.w*.72,4,20,-.42,0,0,.8);
      box(g,'#fff8e1',0,13,b.d/2+3,b.w*.6,20,4);
    }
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
    /* floating HP bar (battle modes) under the name label: one
       billboarded group, fill coplanar with the black backing */
    const barG=makeHpBar(170,17,164,11,.78);
    barG.position.y=ly-42;barG.visible=false;
    const starC=document.createElement('canvas');starC.width=starC.height=96;
    const sg2=starC.getContext('2d');sg2.font='72px sans-serif';sg2.textAlign='center';sg2.fillText('⭐',48,74);
    const starTex=new THREE.CanvasTexture(starC);starTex.colorSpace=THREE.SRGBColorSpace;
    const star=new THREE.Mesh(new THREE.PlaneGeometry(34,34),
      new THREE.MeshBasicMaterial({map:starTex,transparent:true,depthWrite:false}));
    star.position.set(-104,0,.7);star.renderOrder=21;barG.add(star);
    g.add(barG);b.hpBar=barG;b.hpBarFg=barG.userData.fg;
    /* respawn countdown shown over the rubble in battle modes */
    const tc=document.createElement('canvas');tc.width=320;tc.height=96;
    const tsp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(tc),transparent:true,depthWrite:false}));
    tsp.scale.set(215,64,1);tsp.position.y=118;tsp.visible=false;g.add(tsp);
    b.timerSp=tsp;b.timerCanvas=tc;b.timerShown=-1;
  }
  return g;
}
