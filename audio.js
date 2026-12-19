/* Kaiju Rampage 3D v1.5.1 — audio.js: synthesized kaiju roars, SFX + theme BGM */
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
let bgmKind='godzilla',bgmBase=.95; /* v1.4.1 level kept: audible on phone speakers */
function initAudio(){
  if(AC){if(AC.state==='suspended')AC.resume();menuBGM();return;}
  try{
    AC=new (window.AudioContext||window.webkitAudioContext)();
    master=AC.createGain();master.gain.value=.88;
    const comp=AC.createDynamicsCompressor();
    comp.threshold.value=-15;comp.knee.value=20;comp.ratio.value=5;comp.attack.value=.003;comp.release.value=.28;
    master.connect(comp);comp.connect(AC.destination);
    sfxBus=AC.createGain();sfxBus.gain.value=1;sfxBus.connect(master);
    bgmBus=AC.createGain();bgmBus.gain.value=bgmBase;bgmBus.connect(master);
    /* generated hall impulse for roar echo */
    const len=Math.floor(AC.sampleRate*3.4); /* longer city-canyon tail for roars */
    const ir=AC.createBuffer(2,len,AC.sampleRate);
    for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);
      for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.25)*(i<AC.sampleRate*.035?i/(AC.sampleRate*.035):1);}
    verb=AC.createConvolver();verb.buffer=ir;
    verbGain=AC.createGain();verbGain.gain.value=.82;
    verb.connect(verbGain);verbGain.connect(master);
    noiseBuf=AC.createBuffer(1,AC.sampleRate*1.6,AC.sampleRate);
    const d=noiseBuf.getChannelData(0);let last=0;
    for(let i=0;i<d.length;i++){const w=Math.random()*2-1;last=(last+.28*w)/1.28;d[i]=w*.72+last*.55;}
  }catch(e){}
  menuBGM();
}
/* Theme music plays in the menu too (after the first tap unlocks audio),
   following the picked kaiju. In-game/pause start-stop stays as before. */
function menuBGM(){
  if(!AC)return;
  const m=document.getElementById('menu');
  if(!m||m.classList.contains('hidden'))return;
  try{if(typeof selKaiju!=='undefined'&&THEMES[selKaiju])bgmKind=selKaiju;}catch(e){}
  startBGM(bgmKind);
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
  if(o.formants){ /* parallel vocal-tract resonances, gliding like a real throat */
    const sum=AC.createGain();sum.gain.value=.92;
    for(const fm of o.formants){
      const bp=AC.createBiquadFilter();bp.type='bandpass';
      bp.frequency.setValueAtTime(fm[0],t0);
      bp.frequency.exponentialRampToValueAtTime(Math.max(45,fm[2]==null?fm[0]:fm[2]),t0+dur);
      bp.Q.value=fm[1]||4;
      const fg=AC.createGain();fg.gain.value=fm[3]==null?.55:fm[3];
      node.connect(bp);bp.connect(fg);fg.connect(sum);
    }
    node=sum;
  }
  const fl=AC.createBiquadFilter();fl.type=o.filter||'lowpass';
  fl.frequency.setValueAtTime(o.ff0||1600,t0);
  fl.frequency.exponentialRampToValueAtTime(Math.max(40,o.ff1||o.ff0||1600),t0+dur);
  fl.Q.value=o.q||.7;node.connect(fl);node=fl;
  if(o.rough){ /* throat roughness: fast irregular wobble of the tract */
    const lfo=AC.createOscillator(),lg=AC.createGain();
    lfo.type='sawtooth';lfo.frequency.value=o.roughRate||27;
    lg.gain.value=(o.ff0||900)*o.rough;
    lfo.connect(lg);lg.connect(fl.frequency);lfo.start(t0);lfo.stop(t0+dur+.05);
  }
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
  if(o.formants){
    const sum=AC.createGain();sum.gain.value=.9;
    for(const fm of o.formants){
      const bp=AC.createBiquadFilter();bp.type='bandpass';
      bp.frequency.setValueAtTime(fm[0],t0);
      bp.frequency.exponentialRampToValueAtTime(Math.max(45,fm[2]==null?fm[0]:fm[2]),t0+dur);
      bp.Q.value=fm[1]||3;
      const fg=AC.createGain();fg.gain.value=fm[3]==null?.6:fm[3];
      node.connect(bp);bp.connect(fg);fg.connect(sum);
    }
    node=sum;
  }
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
/* ---- the four roars (v1.5.1 refinement) ----
   Each cry is a small vocal tract, not a beep: a pitch contour with
   vibrato/roughness, parallel formant resonances that glide as the
   "mouth" opens and closes, breath noise in and out, throat-rumble
   amplitude modulation, inharmonic partials, stereo width and a long
   generated-reverb tail. Pitch, timing and formants jitter a little
   on every roar so no two cries are identical. opts: {dist,pan} —
   distant kaiju are quieter, duller and wetter. */
function roarOpts(v,opts){
  opts=opts||{};
  const dist=Math.max(0,opts.dist||0);
  const att=1/(1+dist/620);
  return{v:(v==null?1:v)*att,pan:clamp(opts.pan||0,-.8,.8),
    dull:clamp(1-dist/2600,.42,1),wet:clamp(.75+dist/1500,.75,1.25),
    pitch:rnd(.965,1.04),form:rnd(.94,1.07),jit:rnd(-.035,.05)};
}
function breathIn(v,pan,f0,f1,when){
  noiseVoice({dur:.34,vol:.085*v,when:when||0,filter:'bandpass',ff0:f0,ff1:f1,q:1.7,
    pan:pan,atk:.16,hold:.05,verb:.45,
    formants:[[f0*1.4,2.4,f1*1.5,.5],[f0*2.7,3.4,f1*2.6,.3]]});
}
function breathOut(v,pan,when,dur){
  noiseVoice({dur:dur||.8,vol:.06*v,when:when,filter:'bandpass',ff0:760,ff1:260,q:1.5,
    pan:pan,atk:.06,hold:.25,verb:.7,
    formants:[[620,2.2,330,.55],[1250,3,640,.3]]});
}
function roarGodzilla(v,opts){
  const o=roarOpts(v,opts);v=o.v;duckBGM(.2,2.9);
  breathIn(v,o.pan,300,720,0);
  /* raked contrabass string: rough harmonics sweeping up, undulating
     through two syllables, then falling into the guttural tail */
  const at=.16+o.jit,P=o.pitch,F=o.form;
  const sweep=[[0,50],[.4,98],[.72,81],[1.05,107],[1.38,89],[1.72,65],[2.08,45]]
    .map(p=>[p[0],p[1]*P]);
  const tract=[[430*F,3.2,285*F,.85],[920*F,4.2,610*F,.5],[1850*F,5.5,1180*F,.28]];
  [-.16,.16].forEach((pan,i)=>{
    voice({type:'sawtooth',pts:sweep.map(p=>[p[0],p[1]*(i?1.007:.994)]),
      dur:2.18,vol:.27*v,when:at,drive:32,filter:'lowpass',
      ff0:1250*o.dull,ff1:620*o.dull,q:.9,formants:tract,rough:.16,roughRate:rnd(24,31),
      am:.36,amRate:rnd(20,26),verb:.95*o.wet,atk:.1,hold:.62,pan:o.pan+pan});
  });
  voice({type:'sawtooth',pts:sweep.map(p=>[p[0],p[1]*2]),dur:2.12,vol:.11*v,when:at,
    drive:22,filter:'lowpass',ff0:980*o.dull,ff1:520*o.dull,
    formants:[[640*F,4,430*F,.7],[1380*F,5,880*F,.4]],
    am:.42,amRate:23,verb:.85*o.wet,atk:.1,hold:.55,pan:o.pan});
  [3.02,4.37,5.91].forEach((m,i)=> /* inharmonic string partials */
    voice({type:'sawtooth',pts:sweep.map(p=>[p[0],p[1]*m]),dur:1.95-i*.18,
      vol:(.065-i*.016)*v,when:at+.03*i,drive:15,filter:'bandpass',
      ff0:(520+i*430)*o.dull,ff1:(330+i*260)*o.dull,q:6.5,
      am:.45,amRate:21+i*3,verb:.8*o.wet,atk:.11,hold:.45,pan:o.pan+(i-1)*.22}));
  voice({type:'sine',pts:[[0,40*P],[.55,50*P],[1.35,44*P],[2.18,30*P]],dur:2.25,vol:.52*v,
    when:at,ff0:230,ff1:115,atk:.08,hold:.65,pan:o.pan}); /* sub-bass chest */
  noiseVoice({dur:2.0,vol:.14*v,when:at,filter:'bandpass',ff0:1050*o.dull,ff1:330,q:1.5,
    am:.58,amRate:18,verb:.7*o.wet,atk:.09,hold:.5,pan:o.pan,
    formants:[[880*F,2,420*F,.6],[1900*F,3,900*F,.32]]}); /* glove scrape + breath */
  /* guttural grunt tail, then the breath runs out */
  voice({type:'sawtooth',pts:[[0,59*P],[.18,44*P],[.5,33*P]],dur:.58,vol:.33*v,when:at+1.94,
    drive:36,ff0:760*o.dull,ff1:300,formants:[[390*F,3.4,240*F,.8],[840*F,4.4,470*F,.42]],
    am:.52,amRate:16,verb:.9*o.wet,atk:.03,pan:o.pan});
  noiseVoice({dur:.52,vol:.12*v,when:at+1.94,filter:'bandpass',ff0:540,ff1:210,q:2,
    am:.62,amRate:14,verb:.7,pan:o.pan});
  breathOut(v,o.pan,at+2.28,.85);
}
function roarGhidorah(v,opts){
  const o=roarOpts(v,opts);v=o.v;duckBGM(.23,2.4);
  breathIn(v,o.pan,900,1900,0);
  /* three heads cackling at different pitches, staggered in stereo,
     each with its own little vocal tract, clicks and screech partials */
  const P=o.pitch,F=o.form;
  const heads=[{f:648,pan:-.58,at:.1},{f:918,pan:0,at:.24},{f:536,pan:.58,at:.38}];
  for(const h of heads){
    const pan=clamp(o.pan+h.pan,-.9,.9);
    for(let i=0;i<7;i++){
      const f=h.f*P*(1-i*.052)*rnd(.985,1.02);
      voice({type:'sawtooth',pts:[[0,f*1.27],[.07,f],[.14,f*.58]],dur:.175,
        vol:.155*v,when:h.at+o.jit+i*.152,drive:15,filter:'lowpass',
        ff0:4200*o.dull,ff1:2400*o.dull,q:.8,pan:pan,verb:.62*o.wet,atk:.011,
        formants:[[f*1.45*F,4.5,f*1.05*F,.75],[f*2.9*F,6,f*2.1*F,.42],[f*4.6*F,7,f*3.4*F,.2]],
        rough:.1,roughRate:34});
      voice({type:'sine',pts:[[0,f*2.76],[.11,f*2.31]],dur:.13,vol:.035*v,
        when:h.at+i*.152,ff0:6800*o.dull,ff1:4600,pan:pan,verb:.5,atk:.005});
      noiseVoice({dur:.05,vol:.065*v,when:h.at+i*.152,filter:'highpass',
        ff0:3400,ff1:5400,pan:pan,atk:.004}); /* beak click */
    }
    voice({type:'triangle',pts:[[0,h.f*.5*P],[.55,h.f*.63*P],[1.25,h.f*.39*P]],dur:1.35,
      vol:.075*v,when:h.at,filter:'bandpass',ff0:1350*o.dull,ff1:820,q:2.6,pan:pan,
      verb:.7*o.wet,atk:.07,hold:.4,
      formants:[[980*F,3,680*F,.6],[2100*F,4.5,1400*F,.3]]});
  }
  noiseVoice({dur:1.8,vol:.07*v,when:.12,filter:'highpass',ff0:5200*o.dull,ff1:6900,
    atk:.12,hold:.7,verb:.45,pan:o.pan}); /* snake hiss */
  noiseVoice({dur:1.5,vol:.085*v,when:.16,filter:'bandpass',ff0:3350*o.dull,ff1:2850,q:9,
    am:.86,amRate:31,amType:'square',atk:.07,hold:.55,pan:o.pan}); /* rattle */
  breathOut(v,o.pan,1.72,.65);
}
function roarMecha(v,opts){
  const o=roarOpts(v,opts);v=o.v;duckBGM(.23,2.2);
  const P=o.pitch;
  /* servo intake whir before the screech */
  noiseVoice({dur:.3,vol:.07*v,filter:'bandpass',ff0:650,ff1:2400,q:7,atk:.05,hold:.08,pan:o.pan});
  voice({type:'sine',pts:[[0,1180*P],[.28,2260*P]],dur:.3,vol:.035*v,ff0:5200,ff1:6800,pan:o.pan});
  /* electronic screech-cackle: FM carrier through metallic formants */
  if(AC&&!muted){
    const t0=AC.currentTime+.2+o.jit;
    const car=AC.createOscillator(),mod=AC.createOscillator(),mg=AC.createGain();
    car.type='sawtooth';mod.type='sine';
    car.frequency.setValueAtTime(735*P,t0);
    car.frequency.exponentialRampToValueAtTime(1460*P,t0+.34);
    car.frequency.exponentialRampToValueAtTime(905*P,t0+.84);
    car.frequency.exponentialRampToValueAtTime(505*P,t0+1.38);
    mod.frequency.setValueAtTime(1210*P,t0);
    mod.frequency.exponentialRampToValueAtTime(2280*P,t0+.42);
    mod.frequency.exponentialRampToValueAtTime(960*P,t0+1.32);
    mg.gain.setValueAtTime(950*v,t0);
    mg.gain.exponentialRampToValueAtTime(130,t0+1.38);
    const sum=AC.createGain();sum.gain.value=.95;
    [[1500,3.2,.75],[2650,4.6,.5],[4200,6,.28]].forEach(fm=>{
      const bp=AC.createBiquadFilter();bp.type='bandpass';
      bp.frequency.setValueAtTime(fm[0]*o.form*o.dull,t0);
      bp.frequency.exponentialRampToValueAtTime(fm[0]*.72*o.form,t0+1.4);
      bp.Q.value=fm[1];
      const fg=AC.createGain();fg.gain.value=fm[2];
      car.connect(bp);bp.connect(fg);fg.connect(sum);
    });
    const fl=AC.createBiquadFilter();fl.type='lowpass';
    fl.frequency.setValueAtTime(5200*o.dull,t0);
    fl.frequency.exponentialRampToValueAtTime(2600,t0+1.4);
    const g=AC.createGain();
    g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(.19*v,t0+.06);
    g.gain.setValueAtTime(.19*v,t0+.9);g.gain.exponentialRampToValueAtTime(.0008,t0+1.46);
    let out=g;
    if(AC.createStereoPanner){const pn=AC.createStereoPanner();pn.pan.value=o.pan;g.connect(pn);out=pn;}
    mod.connect(mg);mg.connect(car.frequency);sum.connect(fl);fl.connect(g);out.connect(sfxBus);
    if(verb){const send=AC.createGain();send.gain.value=.6*o.wet;out.connect(send);send.connect(verb);}
    car.start(t0);mod.start(t0);car.stop(t0+1.52);mod.stop(t0+1.52);
  }
  [2093,2637,3520,4699].forEach((f,i)=> /* metallic clang partials, inharmonic */
    voice({type:'sine',pts:[[0,f*P],[.62,f*.965*P]],dur:.68-i*.09,vol:(.052-i*.008)*v,
      when:.24+i*.07,ff0:6800*o.dull,ff1:4300,verb:.68*o.wet,atk:.004,pan:o.pan+(i-1.5)*.18}));
  for(let i=0;i<6;i++) /* cackle pulses */
    voice({type:'sawtooth',pts:[[0,(1580-i*118)*P],[.06,(985-i*88)*P]],dur:.095,vol:.062*v,
      when:.78+i*.125,filter:'lowpass',ff0:4600*o.dull,ff1:2800,drive:10,atk:.006,pan:o.pan,
      formants:[[2400,5,1800,.7],[3900,6.5,2900,.35]]});
  noiseVoice({dur:1.35,vol:.055*v,when:.2,filter:'bandpass',ff0:720,ff1:2700,q:8,
    atk:.09,hold:.55,pan:o.pan}); /* servo whir */
  voice({type:'sine',pts:[[0,94*P],[1.3,62*P]],dur:1.42,vol:.21*v,when:.2,
    ff0:310,ff1:155,atk:.06,hold:.5,pan:o.pan});
  noiseVoice({dur:.5,vol:.045*v,when:1.62,filter:'bandpass',ff0:2400,ff1:700,q:6,pan:o.pan}); /* vent hiss */
}
function roarGamera(v,opts){
  const o=roarOpts(v,opts);v=o.v;duckBGM(.23,2.5);
  breathIn(v,o.pan,520,1050,0);
  /* emotional trumpet-like bellow: rises plaintively through an open
     vowel tract, vibrato widening at the peak, then falls away */
  const at=.15+o.jit,P=o.pitch,F=o.form;
  const cry=[[0,168],[.34,292],[.64,398],[1.0,352],[1.42,264],[1.82,192]]
    .map(p=>[p[0],p[1]*P]);
  const tract=[[660*F,3,520*F,.85],[1180*F,4,880*F,.52],[2450*F,5.5,1700*F,.26]];
  [-.14,.14].forEach((pan,i)=>{
    voice({type:'sawtooth',pts:cry.map(p=>[p[0],p[1]*(i?1.005:.996)]),dur:1.95,
      vol:.185*v,when:at,drive:9,filter:'lowpass',ff0:2600*o.dull,ff1:1500*o.dull,q:.8,
      formants:tract,vib:8,vibRate:5.4,rough:.05,roughRate:19,
      verb:.9*o.wet,atk:.08,hold:.6,pan:o.pan+pan});
  });
  voice({type:'sawtooth',pts:cry.map(p=>[p[0],p[1]*2]),dur:1.9,vol:.06*v,when:at,
    filter:'lowpass',ff0:3000*o.dull,ff1:1900,
    formants:[[1050*F,4,780*F,.65],[2100*F,5,1450*F,.35]],
    vib:14,vibRate:5.4,verb:.8*o.wet,atk:.09,hold:.55,pan:o.pan});
  [2.99,4.16].forEach((m,i)=>
    voice({type:'triangle',pts:cry.map(p=>[p[0],p[1]*m]),dur:1.7-i*.2,vol:(.032-i*.01)*v,
      when:at+.04,filter:'bandpass',ff0:(1750+i*950)*o.dull,ff1:1200+i*600,q:4,
      vib:20,vibRate:5.4,verb:.75*o.wet,atk:.1,hold:.45,pan:o.pan+(i?-.24:.24)}));
  voice({type:'triangle',pts:cry.map(p=>[p[0],p[1]*.5]),dur:1.95,vol:.23*v,when:at,
    ff0:680,ff1:430,verb:.55,atk:.08,hold:.6,pan:o.pan});
  noiseVoice({dur:1.8,vol:.055*v,when:at,filter:'bandpass',ff0:980*o.dull,ff1:590,q:1.7,
    atk:.12,hold:.65,verb:.6,pan:o.pan,
    formants:[[760*F,2.2,500*F,.6],[1550*F,3,950*F,.3]]}); /* breath through the cry */
  voice({type:'sine',pts:[[0,86*P],[.65,99*P],[1.95,72*P]],dur:2.0,vol:.3*v,when:at,
    ff0:270,ff1:145,atk:.08,hold:.6,pan:o.pan});
  breathOut(v,o.pan,at+1.92,.8);
}
const ROARS={godzilla:roarGodzilla,ghidorah:roarGhidorah,mecha:roarMecha,gamera:roarGamera};
const SFX={
  roar(kind,vol,opts){
    if(kind===true)kind='godzilla';else if(!kind||kind===false)kind='ghidorah';
    (ROARS[kind]||roarGodzilla)(vol==null?1:vol,opts);
  },
  roarAt(kind,x,y,vol){ /* distance-attenuated cry from a world position */
    let dist=0,pan=0;
    try{
      if(typeof G!=='undefined'&&G&&G.kaiju){
        const dx=x-G.kaiju.x,dy=y-G.kaiju.y;
        dist=Math.hypot(dx,dy);
        const fx=Math.sin(camYaw),fz=Math.cos(camYaw);
        pan=dist>1?clamp((dx*(-fz)+dy*fx)/dist,-.8,.8)*.75:0;
      }
    }catch(e){}
    SFX.roar(kind,vol,{dist:dist,pan:pan});
  },
  stomp(power){ /* deep ground thump: sub drop + skin hit + debris crackle.
       power ~0.5 = a walking footstep, 1 = STOMP, 1.28 = Gamera belly-flop */
    const p=power==null?.5:clamp(power,0,1.4);
    voice({type:'sine',pts:[[0,112],[.34,34]],dur:.55,vol:.95*p,ff0:420,ff1:110,atk:.006});
    if(p>.68)voice({type:'sine',pts:[[0,62],[.62,24]],dur:.78,vol:.9*p,ff0:220,ff1:70,atk:.008,verb:.22}); /* sub */
    voice({type:'triangle',pts:[[0,164],[.2,58]],dur:.32,vol:.36*p,ff0:720,ff1:230,atk:.005});
    noiseVoice({dur:.46,vol:.52*p,filter:'lowpass',ff0:680,ff1:64,atk:.006,verb:p>.68?.3:0});
    noiseVoice({dur:.16,vol:.17*p,filter:'bandpass',ff0:1500,ff1:680,q:1.4,atk:.004});
    if(p>.68)for(let i=0;i<4;i++)noiseVoice({dur:.24,vol:.13*p,when:.05+i*.09+Math.random()*.05,
      filter:'bandpass',ff0:760-i*130,ff1:190,q:1.7,rate:.85}); /* debris chunks landing */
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
    }else{ /* atomic breath: dorsal charge hum + crackling plasma */
      voice({type:'sawtooth',pts:[[0,196],[.42,74]],dur:.48,vol:.2,drive:16,ff0:1500,ff1:620,am:.35,amRate:29,
        formants:[[520,3.4,380,.75],[1250,4.4,820,.42]]});
      noiseVoice({dur:.44,vol:.26,filter:'bandpass',ff0:850,ff1:2700,q:1.2,atk:.03,hold:.16,
        formants:[[1100,2.4,2300,.6],[2600,3.4,4200,.3]]});
      for(let i=0;i<5;i++)noiseVoice({dur:.05,vol:.09,when:.05+i*.085+rnd(0,.03),
        filter:'highpass',ff0:3600,ff1:6800,am:.8,amRate:57,amType:'square',pan:rnd(-.35,.35)});
      voice({type:'sine',pts:[[0,58],[.44,44]],dur:.5,vol:.4,ff0:240,ff1:130,atk:.03,hold:.16});
    }
  },
  zap(){ /* gravity-lightning arc: crackle, sizzle and a falling whine */
    const pan=rnd(-.45,.45);
    noiseVoice({dur:.16,vol:.16,filter:'highpass',ff0:3000,ff1:7600,am:.82,amRate:53,amType:'square',pan:pan});
    noiseVoice({dur:.22,vol:.07,filter:'bandpass',ff0:5200,ff1:2600,q:2.2,pan:-pan,verb:.35});
    voice({type:'sawtooth',pts:[[0,rnd(1500,2200)],[.12,430]],dur:.14,vol:.05,
      filter:'lowpass',ff0:5200,ff1:2200,drive:8,pan:pan,
      formants:[[2600,5,1500,.7],[4700,6,2800,.35]]});
    voice({type:'sine',pts:[[0,118],[.14,72]],dur:.16,vol:.1,ff0:380,ff1:190,pan:pan});
  },
  beamLoop(kind){ /* sustained breath texture, called on a tick */
    if(kind==='ghidorah'){SFX.zap();return;}
    if(kind==='mecha'){
      noiseVoice({dur:.14,vol:.07,filter:'bandpass',ff0:2400,ff1:1700,q:5});
      voice({type:'sine',pts:[[0,1180],[.13,1040]],dur:.14,vol:.035,ff0:4000,ff1:3200});
    }else{ /* atomic breath sustain: roaring plasma + throat rumble */
      noiseVoice({dur:.16,vol:.11,filter:'bandpass',ff0:760,ff1:2100,q:1.1,pan:rnd(-.2,.2),
        formants:[[980,2.2,1700,.6],[2400,3.2,3600,.3]]});
      voice({type:'sawtooth',pts:[[0,98],[.15,82]],dur:.16,vol:.07,drive:14,ff0:900,ff1:520,am:.42,amRate:31,
        formants:[[470,3.4,360,.7],[1180,4.4,820,.4]]});
      if(Math.random()<.55)noiseVoice({dur:.045,vol:.06,filter:'highpass',ff0:3800,ff1:7000,
        am:.8,amRate:61,amType:'square',pan:rnd(-.5,.5)});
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
    }else{ /* atomic breath release: plasma roar over a sub-bass wave */
      voice({type:'sawtooth',pts:[[0,150+pow*70],[.55+pow*.4,52]],dur:.6+pow*.45,vol:.19+pow*.15,drive:17,
        ff0:1700,ff1:520,am:.38,amRate:27,verb:.4,
        formants:[[540,3.2,340,.78],[1320,4.2,760,.45],[2900,5,1500,.24]]});
      noiseVoice({dur:.55+pow*.45,vol:.25+pow*.23,filter:'bandpass',ff0:700,ff1:2600,q:1.1,atk:.02,hold:.25,verb:.4,
        formants:[[1050,2.2,2100,.6],[2700,3.2,4300,.3]]});
      for(let i=0;i<3+Math.round(pow*4);i++)noiseVoice({dur:.05,vol:.07+pow*.05,
        when:.04+i*.09+rnd(0,.03),filter:'highpass',ff0:3400,ff1:7200,
        am:.8,amRate:59,amType:'square',pan:rnd(-.55,.55)});
      voice({type:'sine',pts:[[0,64],[.6+pow*.4,34]],dur:.65+pow*.45,vol:.42+pow*.3,ff0:280,ff1:90,atk:.01,hold:.2});
    }
    if(pow>.92)SFX.boom(true);
  },
  shoot(){noiseVoice({dur:.11,vol:.2,filter:'bandpass',ff0:1700,ff1:520,q:1.2,atk:.003});
    voice({type:'triangle',pts:[[0,620],[.1,170]],dur:.12,vol:.12,ff0:1600,ff1:600,atk:.003});},
  missile(){ /* launch whoosh with servo whine, panning past */
    const pan=rnd(-.55,.55);
    noiseVoice({dur:.58,vol:.14,filter:'bandpass',ff0:520,ff1:2600,q:2.1,atk:.05,hold:.18,pan:pan,
      formants:[[900,2.4,2400,.55],[2200,3.4,4200,.28]]});
    voice({type:'sawtooth',pts:[[0,340],[.5,1180]],dur:.54,vol:.032,filter:'bandpass',
      ff0:1700,ff1:3200,q:5,atk:.04,hold:.14,pan:-pan});
    noiseVoice({dur:.16,vol:.08,filter:'bandpass',ff0:2600,ff1:900,q:3,atk:.01,pan:pan});
  },
  fireball(big){ /* plasma fireball: swelling flame whoosh + deep core */
    duckBGM(.5,.8);
    noiseVoice({dur:.68,vol:.32,filter:'bandpass',ff0:1600,ff1:320,q:1.05,atk:.02,hold:.18,verb:.38,
      formants:[[1250,2,520,.65],[2800,3,1050,.3]]});
    noiseVoice({dur:.5,vol:.12,filter:'highpass',ff0:3200,ff1:1400,am:.55,amRate:29,atk:.03,hold:.12,pan:rnd(-.3,.3)});
    voice({type:'sawtooth',pts:[[0,big?196:262],[.55,82]],dur:.62,vol:.15,drive:12,
      ff0:1500,ff1:560,am:.3,amRate:24,formants:[[620,3.2,360,.72],[1450,4.2,760,.4]]});
    voice({type:'sine',pts:[[0,74],[.6,40]],dur:.66,vol:.4,ff0:320,ff1:130,atk:.015,hold:.16});
  },
  jetSpin(){
    duckBGM(.35,2.6);
    noiseVoice({dur:2.9,vol:.3,filter:'bandpass',ff0:480,ff1:1900,q:1.1,atk:.22,hold:2,verb:.35});
    noiseVoice({dur:2.9,vol:.13,filter:'highpass',ff0:2600,ff1:4600,am:.65,amRate:13,atk:.3,hold:1.9,pan:-.45});
    noiseVoice({dur:2.9,vol:.13,filter:'highpass',ff0:2300,ff1:4200,am:.65,amRate:13,atk:.34,hold:1.86,pan:.45});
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
  win(kind,skipRoar){
    if(!skipRoar)SFX.roar(kind||selKaiju,.9);
    [523,659,784,1047].forEach((f,i)=>{
      voice({type:'sawtooth',pts:[[0,f],[.42,f]],dur:.46,vol:.1,when:.25+i*.17,ff0:1900,ff1:1500,atk:.03,hold:.16,verb:.55});
      voice({type:'triangle',pts:[[0,f/2],[.42,f/2]],dur:.46,vol:.14,when:.25+i*.17,ff0:950,ff1:760,atk:.03,hold:.16,verb:.4});
    });
  },
  lose(kind,weakCry){
    if(weakCry)SFX.roar(kind||selKaiju,.42);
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
      vol:vol,when:when,ff0:950,ff1:1950,q:1.1,atk:.035,hold:dur*.45,dest:bgmBus,verb:.22}));
    voice({type:'triangle',pts:[[0,f/2],[dur,f/2]],dur:dur,vol:vol*.8,when:when,
      ff0:700,ff1:950,atk:.03,hold:dur*.45,dest:bgmBus});
    /* octave harmonic: phone speakers can't do the low fundamental */
    voice({type:'triangle',pts:[[0,f*2],[dur,f*2]],dur:dur,vol:vol*.42,when:when,
      ff0:2400,ff1:3000,atk:.03,hold:dur*.4,dest:bgmBus});
  }else if(kind==='bell'){
    voice({type:'sine',pts:[[0,f],[dur*1.8,f]],dur:dur*1.9,vol:vol,when:when,
      ff0:5200,ff1:4200,atk:.004,dest:bgmBus,verb:.5});
    voice({type:'sine',pts:[[0,f*2.76],[dur,f*2.7]],dur:dur*1.1,vol:vol*.32,when:when,
      ff0:7000,ff1:5600,atk:.003,dest:bgmBus,verb:.45});
    voice({type:'sawtooth',pts:[[0,f/2],[dur,f/2]],dur:dur,vol:vol*.4,when:when,
      ff0:1100,ff1:1500,atk:.09,hold:dur*.4,dest:bgmBus,verb:.3}); /* string bed */
  }else if(kind==='synth'){
    voice({type:'sawtooth',pts:[[0,f],[dur,f]],dur:dur,vol:vol,when:when,drive:6,
      filter:'lowpass',ff0:1300,ff1:3000,q:4,atk:.012,hold:dur*.4,dest:bgmBus});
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
    voice({type:'sine',pts:[[0,118],[.24,42]],dur:.3,vol:.36,when:when,ff0:420,ff1:130,atk:.005,dest:bgmBus});
    noiseVoice({dur:.2,vol:.13,when:when,filter:'lowpass',ff0:700,ff1:160,dest:bgmBus});
    noiseVoice({dur:.07,vol:.09,when:when,filter:'bandpass',ff0:1250,ff1:800,q:1.2,dest:bgmBus}); /* skin click phones can hear */
  }
  if(style==='march'&&(step%8===2||step%8===6))
    noiseVoice({dur:.13,vol:.15,when:when,filter:'bandpass',ff0:1900,ff1:1100,q:1.1,dest:bgmBus}); /* snare */
  if(style==='mech'){
    if(step%2===1)noiseVoice({dur:.045,vol:.07,when:when,filter:'highpass',ff0:6800,ff1:9000,dest:bgmBus});
    if(step%8===6)voice({type:'sine',pts:[[0,2637],[.16,2510]],dur:.18,vol:.05,when:when,ff0:6400,ff1:5200,atk:.003,dest:bgmBus,verb:.3});
  }
  if(style==='sparse'&&step%16===12)
    noiseVoice({dur:.5,vol:.05,when:when,filter:'bandpass',ff0:900,ff1:420,q:2,dest:bgmBus,verb:.4}); /* distant rumble */
  if(hot&&step%2===1)
    noiseVoice({dur:.05,vol:.065,when:when,filter:'highpass',ff0:6200,ff1:8600,dest:bgmBus});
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
        voice({type:'sawtooth',pts:[[0,mf(bass)],[spb*1.7,mf(bass)]],dur:spb*1.8,vol:.23,
          when:when,drive:7,ff0:750,ff1:1250,q:1.2,atk:.018,hold:spb*.7,dest:bgmBus});
        /* octave-up harmonic so the bass line survives a phone speaker */
        voice({type:'triangle',pts:[[0,mf(bass+12)],[spb*1.7,mf(bass+12)]],dur:spb*1.8,vol:.13,
          when:when,ff0:1500,ff1:1900,atk:.018,hold:spb*.7,dest:bgmBus});
        voice({type:'sine',pts:[[0,mf(bass-12)],[spb*1.7,mf(bass-12)]],dur:spb*1.8,vol:.15,
          when:when,ff0:300,ff1:210,atk:.015,hold:spb*.7,dest:bgmBus});
      }
      const lead=theme.lead[s];
      if(lead)bgmNote(theme.leadVoice,lead,when,spb*1.9,finalMin?.19:.16);
      const stab=theme.stab[s];
      if(stab)[0,7,12].forEach(iv=>bgmNote('brass',stab+iv,when,spb*2.6,.075));
      if(hot&&s%4===2&&lead)bgmNote(theme.leadVoice,lead+12,when,spb*1.2,.065);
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

