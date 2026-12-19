/* Kaiju Rampage 3D v1.6.2 — world.js: boats + building the 3D city scene */
"use strict";
function buildBoat(x,y,s,hull,sail){
  const g=new THREE.Group();
  g.position.set(x-WORLD.w/2,0,y-WORLD.h/2);g.scale.setScalar(s);
  const hullM=cyl(g,hull,0,8,0,17,26,88,Math.PI/2,0,0,4,.6);hullM.scale.x=1.7;
  box(g,'#ffffff',0,24,0,44,22,52);
  box(g,'#37474f',0,28,27,36,11,3);
  if(sail){
    cyl(g,'#6d4c41',0,62,0,2.6,3.2,92,0,0,0,8);
    const shape=new THREE.Shape();
    shape.moveTo(0,0);shape.lineTo(46,10);shape.lineTo(4,52);shape.closePath();
    const sailM=add(g,new THREE.ExtrudeGeometry(shape,{depth:2.4,bevelEnabled:false}),
      mat('#c62828',.7,0,{side:THREE.DoubleSide}),2,34,0);
    sailM.rotation.y=Math.PI/2;
  }
  const baseY=2,ph=rnd(0,9);
  sceneAnims.push(t=>{g.position.y=baseY+Math.sin(t*1.5+ph)*2.6;g.rotation.z=Math.sin(t*1.1+ph)*.035;});
  return g;
}
function buildScene(cityKey,kaijuKey,seed){
  if(worldGroup){
    scene.remove(worldGroup);
    worldGroup.traverse(o=>{
      if(o.geometry&&o.geometry!==SPH&&o.geometry!==BOX)o.geometry.dispose();
      if(o.material&&o.material.map&&o.material.map!==SOFT)o.material.map.dispose();
    });
  }
  facadeCache={};sceneAnims=[];sceneCityKey=cityKey;
  const city=CITIES[cityKey];
  scene.background=new THREE.Color(city.sky);
  scene.fog=new THREE.Fog(city.fog,2400,6400);
  sun.color.set(city.sun);rim.color.set(city.sun);
  worldGroup=new THREE.Group();scene.add(worldGroup);
  if(seed!=null)seededRng=mulberry32(seed);
  const data=buildWorldData(cityKey);
  data.buildings.forEach((b,i)=>b.id=i); /* stable building ids for multiplayer sync */
  // ocean + diorama base
  const ocean=add(worldGroup,new THREE.CircleGeometry(4600,40),
    mat(shadeHex(city.water,.82),.32,.05),0,-58,0,-Math.PI/2,0,0);
  ocean.castShadow=false;
  box(worldGroup,'#7a6248',0,-34,0,WORLD.w+110,64,WORLD.h+110,0,0,0,.95);
  box(worldGroup,shadeHex(city.ground,.92),0,-4,0,WORLD.w+46,9,WORLD.h+46,0,0,0,.9);
  const gtex=groundTexture(cityKey);
  const ground=add(worldGroup,new THREE.PlaneGeometry(WORLD.w,WORLD.h),
    new THREE.MeshStandardMaterial({map:gtex,roughness:.92}),0,.6,0,-Math.PI/2,0,0);
  ground.castShadow=false;
  /* raised land shapes in the true coastline outline, same map texture */
  const landMat=new THREE.MeshStandardMaterial({map:gtex,roughness:.92});
  for(const poly of city.land){
    const shape=new THREE.Shape();
    poly.forEach((q,i)=>{
      const sx=q[0]-WORLD.w/2,sy=WORLD.h/2-q[1];
      if(i)shape.lineTo(sx,sy);else shape.moveTo(sx,sy);
    });
    shape.closePath();
    const geo=new THREE.ShapeGeometry(shape);
    const pos=geo.attributes.position,uv=geo.attributes.uv;
    for(let i=0;i<pos.count;i++)
      uv.setXY(i,(pos.getX(i)+WORLD.w/2)/WORLD.w,(pos.getY(i)+WORLD.h/2)/WORLD.h);
    const landMesh=new THREE.Mesh(geo,landMat);
    landMesh.rotation.x=-Math.PI/2;landMesh.position.y=2.4;
    landMesh.receiveShadow=true;
    worldGroup.add(landMesh);
  }
  // animated water
  const waveC=document.createElement('canvas');waveC.width=waveC.height=128;
  const wg=waveC.getContext('2d');wg.clearRect(0,0,128,128);
  wg.strokeStyle='rgba(255,255,255,.75)';wg.lineWidth=4;wg.lineCap='round';
  for(let i=0;i<5;i++){wg.beginPath();wg.arc(14+i*26,26+(i%2)*52,13,Math.PI*1.08,Math.PI*1.72);wg.stroke();
    wg.beginPath();wg.arc(26+i*26,78-(i%2)*40,11,Math.PI*1.08,Math.PI*1.72);wg.stroke();}
  const waveTex=new THREE.CanvasTexture(waveC);
  waveTex.wrapS=waveTex.wrapT=THREE.RepeatWrapping;
  waveTex.repeat.set(16,11);
  const wp=add(worldGroup,new THREE.PlaneGeometry(WORLD.w,WORLD.h),
    new THREE.MeshBasicMaterial({color:new THREE.Color(city.water),transparent:true,opacity:.42,
      map:waveTex,depthWrite:false}),
    0,1.2,0,-Math.PI/2,0,0);
  wp.castShadow=false;wp.receiveShadow=false;
  sceneAnims.push((t,dt)=>{waveTex.offset.x+=dt*.012;waveTex.offset.y+=dt*.005;});
  /* real bridges where the real crossings are */
  for(const br of city.bridges){
    const ax=br.a[0],ay=br.a[1],bx=br.b[0],by=br.b[1];
    const dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy),ang=Math.atan2(dx,dy);
    const px=dy/len,pz=-dx/len,mx=(ax+bx)/2,my=(ay+by)/2;
    const railCol=cityKey==='paris'?'#d8c8a4':cityKey==='london'?'#4a90c9':cityKey==='sf'?'#90a4ae':'#e53935';
    box(worldGroup,'#90a4ae',mx-WORLD.w/2,11,my-WORLD.h/2,44,10,len+70,0,ang,0,.6,.2);
    box(worldGroup,railCol,mx+px*21-WORLD.w/2,21,my+pz*21-WORLD.h/2,4,13,len+70,0,ang,0);
    box(worldGroup,railCol,mx-px*21-WORLD.w/2,21,my-pz*21-WORLD.h/2,4,13,len+70,0,ang,0);
    if(br.towers){
      for(const u of[.3,.7]){
        const tx=ax+dx*u,ty=ay+dy*u;
        box(worldGroup,'#b0bec5',tx+px*24-WORLD.w/2,78,ty+pz*24-WORLD.h/2,13,156,13,0,ang,0,.5,.3);
        box(worldGroup,'#b0bec5',tx-px*24-WORLD.w/2,78,ty-pz*24-WORLD.h/2,13,156,13,0,ang,0,.5,.3);
        box(worldGroup,'#b0bec5',tx-WORLD.w/2,140,ty-WORLD.h/2,58,11,11,0,ang,0,.5,.3);
      }
      for(const side of[-1,1]){
        const curve=new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(ax+px*22*side-WORLD.w/2,20,ay+pz*22*side-WORLD.h/2),
          new THREE.Vector3(mx+px*22*side-WORLD.w/2,205,my+pz*22*side-WORLD.h/2),
          new THREE.Vector3(bx+px*22*side-WORLD.w/2,20,by+pz*22*side-WORLD.h/2));
        add(worldGroup,new THREE.TubeGeometry(curve,24,2.6,6),mat('#eceff1',.4,.5),0,0,0);
      }
    }
  }
  // buildings
  for(const b of data.buildings)worldGroup.add(buildBuildingMesh(b));
  // trees (instanced)
  const trunkIM=new THREE.InstancedMesh(new THREE.CylinderGeometry(3.4,4.6,22,7),mat('#795548',.9),data.trees.length);
  const folIM=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(19,1),
    new THREE.MeshStandardMaterial({roughness:.85,flatShading:true}),data.trees.length);
  const dummy=new THREE.Object3D(),col=new THREE.Color();
  data.trees.forEach((tr,i)=>{
    dummy.position.set(tr.x-WORLD.w/2,11*tr.s,tr.y-WORLD.h/2);
    dummy.scale.setScalar(tr.s);dummy.rotation.y=tr.x;dummy.updateMatrix();
    trunkIM.setMatrixAt(i,dummy.matrix);
    dummy.position.y=36*tr.s;dummy.updateMatrix();
    folIM.setMatrixAt(i,dummy.matrix);
    folIM.setColorAt(i,col.set(tr.pink?'#f4a7c3':(i%3?'#43a047':'#66bb6a')));
  });
  trunkIM.castShadow=true;folIM.castShadow=true;
  worldGroup.add(trunkIM);worldGroup.add(folIM);
  // cars drive along the real named roads
  const carCols=['#ef476f','#06d6a0','#118ab2','#f78c6b','#ffd23f','#9b5de5'];
  const routes=city.roads.map(r=>{
    const segs=[];let total=0;
    for(let i=0;i<r.pts.length-1;i++){
      const a=r.pts[i],b=r.pts[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);
      segs.push({a,b,l,start:total});total+=l;
    }
    return{segs,total};
  }).filter(r=>r.total>420);
  for(let i=0;i<16&&routes.length;i++){
    const route=routes[i%routes.length];
    const car=new THREE.Group();
    const cCol=cityKey==='nyc'&&i%3?'#ffd23f':carCols[i%carCols.length];
    if(cityKey==='london'&&i%3===0){ /* red double-decker bus */
      box(car,'#c62828',0,21,0,28,34,52,0,0,0,.45,.1);
      box(car,'#e1f5fe',0,30,0,29,9,46,0,0,0,.25);
      box(car,'#e1f5fe',0,15,0,29,8,46,0,0,0,.25);
      box(car,'#ffffff',0,40,0,29,5,48,0,0,0,.5);
    }else if(cityKey==='sf'&&i%4===0){ /* cable car */
      box(car,'#7a3b2e',0,15,0,26,22,48,0,0,0,.6);
      box(car,'#f5e6c8',0,20,0,27,10,44,0,0,0,.55);
      box(car,'#5d4037',0,29,0,30,5,52,0,0,0,.7);
      box(car,'#ffd54f',0,35,0,8,7,8,.4,.4);
    }else{
      box(car,cCol,0,11,0,26,15,46,0,0,0,.42,.15);
      box(car,'#caf0f8',0,22,-2,22,11,24,0,0,0,.25);
    }
    box(car,'#263238',0,5,-15,29,10,11,0,0,0,.85);
    box(car,'#263238',0,5,15,29,10,11,0,0,0,.85);
    worldGroup.add(car);
    let dist=(i*397)%route.total,dir=i%2?1:-1;
    const speed=rnd(88,132);
    sceneAnims.push((t,dt)=>{
      dist+=dir*speed*dt;
      if(dist>route.total){dist=route.total;dir=-1;}
      if(dist<0){dist=0;dir=1;}
      let seg=route.segs[route.segs.length-1];
      for(const sg of route.segs)if(dist<=sg.start+sg.l){seg=sg;break;}
      const u=seg.l?clamp((dist-seg.start)/seg.l,0,1):0;
      const hx=(seg.b[0]-seg.a[0])/(seg.l||1)*dir,hy=(seg.b[1]-seg.a[1])/(seg.l||1)*dir;
      const cx=lerp(seg.a[0],seg.b[0],u)+hy*10;
      const cy=lerp(seg.a[1],seg.b[1],u)-hx*10;
      car.position.set(cx-WORLD.w/2,6,cy-WORLD.h/2);
      car.rotation.y=Math.atan2(hx,hy);
    });
  }
  // boats
  if(cityKey==='nyc'){worldGroup.add(buildBoat(725,760,1.15,'#1565c0'));worldGroup.add(buildBoat(730,320,.9,'#ef6c00'));worldGroup.add(buildBoat(1480,1080,.85,'#00897b'));}
  if(cityKey==='tokyo'){worldGroup.add(buildBoat(1515,1010,.8,'#00897b'));worldGroup.add(buildBoat(900,1650,1.05,'#5e35b1'));worldGroup.add(buildBoat(1950,1660,.95,'#ef6c00'));}
  if(cityKey==='hk'){worldGroup.add(buildBoat(760,880,1.1,'#2e7d32',true));worldGroup.add(buildBoat(1780,895,1,'#00838f'));worldGroup.add(buildBoat(1400,825,.85,'#ad1457'));}
  if(cityKey==='paris'){worldGroup.add(buildBoat(620,1015,.85,'#5e35b1'));worldGroup.add(buildBoat(1760,955,.8,'#00897b'));worldGroup.add(buildBoat(2320,890,.85,'#ef6c00'));}
  if(cityKey==='london'){worldGroup.add(buildBoat(620,940,.9,'#1565c0'));worldGroup.add(buildBoat(1500,1055,.85,'#c62828'));worldGroup.add(buildBoat(2400,1210,.9,'#00838f'));}
  if(cityKey==='sf'){worldGroup.add(buildBoat(2080,640,1,'#1565c0'));worldGroup.add(buildBoat(1720,470,.85,'#ef6c00'));worldGroup.add(buildBoat(2150,1150,.95,'#2e7d32',true));}
  /* in-city hills the landmarks sit on */
  const hillSpots=cityKey==='paris'?[[1760,295,300,'#7fae7a']]
    :cityKey==='sf'?[[1520,560,270,'#8fae7a'],[1180,560,250,'#97b584'],[820,1030,300,'#8fae7a']]
    :cityKey==='london'?[[2245,1475,330,'#6fae6a']]:[];
  for(const hs of hillSpots){
    const hill=cone(worldGroup,hs[3],hs[0]-WORLD.w/2,13,hs[1]-WORLD.h/2,hs[2],30,0,0,0,26,.92);
    hill.castShadow=false;
  }
  if(cityKey==='sf'){ /* Karl the Fog drifts through the Golden Gate */
    for(let i=0;i<9;i++){
      const fog=new THREE.Sprite(new THREE.SpriteMaterial({map:SOFT,color:0xffffff,
        transparent:true,opacity:.16,depthWrite:false}));
      fog.scale.set(rnd(420,720),rnd(110,180),1);
      fog.position.set(rnd(-1250,500),rnd(90,240),rnd(-760,-320));
      worldGroup.add(fog);
      const fsp=rnd(14,30);
      sceneAnims.push((t,dt)=>{fog.position.x+=fsp*dt;
        if(fog.position.x>900)fog.position.x=-1400;});
    }
  }
  // backdrop mountains + clouds + sun ball
  const hillCol=cityKey==='hk'?'#4e8a68':cityKey==='tokyo'?'#8fa3d9':cityKey==='paris'?'#8aa87e':cityKey==='london'?'#7d9b76':cityKey==='sf'?'#7e97a8':'#7e97b8';
  for(let i=0;i<14;i++){
    const a=i/14*Math.PI*2,d=rnd(2350,3050);
    const h=cone(worldGroup,hillCol,Math.cos(a)*d,rnd(120,230),Math.sin(a)*d*.78,rnd(420,720),rnd(300,560),0,rnd(0,3),0,7,.95);
    h.castShadow=false;h.receiveShadow=false;
  }
  if(cityKey==='tokyo'){
    const fuji=cone(worldGroup,'#7e8fc9',-2150,330,-1250,760,680,0,0,0,26,.9);
    fuji.castShadow=false;
    const cap=cone(worldGroup,'#ffffff',-2150,585,-1250,235,215,0,0,0,26,.8);cap.castShadow=false;
  }
  const sunBall=sph(worldGroup,'#fff3c4',2050,1150,-1900,120);
  sunBall.material=new THREE.MeshBasicMaterial({color:0xfff3c4,fog:false});
  sunBall.castShadow=false;
  const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:SOFT,color:0xffe9a8,transparent:true,opacity:.85,depthWrite:false,fog:false}));
  glow.scale.set(760,760,1);glow.position.copy(sunBall.position);worldGroup.add(glow);
  for(let i=0;i<11;i++){
    const cloud=new THREE.Group();
    const cm=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.88});
    for(let j=0;j<4;j++){
      const puff=add(cloud,SPH,cm,j*44-66,rnd(-8,10),rnd(-16,16),0,0,0,rnd(38,62),rnd(20,30),rnd(30,44));
      puff.castShadow=false;puff.receiveShadow=false;
    }
    cloud.position.set(rnd(-2300,2300),rnd(560,860),rnd(-1500,1500));
    worldGroup.add(cloud);
    const sp=rnd(9,20);
    sceneAnims.push((t,dt)=>{cloud.position.x+=sp*dt;if(cloud.position.x>2600)cloud.position.x=-2600;});
  }
  // kaiju
  kaijuModel=buildKaiju(kaijuKey);
  kaijuModel.group.scale.setScalar(KAIJU[kaijuKey].scale);
  worldGroup.add(kaijuModel.group);
  previewPos={x:city.spawn.x,y:city.spawn.y};
  kaijuModel.group.position.set(previewPos.x-WORLD.w/2,0,previewPos.y-WORLD.h/2);
  seededRng=null;
  return data;
}
