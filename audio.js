/* Kaiju Rampage 3D v1.4.0 — audio.js: synthesized kaiju roars, SFX + theme BGM */
"use strict";
/* ============ AUDIO: rich synthesized roars, SFX + theme BGM ============
   No recordings and no 8-bit beeps: every voice is layered WebAudio
   synthesis (detuned oscillators, formant/resonant filters, waveshaper
   saturation, filtered noise, sub-bass and a generated impulse-response
   reverb), shaped after how each kaiju's cry is actually made:
   - Godzilla: a resin-coated contrabass string raked with a tarred
     glove, slowed down with echo — a rough bowed-string scrape that
     undulates up into a bellow and ends in a guttural tail.
   - Ghidorah: three cackling voices at different pitches (one per
     head), screech + clicks, with snake hiss/rattle underneath.
   - Mecha Godzilla: an electronic metallic screech-cackle — FM clang,
     ring-mod partials and servo whirs.
   - Gamera: an emotional, trumpet-like bellow cry, higher and more
     plaintive, plus fire whoosh and the spinning-jet roar.
   BGM is a quiet synthesized orchestral evocation of each kaiju's
   appearance-theme character (Ifukube-style low brass march for
   Godzilla, ominous bells/strings for Ghidorah, mechanical march for
   Mecha, heroic children's-choir-style march for Gamera), ducked
   under roars. These are evocations, not the original recordings. */
let AC=null,master=null,sfxBus=null,bgmBus=null,verb=null,verbGain=null,muted=false,noiseBuf=null;
let bgmKind='godzilla',bgmBase=.5;
function initAudio(){
  if(AC){if(AC.state==='suspended')AC.resume();return;}
  try{
    AC=new (window.AudioContext||window.webkitAudioContext)();
    master=AC.createGain();master.gain.value=.9;
    const comp=AC.createDynamicsCompressor();
    comp.threshold.value=-16;comp.ratio.value=5;comp.attack.value=.004;comp.release.value=.24;
    master.connect(comp);comp.connect(AC.destination);
    sfxBus=AC.createGain();sfxBus.gain.value=1;sfxBus.connect(master);
    bgmBus=AC.createGain();bgmBus.gain.value=bgmBase;bgmBus.connect(master);
    /* generated hall impulse for roar echo */
    const len=Math.floor(AC.sampleRate*2.3);
    const ir=AC.createBuffer(2,len,AC.sampleRate);
    for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);
      for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.6);}
    verb=AC.createConvolver();verb.buffer=ir;
    verbGain=AC.createGain();verbGain.gain.value=.9;
    verb.connect(verbGain);verbGain.connect(master);
    noiseBuf=AC.createBuffer(1,AC.sampleRate*1.6,AC.sampleRate);
    const d=noiseBuf.getChannelData(0);let last=0;
    for(let i=0;i<d.length;i++){const w=Math.random()*2-1;last=(last+.28*w)/1.28;d[i]=w*.72+last*.55;}
  }catch(e){}
}
function duckBGM(depth,dur){
  if(!AC||!bgmBus)return;
  const t=AC.currentTime;
  bgmBus.gain.cancelScheduledValues(t);
  bgmBus.gain.setTargetAtTime(bgmBase*(depth==null?.3:depth),t,.05);
  bgmBus.gain.setTargetAtTime(bgmBase,t+(dur||1.4),.45);
}
function shaperCurve(amount){
  const n=256,curve=new Float32Array(n),k=amount||24;
  for(let i=0;i<n;i++){const x=i/(n-1)*2-1;curve[i]=(1+k)*x/(1+k*Math.abs(x));}
  return curve;
}
/* one rich voice: freq points [[dt,Hz]...], gain envelope, filter, pan,
   saturation and reverb send. opts: {type,pts,dur,vol,when,filter,ff0,ff1,q,pan,drive,verb,dest,vib,vibRate,am,amRate} */
function voice(o){
  if(!AC||muted)return;
  const t0=AC.currentTime+(o.when||0),dur=o.dur||1;
  const osc=AC.createOscillator();osc.type=o.type||'sawtooth';
  const pts=o.pts||[[0,220],[dur,110]];
  osc.frequency.setValueAtTime(Math.max(18,pts[0][1]),t0);
  for(let i=1;i<pts.length;i++)
    osc.frequency.exponentialRampToValueAtTime(Math.max(18,pts[i][1]),t0+pts[i][0]);
  let node=osc;
  if(o.vib){const lfo=AC.createOscillator(),lg=AC.createGain();
    lfo.frequency.value=o.vibRate||5.5;lg.gain.value=o.vib;
    lfo.connect(lg);lg.connect(osc.frequency);lfo.start(t0);lfo.stop(t0+dur+.05);}
  if(o.drive){const sh=AC.createWaveShaper();sh.curve=shaperCurve(o.drive);
    node.connect(sh);node=sh;}
  const fl=AC.createBiquadFilter();fl.type=o.filter||'lowpass';
  fl.frequency.setValueAtTime(o.ff0||1600,t0);
  fl.frequency.exponentialRampToValueAtTime(Math.max(40,o.ff1||o.ff0||1600),t0+dur);
  fl.Q.value=o.q||.7;node.connect(fl);node=fl;
  const g=AC.createGain(),vol=o.vol==null?.2:o.vol,atk=o.atk==null?.04:o.atk;
  g.gain.setValueAtTime(0,t0);
  g.gain.linearRampToValueAtTime(vol,t0+atk);
  if(o.hold)g.gain.setValueAtTime(vol,t0+Math.max(atk,dur-o.hold));
  g.gain.exponentialRampToValueAtTime(.0008,t0+dur);
  node.connect(g);
  if(o.am){const lfo=AC.createOscillator(),lg=AC.createGain();
    lfo.type='sine';lfo.frequency.value=o.amRate||22;lg.gain.value=vol*o.am;
    lfo.connect(lg);lg.connect(g.gain);lfo.start(t0);lfo.stop(t0+dur+.05);}
  let out=g;
  if(o.pan&&AC.createStereoPanner){const pn=AC.createStereoPanner();pn.pan.value=o.pan;g.connect(pn);out=pn;}
  out.connect(o.dest||sfxBus);
  if(o.verb&&verb){const send=AC.createGain();send.gain.value=o.verb;out.connect(send);send.connect(verb);}
  osc.start(t0);osc.stop(t0+dur+.06);
}
/* filtered noise voice with the same envelope/filter/pan/reverb shape */
function noiseVoice(o){
  if(!AC||muted)return;
  const t0=AC.currentTime+(o.when||0),dur=o.dur||.5;
  const src=AC.createBufferSource();src.buffer=noiseBuf;src.loop=true;
  src.playbackRate.value=o.rate||1;
  const fl=AC.createBiquadFilter();fl.type=o.filter||'lowpass';
  fl.frequency.setValueAtTime(o.ff0||900,t0);
  fl.frequency.exponentialRampToValueAtTime(Math.max(35,o.ff1||o.ff0||900),t0+dur);
  fl.Q.value=o.q||.8;src.connect(fl);
  let node=fl;
  if(o.ff2){const f2=AC.createBiquadFilter();f2.type=o.filter2||'bandpass';
    f2.frequency.value=o.ff2;f2.Q.value=o.q2||2;node.connect(f2);node=f2;}
  const g=AC.createGain(),vol=o.vol==null?.25:o.vol,atk=o.atk==null?.012:o.atk;
  g.gain.setValueAtTime(0,t0);
  g.gain.linearRampToValueAtTime(vol,t0+atk);
  if(o.hold)g.gain.setValueAtTime(vol,t0+Math.max(atk,dur-o.hold));
  g.gain.exponentialRampToValueAtTime(.0008,t0+dur);
  node.connect(g);
  if(o.am){const lfo=AC.createOscillator(),lg=AC.createGain();
    lfo.type=o.amType||'sine';lfo.frequency.value=o.amRate||18;lg.gain.value=vol*o.am;
    lfo.connect(lg);lg.connect(g.gain);lfo.start(t0);lfo.stop(t0+dur+.05);}
  let out=g;
  if(o.pan&&AC.createStereoPanner){const pn=AC.createStereoPanner();pn.pan.value=o.pan;g.connect(pn);out=pn;}
  out.connect(o.dest||sfxBus);
  if(o.verb&&verb){const send=AC.createGain();send.gain.value=o.verb;out.connect(send);send.connect(verb);}
  src.start(t0,Math.random()*.7);src.stop(t0+dur+.06);
}
/* softened simple tone (kept for UI/percussion; always low-passed so
   nothing sounds like a raw square-wave beep) */
function tone(f0,f1,dur,type,vol,when,dest){
  voice({type:type==='square'?'sawtooth':(type||'sine'),
    pts:[[0,f0],[dur,Math.max(20,f1)]],dur:dur,vol:vol,when:when||0,
    ff0:type==='sine'?3200:1900,ff1:900,atk:.008,dest:dest});
}
function noise(dur,vol,fType,f0,f1,when){
  noiseVoice({dur:dur,vol:vol,filter:fType||'lowpass',ff0:f0||800,ff1:f1||120,when:when||0});
}
/* ---- the four roars ---- */
function roarGodzilla(v){
  v=v==null?1:v;duckBGM(.22,2.2);
  /* raked contrabass string: rough harmonics sweeping up, undulating,
     then falling into the guttural tail. Two syllables, like the films. */
  const sweep=[[0,52],[.34,96],[.62,82],[.92,104],[1.22,88],[1.5,64],[1.78,46]];
  [1,1.006,.5].forEach((m,i)=>{
    voice({type:'sawtooth',pts:sweep.map(p=>[p[0],p[1]*m*(i===2?2:1)]),
      dur:1.85,vol:(i===2?.10:.30)*v,drive:30,filter:'lowpass',
      ff0:520,ff1:340,q:1.1,am:.34,amRate:23,verb:.85,atk:.09,hold:.5});
  });
  voice({type:'sawtooth',pts:sweep.map(p=>[p[0],p[1]*3.02]),dur:1.8,vol:.075*v,
    drive:18,filter:'bandpass',ff0:430,ff1:290,q:7,am:.4,amRate:23,verb:.7,atk:.1,hold:.45});
  voice({type:'sine',pts:[[0,41],[.5,49],[1.2,44],[1.85,31]],dur:1.9,vol:.5*v,ff0:220,ff1:120,atk:.07,hold:.5});
  noiseVoice({dur:1.7,vol:.15*v,filter:'bandpass',ff0:980,ff1:340,q:1.6,
    am:.55,amRate:19,verb:.6,atk:.08,hold:.4}); /* glove scrape */
  /* guttural grunt tail */
  voice({type:'sawtooth',pts:[[0,58],[.16,44],[.42,34]],dur:.5,vol:.34*v,when:1.62,
    drive:34,ff0:420,ff1:210,am:.5,amRate:17,verb:.8,atk:.03});
  noiseVoice({dur:.45,vol:.13*v,when:1.62,filter:'bandpass',ff0:520,ff1:220,q:2,am:.6,amRate:15,verb:.6});
}
function roarGhidorah(v){
  v=v==null?1:v;duckBGM(.25,1.9);
  /* three heads cackling at different pitches, staggered, with clicks
     and a snake hiss/rattle bed */
  const heads=[{f:660,pan:-.55,at:0},{f:905,pan:0,at:.13},{f:545,pan:.55,at:.26}];
  for(const h of heads){
    for(let i=0;i<6;i++){
      const f=h.f*(1-i*.055);
      voice({type:'sawtooth',pts:[[0,f*1.24],[.07,f],[.13,f*.6]],dur:.16,
        vol:.17*v,when:h.at+i*.155,drive:14,filter:'bandpass',
        ff0:f*2.4,ff1:f*1.5,q:4.5,pan:h.pan,verb:.55,atk:.012});
      noiseVoice({dur:.05,vol:.07*v,when:h.at+i*.155,filter:'highpass',
        ff0:3400,ff1:5200,pan:h.pan,atk:.004}); /* beak click */
    }
    voice({type:'triangle',pts:[[0,h.f*.5],[.5,h.f*.62],[1.05,h.f*.4]],dur:1.15,
      vol:.07*v,when:h.at,filter:'bandpass',ff0:1200,ff1:800,q:3,pan:h.pan,verb:.6,atk:.06,hold:.3});
  }
  noiseVoice({dur:1.5,vol:.075*v,filter:'highpass',ff0:5200,ff1:6800,atk:.1,hold:.5,verb:.4}); /* hiss */
  noiseVoice({dur:1.25,vol:.09*v,filter:'bandpass',ff0:3300,ff1:2900,q:9,
    am:.85,amRate:31,amType:'square',atk:.06,hold:.4}); /* rattle */
}
function roarMecha(v){
  v=v==null?1:v;duckBGM(.25,1.8);
  /* electronic screech-cackle: FM carrier + clang partials + servos */
  if(AC&&!muted){
    const t0=AC.currentTime;
    const car=AC.createOscillator(),mod=AC.createOscillator(),mg=AC.createGain();
    car.type='sawtooth';mod.type='sine';
    car.frequency.setValueAtTime(760,t0);
    car.frequency.exponentialRampToValueAtTime(1420,t0+.32);
    car.frequency.exponentialRampToValueAtTime(880,t0+.78);
    car.frequency.exponentialRampToValueAtTime(520,t0+1.25);
    mod.frequency.setValueAtTime(1180,t0);
    mod.frequency.exponentialRampToValueAtTime(2210,t0+.4);
    mod.frequency.exponentialRampToValueAtTime(940,t0+1.2);
    mg.gain.setValueAtTime(900*v,t0);
    mg.gain.exponentialRampToValueAtTime(140,t0+1.25);
    const fl=AC.createBiquadFilter();fl.type='bandpass';fl.frequency.value=2100;fl.Q.value=1.4;
    const g=AC.createGain();
    g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(.20*v,t0+.06);
    g.gain.setValueAtTime(.20*v,t0+.8);g.gain.exponentialRampToValueAtTime(.0008,t0+1.3);
    mod.connect(mg);mg.connect(car.frequency);car.connect(fl);fl.connect(g);g.connect(sfxBus);
    if(verb){const send=AC.createGain();send.gain.value=.5;g.connect(send);send.connect(verb);}
    car.start(t0);mod.start(t0);car.stop(t0+1.36);mod.stop(t0+1.36);
  }
  [2093,2637,3520].forEach((f,i)=> /* metallic clang partials */
    voice({type:'sine',pts:[[0,f],[.5,f*.97]],dur:.55-i*.1,vol:.055*v,when:.05+i*.07,
      ff0:6000,ff1:4000,verb:.6,atk:.004}));
  for(let i=0;i<5;i++) /* cackle pulses */
    voice({type:'sawtooth',pts:[[0,1560-i*120],[.06,980-i*90]],dur:.09,vol:.07*v,
      when:.55+i*.13,filter:'bandpass',ff0:3000,ff1:2200,q:6,drive:10,atk:.006});
  noiseVoice({dur:1.1,vol:.06*v,filter:'bandpass',ff0:700,ff1:2600,q:8,atk:.08,hold:.4}); /* servo whir */
  voice({type:'sine',pts:[[0,92],[1.1,64]],dur:1.2,vol:.22*v,ff0:300,ff1:160,atk:.05,hold:.4});
}
function roarGamera(v){
  v=v==null?1:v;duckBGM(.25,2);
  /* emotional trumpet-like bellow: rises plaintively, then falls */
  const cry=[[0,174],[.3,294],[.58,392],[.92,349],[1.3,262],[1.62,196]];
  [1,1.004].forEach(m=>{
    voice({type:'sawtooth',pts:cry.map(p=>[p[0],p[1]*m]),dur:1.7,vol:.20*v,
      drive:9,filter:'lowpass',ff0:1150,ff1:720,q:1.2,vib:7,vibRate:5.6,
      verb:.8,atk:.07,hold:.5});
  });
  voice({type:'sawtooth',pts:cry.map(p=>[p[0],p[1]*2]),dur:1.65,vol:.06*v,
    filter:'bandpass',ff0:820,ff1:640,q:5,vib:12,vibRate:5.6,verb:.7,atk:.08,hold:.45});
  voice({type:'triangle',pts:cry.map(p=>[p[0],p[1]*.5]),dur:1.7,vol:.24*v,
    ff0:640,ff1:420,verb:.5,atk:.07,hold:.5});
  noiseVoice({dur:1.5,vol:.055*v,filter:'bandpass',ff0:950,ff1:620,q:1.8,atk:.1,hold:.5,verb:.5}); /* breath */
  voice({type:'sine',pts:[[0,87],[.6,98],[1.7,73]],dur:1.75,vol:.3*v,ff0:260,ff1:150,atk:.07,hold:.5});
}
const ROARS={godzilla:roarGodzilla,ghidorah:roarGhidorah,mecha:roarMecha,gamera:roarGamera};
const SFX={
  roar(kind,vol){
    if(kind===true)kind='godzilla';else if(!kind||kind===false)kind='ghidorah';
    (ROARS[kind]||roarGodzilla)(vol==null?1:vol);
  },
  stomp(){ /* taiko-like footfall: pitched skin thump + ground noise */
    voice({type:'sine',pts:[[0,104],[.3,38]],dur:.48,vol:.95,ff0:420,ff1:120,atk:.006});
    voice({type:'triangle',pts:[[0,156],[.2,62]],dur:.3,vol:.35,ff0:700,ff1:240,atk:.005});
    noiseVoice({dur:.42,vol:.5,filter:'lowpass',ff0:640,ff1:70,atk:.006});
    noiseVoice({dur:.16,vol:.16,filter:'bandpass',ff0:1500,ff1:700,q:1.4,atk:.004});
  },
  boom(big){
    duckBGM(.45,big?1.1:.7);
    voice({type:'sine',pts:[[0,big?82:104],[big?1:.55,26]],dur:big?1.15:.65,vol:.95,ff0:380,ff1:90,atk:.005});
    noiseVoice({dur:big?1.2:.65,vol:.8,filter:'lowpass',ff0:big?1500:950,ff1:48,atk:.005,verb:.35});
    noiseVoice({dur:.22,vol:.3,filter:'highpass',ff0:2200,ff1:4200,atk:.003});
    for(let i=0;i<3;i++)noiseVoice({dur:.3,vol:.13,when:.14+i*.13+Math.random()*.06,
      filter:'bandpass',ff0:520-i*110,ff1:180,q:1.6}); /* debris */
  },
  crumble(){
    for(let i=0;i<4;i++)noiseVoice({dur:.34,vol:.2,when:i*.09+Math.random()*.05,
      filter:'bandpass',ff0:640-i*90,ff1:190,q:1.5,rate:.8});
    voice({type:'sine',pts:[[0,66],[.42,32]],dur:.48,vol:.42,ff0:300,ff1:110,atk:.01});
  },
  beamStart(kind){
    if(kind==='mecha'){ /* eye-laser / chest cannon charge */
      voice({type:'sawtooth',pts:[[0,1500],[.34,420]],dur:.38,vol:.13,filter:'bandpass',ff0:2800,ff1:1400,q:5,drive:8});
      voice({type:'sine',pts:[[0,2400],[.3,900]],dur:.34,vol:.07,ff0:5000,ff1:3000});
      noiseVoice({dur:.3,vol:.1,filter:'bandpass',ff0:3200,ff1:1500,q:4});
    }else if(kind==='ghidorah'){ /* gravity lightning crackle */
      noiseVoice({dur:.34,vol:.24,filter:'highpass',ff0:2600,ff1:6400,am:.7,amRate:47,amType:'square'});
      voice({type:'sawtooth',pts:[[0,1900],[.24,2700]],dur:.28,vol:.06,filter:'bandpass',ff0:3400,ff1:4200,q:7});
    }else if(kind==='gamera'){ /* fireball charge: swelling flame */
      noiseVoice({dur:.55,vol:.2,filter:'bandpass',ff0:420,ff1:1250,q:1.3,atk:.16,hold:.2});
      voice({type:'sawtooth',pts:[[0,147],[.5,220]],dur:.55,vol:.1,ff0:700,ff1:980,drive:8,atk:.14,hold:.18});
    }else{ /* atomic breath: deep charge + crackle */
      voice({type:'sawtooth',pts:[[0,196],[.42,74]],dur:.48,vol:.22,drive:16,ff0:900,ff1:420,am:.35,amRate:29});
      noiseVoice({dur:.44,vol:.28,filter:'bandpass',ff0:850,ff1:2500,q:1.2,atk:.03,hold:.16});
      voice({type:'sine',pts:[[0,58],[.44,44]],dur:.5,vol:.4,ff0:240,ff1:130,atk:.03,hold:.16});
    }
  },
  zap(){noiseVoice({dur:.13,vol:.17,filter:'highpass',ff0:3200,ff1:7200,am:.8,amRate:53,amType:'square'});
    voice({type:'sawtooth',pts:[[0,rnd(1400,2100)],[.1,420]],dur:.12,vol:.05,filter:'bandpass',ff0:3600,ff1:1800,q:6});},
  beamLoop(kind){ /* sustained breath texture, called on a tick */
    if(kind==='ghidorah'){SFX.zap();return;}
    if(kind==='mecha'){
      noiseVoice({dur:.14,vol:.07,filter:'bandpass',ff0:2400,ff1:1700,q:5});
      voice({type:'sine',pts:[[0,1180],[.13,1040]],dur:.14,vol:.035,ff0:4000,ff1:3200});
    }else{
      noiseVoice({dur:.15,vol:.11,filter:'bandpass',ff0:760,ff1:1900,q:1.1});
      voice({type:'sawtooth',pts:[[0,98],[.14,82]],dur:.15,vol:.07,drive:14,ff0:560,ff1:380,am:.4,amRate:31});
    }
  },
  chargeLoop(kind,pow){ /* rising pitch while holding BEAM */
    const base=kind==='mecha'?620:kind==='ghidorah'?880:kind==='gamera'?240:170;
    const f=base*(1+pow*1.7);
    voice({type:kind==='mecha'||kind==='ghidorah'?'sawtooth':'triangle',
      pts:[[0,f],[.13,f*1.12]],dur:.14,vol:.055+pow*.05,
      filter:'bandpass',ff0:900+pow*2200,ff1:1300+pow*2600,q:3.2,drive:5});
    if(pow>.6)noiseVoice({dur:.12,vol:.05+pow*.05,filter:'bandpass',ff0:1600+pow*2400,ff1:2400+pow*2600,q:2});
  },
  chargeTier(lvl){ /* ding as Lv2 / Lv3 / FULL is reached */
    const f=[0,660,880,1175,1568][lvl]||880;
    voice({type:'sine',pts:[[0,f],[.22,f]],dur:.24,vol:.13,ff0:5200,ff1:4200,verb:.35});
    voice({type:'sine',pts:[[0,f*1.5],[.18,f*1.5]],dur:.2,vol:.06,when:.05,ff0:6400,ff1:5200});
  },
  blast(kind,pow){ /* release: one big blast, sized by charge */
    duckBGM(.45,.6+pow*.7);
    if(kind==='ghidorah'){for(let i=0;i<3+Math.round(pow*3);i++)setTimeout(()=>SFX.zap(),i*45);}
    else if(kind==='mecha'){
      voice({type:'sawtooth',pts:[[0,1900],[.4,300]],dur:.42+pow*.3,vol:.14+pow*.1,filter:'bandpass',ff0:3400,ff1:1100,q:4,drive:9});
      noiseVoice({dur:.4+pow*.35,vol:.16+pow*.16,filter:'bandpass',ff0:3000,ff1:700,q:1.6,verb:.3});
    }else{
      voice({type:'sawtooth',pts:[[0,150+pow*70],[.55+pow*.4,52]],dur:.6+pow*.45,vol:.2+pow*.16,drive:17,ff0:1050,ff1:300,am:.38,amRate:27});
      noiseVoice({dur:.55+pow*.45,vol:.26+pow*.24,filter:'bandpass',ff0:700,ff1:2400,q:1.1,atk:.02,hold:.25,verb:.35});
      voice({type:'sine',pts:[[0,64],[.6+pow*.4,34]],dur:.65+pow*.45,vol:.42+pow*.3,ff0:280,ff1:90,atk:.01,hold:.2});
    }
    if(pow>.92)SFX.boom(true);
  },
  shoot(){noiseVoice({dur:.11,vol:.2,filter:'bandpass',ff0:1700,ff1:520,q:1.2,atk:.003});
    voice({type:'triangle',pts:[[0,620],[.1,170]],dur:.12,vol:.12,ff0:1600,ff1:600,atk:.003});},
  missile(){
    noiseVoice({dur:.55,vol:.15,filter:'bandpass',ff0:560,ff1:2500,q:2.2,atk:.05,hold:.18});
    voice({type:'sawtooth',pts:[[0,340],[.48,1150]],dur:.52,vol:.035,filter:'bandpass',ff0:1600,ff1:3000,q:5,atk:.04,hold:.14});
  },
  fireball(big){
    duckBGM(.5,.8);
    noiseVoice({dur:.6,vol:.34,filter:'bandpass',ff0:1500,ff1:340,q:1.1,atk:.02,hold:.16,verb:.3});
    voice({type:'sawtooth',pts:[[0,big?196:262],[.5,82]],dur:.58,vol:.16,drive:12,ff0:950,ff1:380,am:.3,amRate:24});
    voice({type:'sine',pts:[[0,74],[.55,40]],dur:.6,vol:.4,ff0:320,ff1:130,atk:.015,hold:.14});
  },
  jetSpin(){
    duckBGM(.35,2.6);
    noiseVoice({dur:2.9,vol:.3,filter:'bandpass',ff0:480,ff1:1900,q:1.1,atk:.22,hold:2,verb:.35});
    noiseVoice({dur:2.9,vol:.14,filter:'highpass',ff0:2600,ff1:4600,am:.65,amRate:13,atk:.3,hold:1.9});
    voice({type:'sawtooth',pts:[[0,220],[.5,880],[2.2,1040],[2.9,392]],dur:2.95,vol:.06,
      filter:'bandpass',ff0:2400,ff1:3200,q:7,vib:26,vibRate:11,atk:.2,hold:1.9}); /* spinning whistle */
    voice({type:'sine',pts:[[0,62],[.6,92],[2.9,55]],dur:2.95,vol:.3,ff0:300,ff1:170,atk:.18,hold:1.9});
  },
  antigrav(){
    roarGhidorah(.55);
    voice({type:'sine',pts:[[0,92],[1.05,784]],dur:1.1,vol:.34,ff0:900,ff1:2400,atk:.05,hold:.3,verb:.5});
    voice({type:'triangle',pts:[[0,184],[1.05,1568]],dur:1.1,vol:.13,ff0:1800,ff1:3600,atk:.05,hold:.3,verb:.5});
    noiseVoice({dur:1.05,vol:.12,filter:'bandpass',ff0:430,ff1:2900,q:2.4,atk:.06,hold:.3});
  },
  slam(){
    voice({type:'sine',pts:[[0,124],[.72,27]],dur:.82,vol:1,ff0:420,ff1:90,atk:.005});
    noiseVoice({dur:.8,vol:.85,filter:'lowpass',ff0:1350,ff1:48,atk:.005,verb:.3});
    noiseVoice({dur:.28,vol:.3,filter:'highpass',ff0:1900,ff1:4300,atk:.003});
  },
  hit(){voice({type:'triangle',pts:[[0,150],[.17,62]],dur:.2,vol:.4,ff0:900,ff1:300,atk:.005});
    noiseVoice({dur:.15,vol:.24,filter:'lowpass',ff0:950,ff1:210,atk:.004});},
  hurt(kind){
    if(kind==='mecha')voice({type:'sawtooth',pts:[[0,1240],[.2,760]],dur:.24,vol:.1,filter:'bandpass',ff0:2600,ff1:1800,q:6,drive:10});
    else if(kind==='ghidorah')voice({type:'sawtooth',pts:[[0,880],[.18,540]],dur:.22,vol:.11,filter:'bandpass',ff0:2100,ff1:1400,q:5,drive:9});
    else if(kind==='gamera')voice({type:'sawtooth',pts:[[0,330],[.24,220]],dur:.28,vol:.13,ff0:950,ff1:620,drive:7,vib:8,vibRate:6});
    else voice({type:'sawtooth',pts:[[0,130],[.26,74]],dur:.3,vol:.16,drive:18,ff0:620,ff1:330,am:.4,amRate:21});
  },
  alarm(){for(let i=0;i<3;i++){
    voice({type:'sawtooth',pts:[[0,880],[.16,880]],dur:.18,vol:.055,when:i*.36,ff0:2100,ff1:1800,atk:.015,hold:.06});
    voice({type:'sawtooth',pts:[[0,659],[.16,659]],dur:.18,vol:.055,when:i*.36+.18,ff0:1800,ff1:1500,atk:.015,hold:.06});
  }},
  jet(){noiseVoice({dur:1.7,vol:.13,filter:'bandpass',ff0:420,ff1:2700,q:1.6,atk:.25,hold:.7});},
  pop(){voice({type:'triangle',pts:[[0,rnd(520,760)],[.09,1180]],dur:.11,vol:.11,ff0:2200,ff1:2600,atk:.006});},
  relic(){[784,988,1175,1568].forEach((f,i)=>{
    voice({type:'sine',pts:[[0,f],[.34,f]],dur:.36,vol:.17,when:i*.09,ff0:5200,ff1:4200,verb:.55,atk:.005});
    voice({type:'sine',pts:[[0,f*2.76],[.2,f*2.7]],dur:.22,vol:.045,when:i*.09,ff0:7000,ff1:5600,verb:.5,atk:.004});
  });},
  level(){[523,659,784].forEach((f,i)=>{
    voice({type:'sawtooth',pts:[[0,f],[.24,f]],dur:.26,vol:.09,when:i*.1,ff0:1700,ff1:1400,atk:.02,hold:.08,verb:.4});
    voice({type:'triangle',pts:[[0,f/2],[.24,f/2]],dur:.26,vol:.12,when:i*.1,ff0:900,ff1:700,atk:.02,hold:.08});
  });},
  tick(){voice({type:'triangle',pts:[[0,1250],[.07,1250]],dur:.09,vol:.09,ff0:3600,ff1:3200,atk:.004});},
  win(kind){
    SFX.roar(kind||selKaiju,.9);
    [523,659,784,1047].forEach((f,i)=>{
      voice({type:'sawtooth',pts:[[0,f],[.42,f]],dur:.46,vol:.1,when:.25+i*.17,ff0:1900,ff1:1500,atk:.03,hold:.16,verb:.55});
      voice({type:'triangle',pts:[[0,f/2],[.42,f/2]],dur:.46,vol:.14,when:.25+i*.17,ff0:950,ff1:760,atk:.03,hold:.16,verb:.4});
    });
  },
  lose(kind){
    [392,370,349,311].forEach((f,i)=>{
      voice({type:'sawtooth',pts:[[0,f],[.52,f*.96]],dur:.56,vol:.1,when:i*.36,ff0:1300,ff1:900,atk:.05,hold:.22,verb:.6});
      voice({type:'triangle',pts:[[0,f/2],[.52,f*.48]],dur:.56,vol:.15,when:i*.36,ff0:760,ff1:560,atk:.05,hold:.22,verb:.5});
    });
  }
};
/* ---- theme BGM: quiet orchestral evocations, one per kaiju ---- */
let bgmTimer=null,bgmStep=0,bgmNext=0,intensity=1;
const mf=m=>440*Math.pow(2,(m-69)/12);
/* Patterns are 32 eighth-note steps. Notes are MIDI numbers, 0 = rest.
   bass = low ostinato, lead = theme line, stab = chord roots. */
const THEMES={
  godzilla:{tempo:112, /* heavy low-brass march, Ifukube in spirit */
    bass:[38,0,38,38,0,38,0,41,38,0,38,38,45,0,43,41,38,0,38,38,0,38,0,41,36,0,36,39,38,0,43,41],
    lead:[62,0,0,61,0,62,0,0,65,0,64,0,62,0,0,0,62,0,0,61,0,62,0,0,69,0,67,65,64,0,62,0],
    stab:[50,0,0,0,0,0,48,0,53,0,0,0,50,0,0,0,50,0,0,0,0,0,48,0,46,0,0,0,50,0,55,0],
    perc:'march',leadVoice:'brass'},
  ghidorah:{tempo:96, /* ominous bells + strings, cackling descent */
    bass:[36,0,0,36,0,0,35,0,36,0,0,36,0,41,0,39,36,0,0,36,0,0,35,0,34,0,0,39,0,38,0,36],
    lead:[72,0,71,0,68,0,0,67,0,0,72,0,75,0,71,0,72,0,71,0,68,0,0,67,65,0,63,0,60,0,0,0],
    stab:[48,0,0,0,0,0,47,0,48,0,0,0,0,0,53,0,48,0,0,0,0,0,47,0,46,0,0,0,51,0,0,0],
    perc:'sparse',leadVoice:'bell'},
  mecha:{tempo:124, /* mechanical march: synth bass, metallic hits */
    bass:[40,40,0,40,43,0,40,0,38,38,0,38,45,0,43,0,40,40,0,40,43,0,46,0,45,43,41,43,40,0,47,0],
    lead:[64,0,64,0,67,0,64,0,62,0,62,0,69,0,67,0,64,0,64,0,67,0,70,0,69,67,65,67,64,0,0,0],
    stab:[52,0,0,52,0,0,55,0,50,0,0,50,0,0,57,0,52,0,0,52,0,0,58,0,57,0,0,55,52,0,0,0],
    perc:'mech',leadVoice:'synth'},
  gamera:{tempo:132, /* heroic children's-choir-style march, instrumental */
    bass:[43,0,47,0,48,0,47,0,45,0,43,0,50,0,47,0,43,0,47,0,48,0,52,0,50,0,48,0,47,0,43,0],
    lead:[67,0,67,0,72,0,71,0,69,0,67,0,74,0,71,0,67,0,67,0,72,0,76,0,74,0,72,0,71,0,67,0],
    stab:[55,0,0,0,60,0,0,0,57,0,0,0,62,0,0,0,55,0,0,0,60,0,0,0,62,0,0,0,59,0,55,0],
    perc:'march',leadVoice:'choir'}
};
function bgmNote(kind,midi,when,dur,vol){
  const f=mf(midi);
  if(kind==='brass'){
    [-4,4].forEach(c=>voice({type:'sawtooth',pts:[[0,f*Math.pow(2,c/1200)],[dur,f]],dur:dur,
      vol:vol,when:when,ff0:620,ff1:1350,q:1.1,atk:.035,hold:dur*.45,dest:bgmBus,verb:.22}));
    voice({type:'triangle',pts:[[0,f/2],[dur,f/2]],dur:dur,vol:vol*.8,when:when,
      ff0:520,ff1:700,atk:.03,hold:dur*.45,dest:bgmBus});
  }else if(kind==='bell'){
    voice({type:'sine',pts:[[0,f],[dur*1.8,f]],dur:dur*1.9,vol:vol,when:when,
      ff0:5200,ff1:4200,atk:.004,dest:bgmBus,verb:.5});
    voice({type:'sine',pts:[[0,f*2.76],[dur,f*2.7]],dur:dur*1.1,vol:vol*.32,when:when,
      ff0:7000,ff1:5600,atk:.003,dest:bgmBus,verb:.45});
    voice({type:'sawtooth',pts:[[0,f/2],[dur,f/2]],dur:dur,vol:vol*.4,when:when,
      ff0:1100,ff1:1500,atk:.09,hold:dur*.4,dest:bgmBus,verb:.3}); /* string bed */
  }else if(kind==='synth'){
    voice({type:'sawtooth',pts:[[0,f],[dur,f]],dur:dur,vol:vol,when:when,drive:6,
      filter:'lowpass',ff0:900,ff1:2300,q:4,atk:.012,hold:dur*.4,dest:bgmBus});
    voice({type:'sine',pts:[[0,f*2],[dur,f*2]],dur:dur*.7,vol:vol*.3,when:when,
      ff0:4600,ff1:3800,atk:.006,dest:bgmBus});
  }else{ /* choir: formant-filtered voices with vibrato */
    [-6,0,6].forEach(c=>voice({type:'sawtooth',pts:[[0,f*Math.pow(2,c/1200)],[dur,f]],dur:dur,
      vol:vol*.62,when:when,filter:'bandpass',ff0:820,ff1:980,q:2.2,
      vib:f*.006,vibRate:5.2,atk:.06,hold:dur*.5,dest:bgmBus,verb:.4}));
    voice({type:'triangle',pts:[[0,f],[dur,f]],dur:dur,vol:vol*.7,when:when,
      ff0:1400,ff1:1700,atk:.05,hold:dur*.5,dest:bgmBus,verb:.3});
  }
}
function bgmPerc(style,step,when,hot){
  if(step%8===0||step%8===4){ /* taiko / kick */
    voice({type:'sine',pts:[[0,118],[.24,42]],dur:.3,vol:.34,when:when,ff0:420,ff1:130,atk:.005,dest:bgmBus});
    noiseVoice({dur:.2,vol:.12,when:when,filter:'lowpass',ff0:700,ff1:160,dest:bgmBus});
  }
  if(style==='march'&&(step%8===2||step%8===6))
    noiseVoice({dur:.13,vol:.1,when:when,filter:'bandpass',ff0:1900,ff1:1100,q:1.1,dest:bgmBus}); /* snare */
  if(style==='mech'){
    if(step%2===1)noiseVoice({dur:.045,vol:.045,when:when,filter:'highpass',ff0:6800,ff1:9000,dest:bgmBus});
    if(step%8===6)voice({type:'sine',pts:[[0,2637],[.16,2510]],dur:.18,vol:.05,when:when,ff0:6400,ff1:5200,atk:.003,dest:bgmBus,verb:.3});
  }
  if(style==='sparse'&&step%16===12)
    noiseVoice({dur:.5,vol:.05,when:when,filter:'bandpass',ff0:900,ff1:420,q:2,dest:bgmBus,verb:.4}); /* distant rumble */
  if(hot&&step%2===1)
    noiseVoice({dur:.05,vol:.04,when:when,filter:'highpass',ff0:6200,ff1:8600,dest:bgmBus});
}
function bgmSchedule(){
  if(!AC)return;
  const theme=THEMES[bgmKind]||THEMES.godzilla;
  const spb=60/theme.tempo/2; /* eighth notes */
  while(bgmNext<AC.currentTime+.2){
    const s=bgmStep%32,when=Math.max(0,bgmNext-AC.currentTime);
    if(!muted){
      const battle=typeof G!=='undefined'&&G&&G.mode!=='city';
      const finalMin=battle&&G.mode==='royale'&&G.timeLeft<=60&&!G.over;
      const hot=intensity>1.5||battle||finalMin;
      bgmPerc(theme.perc,s,when,hot);
      const bass=theme.bass[s];
      if(bass){
        voice({type:'sawtooth',pts:[[0,mf(bass)],[spb*1.7,mf(bass)]],dur:spb*1.8,vol:.16,
          when:when,drive:7,ff0:480,ff1:820,q:1.2,atk:.018,hold:spb*.7,dest:bgmBus});
        voice({type:'sine',pts:[[0,mf(bass-12)],[spb*1.7,mf(bass-12)]],dur:spb*1.8,vol:.2,
          when:when,ff0:300,ff1:210,atk:.015,hold:spb*.7,dest:bgmBus});
      }
      const lead=theme.lead[s];
      if(lead)bgmNote(theme.leadVoice,lead,when,spb*1.9,finalMin?.115:.095);
      const stab=theme.stab[s];
      if(stab)[0,7,12].forEach(iv=>bgmNote('brass',stab+iv,when,spb*2.6,.045));
      if(hot&&s%4===2&&lead)bgmNote(theme.leadVoice,lead+12,when,spb*1.2,.04);
    }
    bgmNext+=spb;bgmStep++;
  }
}
function startBGM(kind){
  if(!AC)return;
  if(kind&&THEMES[kind])bgmKind=kind;
  if(bgmTimer)return;
  bgmStep=0;bgmNext=AC.currentTime+.06;
  bgmTimer=setInterval(bgmSchedule,55);
}
function stopBGM(){if(bgmTimer){clearInterval(bgmTimer);bgmTimer=null;}}
