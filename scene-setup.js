/* Kaiju Rampage 3D v1.0.1 — scene-setup.js: renderer, camera, lights, mesh helpers */
"use strict";

/* ============ THREE SETUP ============ */
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.35));
renderer.shadowMap.enabled=true;
try{ /* software / very weak GPUs get a lighter render so the game stays smooth */
  const dbg=renderer.getContext().getExtension('WEBGL_debug_renderer_info');
  const gpu=dbg?String(renderer.getContext().getParameter(dbg.UNMASKED_RENDERER_WEBGL)):'';
  if(/swiftshader|software|llvmpipe|basic render/i.test(gpu)){
    renderer.setPixelRatio(1);renderer.shadowMap.enabled=false;
  }
}catch(e){}
renderer.shadowMap.type=THREE.PCFShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.12;
document.getElementById('gl').appendChild(renderer.domElement);
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(55,1,2,9000);
const hemi=new THREE.HemisphereLight(0xcfe6ff,0x8a7a5f,.95);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff2d8,2.5);
sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left=-780;sun.shadow.camera.right=780;
sun.shadow.camera.top=780;sun.shadow.camera.bottom=-780;
sun.shadow.camera.near=50;sun.shadow.camera.far=3400;
sun.shadow.bias=-0.0006;
scene.add(sun);scene.add(sun.target);
const rim=new THREE.DirectionalLight(0xffb37a,.55);rim.position.set(-900,500,-700);scene.add(rim);
const impactLight=new THREE.PointLight(0x66d9ff,0,900,1.6);scene.add(impactLight);
function resize(){
  renderer.setSize(innerWidth,innerHeight);
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
}
addEventListener('resize',resize);resize();

/* material / mesh helpers (models face +Z) */
const MATCACHE={};
function mat(color,rough,metal,extra){
  const key=color+'|'+(rough==null?.62:rough)+'|'+(metal||0)+'|'+(extra?JSON.stringify(extra):'');
  if(!MATCACHE[key])MATCACHE[key]=new THREE.MeshStandardMaterial(Object.assign(
    {color:new THREE.Color(color),roughness:rough==null?.62:rough,metalness:metal||0},extra||{}));
  return MATCACHE[key];
}
function shadeHex(hex,f){
  const c=new THREE.Color(hex);c.multiplyScalar(f);
  return '#'+c.getHexString();
}
function add(parent,geo,material,x,y,z,rx,ry,rz,sx,sy,sz){
  const m=new THREE.Mesh(geo,material);
  m.position.set(x||0,y||0,z||0);
  m.rotation.set(rx||0,ry||0,rz||0);
  if(sx!=null)m.scale.set(sx,sy==null?sx:sy,sz==null?sx:sz);
  m.castShadow=true;m.receiveShadow=true;
  parent.add(m);return m;
}
const SPH=new THREE.SphereGeometry(1,18,13);
const BOX=new THREE.BoxGeometry(1,1,1);
function sph(p,color,x,y,z,sx,sy,sz,rough){return add(p,SPH,mat(color,rough==null?.6:rough),x,y,z,0,0,0,sx,sy==null?sx:sy,sz==null?sx:sz);}
function box(p,color,x,y,z,w,h,d,rx,ry,rz,rough,metal){return add(p,BOX,mat(color,rough==null?.65:rough,metal||0),x,y,z,rx||0,ry||0,rz||0,w,h,d);}
function cyl(p,color,x,y,z,rt,rb,h,rx,ry,rz,seg,rough,metal){
  return add(p,new THREE.CylinderGeometry(rt,rb,h,seg||18),mat(color,rough==null?.6:rough,metal||0),x,y,z,rx||0,ry||0,rz||0);
}
function cone(p,color,x,y,z,r,h,rx,ry,rz,seg,rough){return add(p,new THREE.ConeGeometry(r,h,seg||20),mat(color,rough==null?.65:rough),x,y,z,rx||0,ry||0,rz||0);}
function softTex(){
  const c=document.createElement('canvas');c.width=c.height=64;
  const g=c.getContext('2d'),gr=g.createRadialGradient(32,32,2,32,32,30);
  gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.55,'rgba(255,255,255,.55)');gr.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=gr;g.fillRect(0,0,64,64);
  return new THREE.CanvasTexture(c);
}
const SOFT=softTex();
