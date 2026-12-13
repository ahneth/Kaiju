/* Kaiju Rampage 3D v1.1.1 — audio.js: synthesized sound effects + music */
"use strict";

/* ============ AUDIO: all synthesized ============ */
let AC=null,master=null,muted=false,noiseBuf=null;
function initAudio(){
  if(AC){if(AC.state==='suspended')AC.resume();return;}
  try{
    AC=new (window.AudioContext||window.webkitAudioContext)();
    master=AC.createGain();master.gain.value=.9;
    const comp=AC.createDynamicsCompressor();
    master.connect(comp);comp.connect(AC.destination);
    noiseBuf=AC.createBuffer(1,AC.sampleRate*1.2,AC.sampleRate);
    const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  }catch(e){}
}
function tone(f0,f1,dur,type,vol,when){
  if(!AC||muted)return;const t=AC.currentTime+(when||0);
  const o=AC.createOscillator(),g=AC.createGain();
  o.type=type||'sine';o.frequency.setValueAtTime(f0,t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);
  o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+.02);
}
function noise(dur,vol,fType,f0,f1,when){
  if(!AC||muted)return;const t=AC.currentTime+(when||0);
  const s=AC.createBufferSource();s.buffer=noiseBuf;s.loop=true;
  const fl=AC.createBiquadFilter();fl.type=fType||'lowpass';
  fl.frequency.setValueAtTime(f0||800,t);
  fl.frequency.exponentialRampToValueAtTime(Math.max(30,f1||100),t+dur);
  const g=AC.createGain();g.gain.setValueAtTime(vol,t);
  g.gain.exponentialRampToValueAtTime(.001,t+dur);
  s.connect(fl);fl.connect(g);g.connect(master);s.start(t);s.stop(t+dur+.02);
}
const SFX={
  stomp(){tone(90,32,.4,'sine',.9);noise(.35,.5,'lowpass',500,60);},
  boom(big){tone(big?70:100,26,big?1:.55,'sine',.95);noise(big?1.1:.6,.75,'lowpass',big?1400:900,50);noise(.25,.3,'highpass',2000,4000);},
  crumble(){noise(.5,.35,'bandpass',500,180);tone(60,30,.4,'triangle',.4);},
  roar(deep){
    if(!AC||muted)return;const t=AC.currentTime,base=deep?62:84;
    [1,1.5,2.02].forEach((m,i)=>{
      const o=AC.createOscillator(),g=AC.createGain(),fl=AC.createBiquadFilter();
      o.type='sawtooth';fl.type='lowpass';fl.frequency.value=900;
      o.frequency.setValueAtTime(base*m*.7,t);
      o.frequency.linearRampToValueAtTime(base*m*1.25,t+.18);
      for(let k=0;k<7;k++)o.frequency.linearRampToValueAtTime(base*m*(1.25+((k%2)?.16:-.12)),t+.25+k*.11);
      o.frequency.linearRampToValueAtTime(base*m*.55,t+1.15);
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.30/(i+1),t+.12);
      g.gain.setValueAtTime(.30/(i+1),t+.85);g.gain.linearRampToValueAtTime(0,t+1.2);
      o.connect(fl);fl.connect(g);g.connect(master);o.start(t);o.stop(t+1.25);
    });
    noise(1.1,.16,'bandpass',700,300);
  },
  beamStart(kind){ if(kind==='mecha'){tone(1400,300,.35,'square',.14);tone(2100,500,.3,'sawtooth',.08);}
    else if(kind==='ghidorah'){noise(.3,.25,'highpass',2500,6000);tone(1800,2600,.25,'sawtooth',.07);}
    else{tone(160,60,.4,'sawtooth',.2);noise(.4,.3,'bandpass',900,2400);} },
  zap(){noise(.12,.18,'highpass',3000,7000);tone(rnd(1200,2000),400,.1,'square',.05);},
  shoot(){tone(700,180,.12,'square',.10);noise(.08,.12,'highpass',1500,3000);},
  missile(){noise(.5,.16,'bandpass',600,2400);tone(400,1200,.45,'sawtooth',.04);},
  antigrav(){tone(90,760,1.05,'sine',.38);tone(180,1520,1.05,'triangle',.16);noise(1.05,.13,'bandpass',420,2800);},
  slam(){tone(115,27,.75,'sine',1);noise(.75,.85,'lowpass',1300,50);noise(.3,.35,'highpass',1800,4200);},
  hit(){tone(140,60,.18,'triangle',.4);noise(.15,.25,'lowpass',900,200);},
  hurt(){tone(220,110,.25,'sawtooth',.22);},
  alarm(){for(let i=0;i<3;i++){tone(880,880,.16,'square',.07,i*.36);tone(659,659,.16,'square',.07,i*.36+.18);}},
  jet(){noise(1.6,.14,'bandpass',400,2600);},
  pop(){tone(rnd(500,900),1200,.09,'sine',.12);},
  relic(){[784,988,1175,1568].forEach((f,i)=>tone(f,f,.22,'triangle',.2,i*.09));noise(.3,.08,'highpass',4000,8000);},
  level(){[523,784,1047].forEach((f,i)=>tone(f,f*1.01,.2,'square',.1,i*.1));},
  tick(){tone(1250,1250,.07,'square',.09);},
  win(){[523,659,784,1047,784,1047].forEach((f,i)=>tone(f,f,.32,'triangle',.22,i*.16));},
  lose(){[392,370,349,311].forEach((f,i)=>tone(f,f*.94,.5,'triangle',.22,i*.34));}
};
let bgmTimer=null,bgmStep=0,bgmNext=0,intensity=1;
const BASS=[55,0,55,55,0,55,0,65.4,55,0,55,55,82.4,0,73.4,65.4];
function bgmSchedule(){
  if(!AC)return;
  const spb=60/148/2;
  while(bgmNext<AC.currentTime+.18){
    const s=bgmStep%16,when=bgmNext-AC.currentTime,bar=Math.floor(bgmStep/16)%4;
    if(!muted){
      if(s%4===0){tone(120,40,.28,'sine',.85,when);noise(.1,.25,'lowpass',600,100,when);}
      if(s===8||s===14)tone(95,38,.3,'sine',.7,when);
      if(s%2===1)noise(.05,.10,'highpass',6000,9000,when);
      if(s===4||s===12)noise(.14,.28,'bandpass',1800,900,when);
      const bf=BASS[s]*(bar===3?1.189:1);
      if(bf)tone(bf,bf,.16,'sawtooth',.16,when);
      if(intensity>1.4&&(s===0||s===6||s===10)){[220,261.6,329.6].forEach(f=>tone(f*(bar===3?1.189:1),f*(bar===3?1.189:1),.22,'square',.045,when));}
      if(intensity>2&&s%2===0)tone(440*Math.pow(2,[0,3,7,10][(s/2)%4]/12),440,.12,'triangle',.05,when);
    }
    bgmNext+=spb;bgmStep++;
  }
}
function startBGM(){if(!AC||bgmTimer)return;bgmStep=0;bgmNext=AC.currentTime+.06;bgmTimer=setInterval(bgmSchedule,60);}
function stopBGM(){if(bgmTimer){clearInterval(bgmTimer);bgmTimer=null;}}
