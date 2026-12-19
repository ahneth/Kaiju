/* Kaiju Rampage 3D v1.6.2 — city.js: city textures + labels */
"use strict";
/* ============ CITY SCENE ============ */
let worldGroup=null,sceneAnims=[],kaijuModel=null,previewPos=null,sceneCityKey=null;
let facadeCache={};
function facadeTexture(color){
  if(facadeCache[color])return facadeCache[color];
  const c=document.createElement('canvas');c.width=192;c.height=384;
  const g=c.getContext('2d');
  const gr=g.createLinearGradient(0,0,0,384);
  gr.addColorStop(0,shadeHex(color,1.16));gr.addColorStop(1,shadeHex(color,.88));
  g.fillStyle=gr;g.fillRect(0,0,192,384);
  g.strokeStyle='rgba(60,40,20,.28)';g.lineWidth=5;g.strokeRect(3,3,186,378);
  let seed=color.length*131+color.charCodeAt(1)*17;
  const sr=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  for(let i=0;i<4;i++)for(let j=0;j<8;j++){
    const x=18+i*44,y=20+j*36;
    g.fillStyle=sr()>.32?'#fff59d':'#b3e5fc';
    g.beginPath();g.roundRect(x,y,26,24,6);g.fill();
    g.fillStyle='rgba(255,255,255,.55)';g.fillRect(x+3,y+3,9,7);
  }
  // cute face
  g.fillStyle='#263238';
  g.beginPath();g.ellipse(66,326,7,9.5,0,0,7);g.fill();
  g.beginPath();g.ellipse(126,326,7,9.5,0,0,7);g.fill();
  g.fillStyle='#fff';
  g.beginPath();g.ellipse(68.5,322.5,2.6,2.6,0,0,7);g.fill();
  g.beginPath();g.ellipse(128.5,322.5,2.6,2.6,0,0,7);g.fill();
  g.strokeStyle='#263238';g.lineWidth=5;g.lineCap='round';
  g.beginPath();g.arc(96,334,14,Math.PI*.15,Math.PI*.85);g.stroke();
  g.fillStyle='rgba(255,120,150,.55)';
  g.beginPath();g.ellipse(42,340,11,6.5,0,0,7);g.fill();
  g.beginPath();g.ellipse(150,340,11,6.5,0,0,7);g.fill();
  const tex=new THREE.CanvasTexture(c);
  tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  facadeCache[color]=tex;return tex;
}
function groundTexture(cityKey){
  const city=CITIES[cityKey],S=.55;
  const c=document.createElement('canvas');c.width=WORLD.w*S;c.height=WORLD.h*S;
  const g=c.getContext('2d');g.scale(S,S);
  g.lineJoin='round';g.lineCap='round';
  let seed=1234567;const sr=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  const pathPoly=poly=>{g.beginPath();poly.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath();};
  const pathLine=(pts,loop)=>{g.beginPath();pts.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));if(loop)g.closePath();};
  const clipLand=()=>{g.beginPath();for(const poly of city.land){poly.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath();}g.clip();};
  /* water everywhere first, land shapes on top = real coastline */
  const wg=g.createLinearGradient(0,0,WORLD.w,WORLD.h);
  wg.addColorStop(0,shadeHex(city.water,1.12));wg.addColorStop(1,shadeHex(city.water,.68));
  g.fillStyle=wg;g.fillRect(0,0,WORLD.w,WORLD.h);
  g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=3.4;
  for(let i=0;i<240;i++){
    const x=sr()*WORLD.w,y=sr()*WORLD.h;
    g.beginPath();g.arc(x,y,13+sr()*10,Math.PI*1.08,Math.PI*1.72);g.stroke();
  }
  for(const poly of city.land){pathPoly(poly);g.fillStyle=city.block;g.fill();}
  /* downtown tint where the tall zones are */
  g.save();clipLand();
  for(const z of city.zones){
    const zg=g.createRadialGradient(z.x,z.y,10,z.x,z.y,z.r);
    zg.addColorStop(0,'rgba(255,205,110,'+(.30*z.tall)+')');zg.addColorStop(1,'rgba(255,205,110,0)');
    g.fillStyle=zg;g.beginPath();g.arc(z.x,z.y,z.r,0,7);g.fill();
  }
  /* street grids, each district at its real angle */
  for(const gr of city.grids){
    g.save();g.translate(gr.cx,gr.cy);g.rotate(gr.ang);
    g.strokeStyle=city.road;g.globalAlpha=.5;g.lineWidth=17;
    g.beginPath();
    for(let x=-gr.w/2;x<=gr.w/2;x+=gr.sp){g.moveTo(x,-gr.h/2);g.lineTo(x,gr.h/2);}
    for(let y=-gr.h/2;y<=gr.h/2;y+=gr.sp){g.moveTo(-gr.w/2,y);g.lineTo(gr.w/2,y);}
    g.stroke();
    g.globalAlpha=.32;g.strokeStyle='#ffffff';g.lineWidth=2;
    g.beginPath();
    for(let x=-gr.w/2;x<=gr.w/2;x+=gr.sp){g.moveTo(x,-gr.h/2);g.lineTo(x,gr.h/2);}
    for(let y=-gr.h/2;y<=gr.h/2;y+=gr.sp){g.moveTo(-gr.w/2,y);g.lineTo(gr.w/2,y);}
    g.stroke();g.globalAlpha=1;g.restore();
  }
  g.restore();
  /* rivers cut through the land */
  for(const r of city.waterLines){
    pathLine(r.pts);g.strokeStyle='rgba(255,244,214,.85)';g.lineWidth=r.w+15;g.stroke();
    pathLine(r.pts);g.strokeStyle=city.water;g.lineWidth=r.w;g.stroke();
    pathLine(r.pts);g.strokeStyle='rgba(255,255,255,.28)';g.lineWidth=r.w*.5;g.stroke();
  }
  /* main named roads */
  for(const r of city.roads){
    pathLine(r.pts);g.strokeStyle='#e9e4d8';g.lineWidth=r.w+11;g.stroke();
    pathLine(r.pts);g.strokeStyle=city.road;g.lineWidth=r.w;g.stroke();
    pathLine(r.pts);g.strokeStyle='rgba(255,213,79,.85)';g.lineWidth=3.2;g.setLineDash([20,22]);g.stroke();g.setLineDash([]);
  }
  /* rail / metro lines with station dots */
  for(const r of city.rails){
    pathLine(r.pts,r.loop);g.strokeStyle='rgba(255,255,255,.9)';g.lineWidth=13;g.stroke();
    pathLine(r.pts,r.loop);g.strokeStyle=r.color;g.lineWidth=7.5;g.setLineDash([24,15]);g.stroke();g.setLineDash([]);
    for(const q of r.pts){
      g.beginPath();g.arc(q[0],q[1],7.5,0,7);g.fillStyle='#fff';g.fill();
      g.lineWidth=3.4;g.strokeStyle=r.color;g.stroke();
    }
  }
  /* parks */
  for(const poly of city.parks){
    pathPoly(poly);g.fillStyle=city.park;g.fill();
    pathPoly(poly);g.strokeStyle='rgba(255,255,255,.45)';g.lineWidth=5;g.stroke();
    const cx=poly.reduce((a,q)=>a+q[0],0)/poly.length,cy=poly.reduce((a,q)=>a+q[1],0)/poly.length;
    g.strokeStyle='rgba(255,248,220,.55)';g.lineWidth=7;
    for(const q of poly){g.beginPath();g.moveTo(cx,cy);g.lineTo((cx+q[0])/2,(cy+q[1])/2);g.stroke();}
    g.fillStyle='#7ec8e3';
    g.beginPath();g.ellipse(cx,cy+16,44,24,0,0,7);g.fill();
    g.strokeStyle='rgba(255,255,255,.7)';g.lineWidth=3;
    g.beginPath();g.ellipse(cx,cy+16,44,24,0,0,7);g.stroke();
  }
  /* coastline */
  for(const poly of city.land){
    pathPoly(poly);g.strokeStyle='rgba(255,244,214,.9)';g.lineWidth=9;g.stroke();
    pathPoly(poly);g.strokeStyle='rgba(50,70,95,.4)';g.lineWidth=3;g.stroke();
  }
  /* ferry routes */
  for(const pts of city.ferryLines){
    pathLine(pts);g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=5;g.setLineDash([16,14]);g.stroke();g.setLineDash([]);
    const m=pts[Math.floor(pts.length/2)];
    g.font='30px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('⛴️',m[0],m[1]-24);
  }
  /* road names along the longest stretch */
  g.textAlign='center';g.textBaseline='middle';
  for(const r of city.roads){
    if(!r.name)continue;
    let best=null,bl=0;
    for(let i=0;i<r.pts.length-1;i++){
      const a=r.pts[i],b=r.pts[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if(l>bl){bl=l;best=[a,b];}
    }
    if(!best)continue;
    let ang=Math.atan2(best[1][1]-best[0][1],best[1][0]-best[0][0]);
    if(ang>Math.PI/2)ang-=Math.PI;if(ang<-Math.PI/2)ang+=Math.PI;
    g.save();g.translate((best[0][0]+best[1][0])/2,(best[0][1]+best[1][1])/2);g.rotate(ang);
    g.font='900 21px sans-serif';
    g.lineWidth=5;g.strokeStyle='rgba(25,30,50,.65)';g.strokeText(r.name,0,0);
    g.fillStyle='#ffffff';g.fillText(r.name,0,0);g.restore();
  }
  /* district + water labels */
  for(const L of city.labels||[]){
    g.save();g.translate(L.x,L.y);if(L.rot)g.rotate(L.rot);
    g.font='900 '+(L.s||34)+'px sans-serif';
    g.lineWidth=6;g.strokeStyle='rgba(25,35,60,.38)';g.strokeText(L.t,0,0);
    g.fillStyle=L.c;g.fillText(L.t,0,0);g.restore();
  }
  const tex=new THREE.CanvasTexture(c);
  tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
  return tex;
}
function labelSprite(text){
  const c=document.createElement('canvas');c.width=512;c.height=96;
  const g=c.getContext('2d');
  g.fillStyle='rgba(20,12,44,.82)';
  g.beginPath();g.roundRect(6,14,500,68,34);g.fill();
  g.strokeStyle='#ffd23f';g.lineWidth=5;g.beginPath();g.roundRect(6,14,500,68,34);g.stroke();
  g.font='900 40px sans-serif';g.textAlign='center';g.textBaseline='middle';
  g.fillStyle='#ffe082';g.fillText('⭐ '+text,256,50);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));
  sp.scale.set(300,56,1);return sp;
}
/* Floating HP bar as ONE billboarded group (v1.6.2 fix).
   The old bar was two separate Sprites: the black backing sat at the
   group origin while the coloured fill was offset sideways in the
   parent building's local space. Sprites billboard around their own
   centres, so that offset rotated with the building / stayed fixed in
   world space while the camera orbited — the fill floated off the
   backing. Now frame, backing and fill are coplanar planes inside a
   single group that is billboarded as one unit each frame
   (billboardHpBar), so they can never drift apart at any angle.
   The fill geometry is translated so its origin is its LEFT edge:
   scale.x = fillW * frac shrinks it from the right, left edge pinned
   inside the backing. Tiny local z steps (+z faces the camera once
   billboarded) plus renderOrder keep the layers from z-fighting. */
const _hpBarQ=new THREE.Quaternion();
function makeHpBar(w,h,fillW,fillH,bgOpacity){
  const barG=new THREE.Group();
  const frame=new THREE.Mesh(new THREE.PlaneGeometry(w+5,h+5),
    new THREE.MeshBasicMaterial({color:0xffd23f,transparent:true,opacity:.92,depthWrite:false}));
  frame.position.z=-.7;frame.renderOrder=19;barG.add(frame);
  const bg=new THREE.Mesh(new THREE.PlaneGeometry(w,h),
    new THREE.MeshBasicMaterial({color:0x1a1030,transparent:true,opacity:bgOpacity,depthWrite:false}));
  bg.renderOrder=20;barG.add(bg);
  const fgGeo=new THREE.PlaneGeometry(1,fillH);fgGeo.translate(.5,0,0);
  const fg=new THREE.Mesh(fgGeo,
    new THREE.MeshBasicMaterial({color:0x69f0ae,transparent:true,opacity:.97,depthWrite:false}));
  fg.scale.x=fillW;fg.position.set(-fillW/2,0,.7);fg.renderOrder=21;barG.add(fg);
  barG.userData.isHpBar=true;barG.userData.fg=fg;barG.userData.fillW=fillW;fg.userData.barGroup=barG;
  return barG;
}
/* Point the whole bar group at the camera, cancelling whatever
   rotation the parent (building tilt/rot, enemy heading) carries. */
function billboardHpBar(barG){
  if(!barG||!barG.parent)return;
  barG.parent.getWorldQuaternion(_hpBarQ).invert();
  barG.quaternion.copy(_hpBarQ).multiply(camera.quaternion);
}
function signTexture(txt,bg){
  const c=document.createElement('canvas');c.width=128;c.height=160;
  const g=c.getContext('2d');
  g.fillStyle=bg;g.beginPath();g.roundRect(4,4,120,152,16);g.fill();
  g.fillStyle='rgba(0,0,0,.65)';g.font='900 56px sans-serif';g.textAlign='center';
  g.fillText(txt,64,78);
  g.fillStyle='rgba(255,255,255,.9)';
  g.beginPath();g.roundRect(24,102,80,13,6);g.fill();
  g.beginPath();g.roundRect(24,126,80,13,6);g.fill();
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;return tex;
}
