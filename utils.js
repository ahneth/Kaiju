/* Kaiju Rampage 3D v1.0.1 — utils.js: helpers */
"use strict";
addEventListener('error',e=>{const d=document.getElementById('err');d.style.display='block';d.textContent='⚠️ '+(e.message||'error');});
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
const rnd=(a,b)=>a+Math.random()*(b-a), irnd=(a,b)=>Math.floor(rnd(a,b+1));
const dist2=(x1,y1,x2,y2)=>{const dx=x2-x1,dy=y2-y1;return dx*dx+dy*dy;};
function angLerp(a,b,t){let d=(b-a)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return a+d*clamp(t,0,1);}
const REDUCED=matchMedia('(prefers-reduced-motion: reduce)').matches;
