/* Kaiju Rampage 3D v1.5.0 — net.js: PeerJS multiplayer.
   Host-authoritative: the host runs the real simulation (army,
   buildings, landmarks, relics, damage, score, timer). Guests send
   inputs (move direction + beam held, ~15x/sec, plus stomp/special
   taps instantly) and render the host's snapshots (~12x/sec) plus
   reliable effect events. Everyone builds the identical city from a
   shared seed, so building ids match on every screen. */
"use strict";

/* ================= MULTIPLAYER CONFIG =================
   Default: the free PeerJS Cloud signaling server (0.peerjs.com).
   That server only introduces players to each other — the game
   itself travels directly phone-to-phone (WebRTC), so you do NOT
   need to run or pay for any server to play.
   Later, if you run your own PeerServer, point the game at it here:
     host: 'peer.yourdomain.com', port: 443, path: '/peerjs',
     secure: true, key: 'peerjs'
   iceServers: leave null for the default STUN servers. If friends
   on strict networks can't connect, add a TURN server here, e.g.
     iceServers: [{urls:'stun:stun.l.google.com:19302'},
       {urls:'turn:turn.yourdomain.com:3478',username:'u',credential:'p'}]
   ====================================================== */
const NET_CONFIG={
  host:null,port:null,path:null,secure:null,key:null,
  iceServers:null
};
const GAME_VER='1.5.0';
const NET={
  peer:null,isHost:false,inRoom:false,playing:false,code:'',
  mySlot:-1,name:'',kind:'godzilla',ready:false,
  roster:[null,null,null,null], /* host: entries may hold .conn; guest: mirror */
  hostConn:null,settings:{mode:'royale',city:'nyc'},
  pingMs:null,pingTimer:0,snapTimer:0,inputTimer:0,lastBeamSent:null,
  suppressBannerUntil:0,joinTimeout:null,starting:false,pendingInvite:null
};
const CODE_CHARS='ABCDEFGHJKMNPQRSTUVWXYZ23456789'; /* no I/L/O/0/1 mix-ups */
function makeRoomCode(){
  let s='';for(let i=0;i<6;i++)s+=CODE_CHARS[Math.floor(Math.random()*CODE_CHARS.length)];
  return 'KAIJU-'+s;
}
function cleanName(n){
  n=String(n==null?'':n).replace(/[<>&"'`\\]/g,'').trim().slice(0,14);
  return n||'KaijuFan';
}
function peerOptions(){
  /* Signaling destination comes from NET_CONFIG in this file only —
     never from the page URL, so a crafted invite link cannot point
     a joining player at someone else's server. */
  if(!NET_CONFIG.host)
    return NET_CONFIG.iceServers?{config:{iceServers:NET_CONFIG.iceServers}}:undefined;
  const o={host:NET_CONFIG.host,
    port:+(NET_CONFIG.port||443),
    path:NET_CONFIG.path||'/',
    secure:NET_CONFIG.secure==null?true:NET_CONFIG.secure};
  if(NET_CONFIG.key)o.key=NET_CONFIG.key;
  if(NET_CONFIG.iceServers)o.config={iceServers:NET_CONFIG.iceServers};
  return o;
}
function mpStatus(txt,isErr){
  for(const id of['mpStatus','lobbyStatus']){
    const el=document.getElementById(id);
    if(el){el.textContent=txt||'';el.classList.toggle('err',!!isErr);}
  }
}
function netSend(conn,msg){
  try{if(conn&&conn.open)conn.send(msg);}catch(e){}
}
function netBroadcast(msg){
  if(!NET.isHost)return;
  for(const r of NET.roster)if(r&&r.conn)netSend(r.conn,msg);
}
function lobbyPayload(){
  return{t:'lobby',mode:NET.settings.mode,city:NET.settings.city,
    roster:NET.roster.map(r=>r?{name:r.name,kind:r.kind,ready:!!r.ready,
      human:!!r.human,host:!!r.host}:null)};
}
function broadcastLobby(){netBroadcast(lobbyPayload());renderLobby();}

/* ---------- screens ---------- */
function netShowMpScreen(){
  const nameEl=document.getElementById('mpName');
  if(NET.name&&!nameEl.value)nameEl.value=NET.name;
  mpStatus('');
}
function showLobbyScreen(){
  clearCinematic();
  document.getElementById('menu').classList.remove('hidden');
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('overMenu').classList.add('hidden');
  document.getElementById('pauseMenu').classList.add('hidden');
  showStep('lobby');
  renderLobby();
}
function renderLobby(){
  if(!NET.inRoom)return;
  const title=document.getElementById('lobbyTitle');
  title.textContent=NET.isHost?'👑 Your Room':'🌐 Room '+NET.code;
  document.getElementById('lobbyCodeBox').classList.toggle('hidden',!NET.isHost);
  document.getElementById('lobbyCode').textContent=NET.code;
  document.getElementById('lobbyHostBox').classList.toggle('hidden',!NET.isHost);
  document.getElementById('mpStartBtn').classList.toggle('hidden',!NET.isHost);
  const mode=NET.settings.mode,total=mode==='vs'?2:4;
  const humans=NET.roster.filter(r=>r&&r.human).length;
  let html='';
  for(let slot=0;slot<4;slot++){
    const r=NET.roster[slot];
    if(r&&r.human){
      html+='<div class="lobby-row"><span class="dot" style="background:'+SLOT_COLORS[slot]+'"></span>'+
        '<span class="who">'+(r.host?'👑 ':'')+escHtml(r.name)+(slot===NET.mySlot?' (you)':'')+'</span>'+
        '<span class="what">'+KAIJU[r.kind].emoji+' '+KAIJU[r.kind].name.split(' ')[0]+'</span>'+
        '<span class="ready'+(r.ready?' on':'')+'">'+(r.ready?'✅ READY':'⏳')+'</span></div>';
    }else if(slot<total){
      html+='<div class="lobby-row cpu"><span class="dot" style="background:'+SLOT_COLORS[slot]+'"></span>'+
        '<span class="who">🤖 CPU kaiju</span><span class="what">fills this slot</span>'+
        '<span class="ready">empty</span></div>';
    }
  }
  document.getElementById('lobbyPlayers').innerHTML=html;
  /* my kaiju chips */
  const kc=document.getElementById('lobbyKaiju');kc.innerHTML='';
  Object.keys(KAIJU).forEach(key=>{
    const b=document.createElement('button');
    b.className='mp-chip'+(key===selKaiju?' sel':'');
    b.textContent=KAIJU[key].emoji+' '+KAIJU[key].name.split(' ')[0];
    b.onclick=()=>{initAudio();selectKaiju(key,true);netSendPick();renderLobby();};
    kc.appendChild(b);
  });
  const cards=document.createElement('button');
  cards.className='mp-chip';cards.textContent='🎴 Move cards';
  cards.onclick=()=>{initAudio();SFX.pop();
    document.getElementById('kaijuNextBtn').textContent='Back to Lobby ›';
    showStep(2);};
  kc.appendChild(cards);
  /* host mode/city chips */
  document.querySelectorAll('#lobbyMode .mp-chip').forEach(ch=>{
    ch.classList.toggle('sel',ch.dataset.mode===mode);
    ch.onclick=()=>{if(!NET.isHost)return;initAudio();SFX.pop();
      NET.settings.mode=ch.dataset.mode;broadcastLobby();};
  });
  const cc=document.getElementById('lobbyCity');cc.innerHTML='';
  Object.keys(CITIES).forEach(key=>{
    const b=document.createElement('button');
    b.className='mp-chip'+(key===NET.settings.city?' sel':'');
    b.textContent=CITIES[key].emoji+' '+CITIES[key].name;
    b.onclick=()=>{if(!NET.isHost)return;initAudio();SFX.pop();
      NET.settings.city=key;broadcastLobby();};
    cc.appendChild(b);
  });
  const info=document.getElementById('lobbyInfo');
  const modeTxt=mode==='vs'?'⚔️ 1-vs-1':'👑 Battle Royale';
  const cityTxt=CITIES[NET.settings.city].emoji+' '+CITIES[NET.settings.city].name;
  if(NET.isHost){
    info.textContent=mode==='vs'
      ?(humans>2?'⚠️ 1-vs-1 is for 2 players — switch to Battle Royale for '+humans+' players.'
        :humans<2?'You can start now: a CPU kaiju will fill the other slot. Or wait for a friend to join with the code!'
        :'Ready when you are — press START BATTLE!')
      :(humans<4?'Empty slots will be filled by CPU kaiju. Share the code, or just start!'
        :'Full house! Press START BATTLE!');
  }else{
    info.textContent='Host picked: '+modeTxt+' in '+cityTxt+
      '. Pick your kaiju, tap Ready, and wait for the host to start!';
  }
  const rb=document.getElementById('mpReadyBtn');
  rb.textContent=NET.ready?'✅ Ready! (tap to undo)':'✅ Ready!';
  rb.classList.toggle('on',NET.ready);
  const sb=document.getElementById('mpStartBtn');
  sb.disabled=(mode==='vs'&&humans>2);
  sb.style.opacity=sb.disabled?.5:1;
}
function netSendPick(){
  NET.kind=selKaiju;
  if(NET.isHost){
    const me=NET.roster[NET.mySlot];if(me)me.kind=selKaiju;
    broadcastLobby();
  }else if(NET.inRoom){
    netSend(NET.hostConn,{t:'pick',kind:selKaiju});
  }
}

/* ---------- host ---------- */
function netHostRoom(){
  if(typeof Peer==='undefined'){
    mpStatus('😢 Multiplayer library did not load. Check your internet and reload the page.',true);
    return;
  }
  NET.name=cleanName(document.getElementById('mpName').value);
  document.getElementById('mpName').value=NET.name;
  initAudio();SFX.pop();
  mpStatus('👑 Creating your room…');
  let tries=0;
  clearTimeout(NET.joinTimeout);
  NET.joinTimeout=setTimeout(()=>{
    if(!NET.inRoom){
      mpStatus('😢 Could not reach the matchmaking server. Check your internet connection and try again.',true);
      netCleanupPeer();
    }
  },15000);
  const attempt=()=>{
    const code=makeRoomCode();
    const peer=new Peer(code,peerOptions());
    NET.peer=peer;NET.code=code;
    peer.on('open',()=>{
      clearTimeout(NET.joinTimeout);
      NET.isHost=true;NET.inRoom=true;NET.mySlot=0;NET.ready=false;
      NET.roster=[{name:NET.name,kind:selKaiju,ready:false,human:true,host:true,conn:null},
        null,null,null];
      NET.settings={mode:'royale',city:selCity};
      mpStatus('');
      showLobbyScreen();
    });
    peer.on('connection',conn=>hostOnConnection(conn));
    peer.on('disconnected',()=>{
      mpStatus('⚠️ Lost contact with the matchmaking server — reconnecting…');
      try{peer.reconnect();}catch(e){}
    });
    peer.on('error',err=>{
      if(err&&err.type==='unavailable-id'&&tries<8){
        tries++;try{peer.destroy();}catch(e){}attempt();return;
      }
      if(!NET.inRoom){
        mpStatus('😢 Could not create a room: '+peerErrText(err),true);
        netCleanupPeer();
      }
    });
  };
  attempt();
}
function hostOnConnection(conn){
  conn.on('data',msg=>hostOnData(conn,msg));
  conn.on('close',()=>hostGuestGone(conn));
  conn.on('error',()=>hostGuestGone(conn));
}
function hostFindEntry(conn){
  return NET.roster.find(r=>r&&r.conn===conn)||null;
}
function hostOnData(conn,msg){
  if(!msg||typeof msg!=='object'||typeof msg.t!=='string')return;
  const entry=hostFindEntry(conn);
  if(msg.t==='hello'){
    if(entry)return;
    if(NET.playing){
      netSend(conn,{t:'reject',reason:'That battle already started! Ask the host to finish, then join from the lobby.'});
      setTimeout(()=>{try{conn.close();}catch(e){}},300);return;
    }
    if(msg.ver!==GAME_VER){
      netSend(conn,{t:'reject',reason:'Version mismatch — everyone needs Kaiju Rampage v'+GAME_VER+'. Refresh the page to update!'});
      setTimeout(()=>{try{conn.close();}catch(e){}},300);return;
    }
    const slot=NET.roster.findIndex(r=>!r||!r.human);
    if(slot<0){
      netSend(conn,{t:'reject',reason:'That room is full (4 players max)!'});
      setTimeout(()=>{try{conn.close();}catch(e){}},300);return;
    }
    NET.roster[slot]={name:cleanName(msg.name),
      kind:KAIJU[msg.kind]?msg.kind:'godzilla',
      ready:false,human:true,host:false,conn:conn,pingMs:null};
    netSend(conn,{t:'welcome',slot:slot,code:NET.code});
    broadcastLobby();
    SFX.pop();
    return;
  }
  if(!entry)return;
  const slot=NET.roster.indexOf(entry);
  if(msg.t==='pick'&&KAIJU[msg.kind]){entry.kind=msg.kind;broadcastLobby();}
  else if(msg.t==='ready'){entry.ready=!!msg.ready;broadcastLobby();}
  else if(msg.t==='leave'){hostGuestGone(conn);}
  else if(msg.t==='ping'){netSend(conn,{t:'pong',at:msg.at});}
  else if(msg.t==='pong'){entry.pingMs=Math.max(0,Math.round(performance.now()-(+msg.at||0)));}
  else if(msg.t==='input'&&NET.playing&&G&&G.mp){
    const a=actorBySlot(slot);
    if(a&&!a.cpuControlled){
      let vx=clamp(+msg.vx||0,-1,1),vz=clamp(+msg.vz||0,-1,1);
      const m=Math.hypot(vx,vz);
      if(m>1){vx/=m;vz/=m;}
      a.netIn={vx:vx,vz:vz,mag:clamp(+msg.mag||0,0,1),beam:!!msg.beam};
    }
  }
  else if(msg.t==='act'&&NET.playing&&G&&G.mp&&G.state==='playing'){
    const a=actorBySlot(slot);
    if(a&&!a.cpuControlled&&!a.dead){
      if(msg.a==='stomp')doStomp(a);
      else if(msg.a==='special')doSpecial(a);
    }
  }
}
function hostGuestGone(conn){
  const entry=hostFindEntry(conn);
  if(!entry)return;
  const slot=NET.roster.indexOf(entry);
  entry.conn=null;
  if(NET.playing&&G&&G.mp){
    /* mid-battle: a CPU takes over their kaiju so the fight goes on */
    entry.human=false;entry.ready=false;
    const a=actorBySlot(slot);
    if(a&&!a.dead){
      a.cpuControlled=true;
      a.ai={think:.3,mode:'fight',target:null,beamCd:2,roarT:12,chargeHold:0,
        strafe:1,strafeT:3};
      a.pname=entry.name+' (CPU)';
      refreshNameTag(a);
    }
    const txt='🤖 '+entry.name+' left — CPU takes over!';
    showBanner(txt,2600);
    netBroadcast({t:'ev',ev:{k:'takeover',slot:slot,name:entry.name}});
  }else{
    NET.roster[slot]=null;
    mpStatus('👋 '+entry.name+' left the room.');
    broadcastLobby();
  }
  try{conn.close();}catch(e){}
}
function refreshNameTag(a){
  if(!a.model)return;
  if(a.nameTag){a.model.group.remove(a.nameTag);}
  if(a.slotRing){a.model.group.remove(a.slotRing);}
  buildNameTag(a);
}

/* ---------- guest ---------- */
function netJoinRoom(codeRaw){
  if(typeof Peer==='undefined'){
    mpStatus('😢 Multiplayer library did not load. Check your internet and reload the page.',true);
    return;
  }
  let code=String(codeRaw||'').trim().toUpperCase().replace(/\s+/g,'');
  if(!code){mpStatus('Type the room code your friend gave you first!',true);return;}
  if(!code.startsWith('KAIJU-'))code='KAIJU-'+code.replace(/^KAIJU/,'');
  NET.name=cleanName(document.getElementById('mpName').value);
  document.getElementById('mpName').value=NET.name;
  initAudio();SFX.pop();
  mpStatus('🚪 Knocking on room '+code+'…');
  const peer=new Peer(peerOptions());
  NET.peer=peer;NET.code=code;NET.isHost=false;
  let settled=false;
  const fail=txt=>{
    if(settled)return;settled=true;
    clearTimeout(NET.joinTimeout);
    mpStatus(txt,true);
    netCleanupPeer();
  };
  NET.joinTimeout=setTimeout(()=>fail(
    '😢 No answer from room '+code+'. Check the code, make sure the host still has the lobby open, and that you are both online. '+
    'If it keeps failing, try the same Wi-Fi — some networks block direct connections (a TURN server fixes that, see MULTIPLAYER-README).'),15000);
  peer.on('open',()=>{
    const conn=peer.connect(code,{reliable:true});
    NET.hostConn=conn;
    conn.on('open',()=>{
      netSend(conn,{t:'hello',name:NET.name,kind:selKaiju,ver:GAME_VER});
    });
    conn.on('data',msg=>{
      if(msg&&msg.t==='welcome'){settled=true;clearTimeout(NET.joinTimeout);}
      guestOnData(msg,fail);
    });
    conn.on('close',()=>guestHostGone());
    conn.on('error',()=>{
      if(!NET.inRoom)fail('😢 Connection to the host failed. '+natHint());
      else guestHostGone();
    });
  });
  peer.on('disconnected',()=>{
    if(NET.inRoom)mpStatus('⚠️ Lost contact with the matchmaking server — reconnecting…');
    try{peer.reconnect();}catch(e){}
  });
  peer.on('error',err=>{
    if(err&&err.type==='peer-unavailable'){
      fail('😢 Room '+code+' not found. Did the host create it yet? Check the code for typos!');
    }else if(!NET.inRoom){
      fail('😢 Could not join: '+peerErrText(err));
    }
  });
}
function natHint(){
  return 'Some Wi-Fi/mobile networks block direct player-to-player connections. Try the same Wi-Fi as the host, or ask the host about a TURN server (see MULTIPLAYER-README).';
}
function peerErrText(err){
  const type=err&&err.type||'';
  if(type==='network'||type==='server-error'||type==='socket-error'||type==='socket-closed')
    return 'the matchmaking server is unreachable. Check your internet connection and try again.';
  if(type==='browser-incompatible')
    return 'this browser does not support WebRTC multiplayer. Try Chrome, Edge, Firefox or Safari.';
  if(type==='ssl-unavailable')
    return 'the page needs to be served over HTTPS for multiplayer.';
  if(type==='invalid-id'||type==='invalid-key')
    return 'bad room code or server key configuration.';
  return 'something went wrong ('+(type||'unknown')+'). Try again in a moment.';
}
function guestOnData(msg,fail){
  if(!msg||typeof msg!=='object')return;
  if(msg.t==='reject'){
    if(fail)fail('😢 '+String(msg.reason||'The host said no.'));
    else{mpStatus('😢 '+String(msg.reason||'The host said no.'),true);netLeaveRoom(true);showStep('mp');}
    return;
  }
  if(msg.t==='welcome'){
    NET.inRoom=true;NET.mySlot=msg.slot|0;NET.ready=false;NET.code=msg.code||NET.code;
    mpStatus('');
    showLobbyScreen();
    return;
  }
  if(!NET.inRoom)return;
  if(msg.t==='lobby'){
    NET.settings={mode:msg.mode==='vs'?'vs':'royale',
      city:CITIES[msg.city]?msg.city:'nyc'};
    NET.roster=(Array.isArray(msg.roster)?msg.roster:[]).slice(0,4).map(r=>r?
      {name:cleanName(r.name),kind:KAIJU[r.kind]?r.kind:'godzilla',
       ready:!!r.ready,human:!!r.human,host:!!r.host,conn:null}:null);
    while(NET.roster.length<4)NET.roster.push(null);
    renderLobby();
  }
  else if(msg.t==='start'){startMpGame(msg);}
  else if(msg.t==='snap'){applySnapshot(msg);}
  else if(msg.t==='ev'){applyNetEvent(msg.ev);}
  else if(msg.t==='end'){showMpOver(msg.winner,msg.reason,msg.standings);}
  else if(msg.t==='toLobby'){returnToLobby();}
  else if(msg.t==='hostLeft'){guestHostGone('👑 The host left, so the room closed.');}
  else if(msg.t==='ping'){netSend(NET.hostConn,{t:'pong',at:msg.at});}
  else if(msg.t==='pong'){NET.pingMs=Math.max(0,Math.round(performance.now()-(+msg.at||0)));}
}
function guestHostGone(txt){
  if(!NET.inRoom)return;
  const wasPlaying=NET.playing;
  netCleanupPeer();
  NET.inRoom=false;NET.playing=false;NET.mySlot=-1;
  clearCinematic();
  clearEntities();G=null;stopBGM();beamHeld=false;
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('pingPill').classList.add('hidden');
  document.getElementById('overMenu').classList.add('hidden');
  document.getElementById('pauseMenu').classList.add('hidden');
  document.getElementById('menu').classList.remove('hidden');
  sceneData=buildScene(selCity,selKaiju);
  makeCards();showStep('mp');
  mpStatus(txt||(wasPlaying
    ?'😢 Connection to the host was lost, so the battle ended.'
    :'😢 Connection to the host was lost.'),true);
}
function netCleanupPeer(){
  clearTimeout(NET.joinTimeout);
  if(NET.peer){try{NET.peer.destroy();}catch(e){}NET.peer=null;}
  NET.hostConn=null;
}
function netLeaveRoom(silent){
  if(!NET.inRoom&&!NET.peer)return;
  if(NET.isHost){
    netBroadcast({t:'hostLeft'});
  }else if(NET.hostConn){
    netSend(NET.hostConn,{t:'leave'});
  }
  netCleanupPeer();
  NET.inRoom=false;NET.playing=false;NET.isHost=false;NET.mySlot=-1;
  NET.roster=[null,null,null,null];NET.pingMs=null;
  if(!silent)mpStatus('');
}

/* ---------- starting a battle ---------- */
function actorBySlot(slot){
  if(!G)return null;
  return allActors().find(a=>a.slot===slot)||null;
}
function netHostStart(){
  if(!NET.isHost||NET.playing)return;
  const mode=NET.settings.mode,total=mode==='vs'?2:4;
  const humans=NET.roster.filter(r=>r&&r.human);
  if(mode==='vs'&&humans.length>2){
    mpStatus('⚠️ 1-vs-1 is for 2 players — switch to Battle Royale!',true);return;
  }
  const usedKinds=humans.map(r=>r.kind);
  const spare=Object.keys(KAIJU).filter(k=>!usedKinds.includes(k));
  const roster=[];
  for(let slot=0;slot<total;slot++){
    const r=NET.roster[slot];
    if(r&&r.human){
      roster.push({name:r.name,kind:r.kind,human:true,host:!!r.host});
    }else{
      const kind=spare.length?spare.shift()
        :Object.keys(KAIJU)[irnd(0,3)];
      roster.push({name:'CPU '+KAIJU[kind].name.split(' ')[0],kind:kind,
        human:false,host:false});
    }
  }
  const seed=Math.floor(Math.random()*1000000000);
  const base={t:'start',seed:seed,mode:mode,city:NET.settings.city,roster:roster};
  NET.roster.forEach((r,slot)=>{
    if(r&&r.conn)netSend(r.conn,Object.assign({},base,{yourSlot:slot}));
  });
  startMpGame(Object.assign({},base,{yourSlot:0}));
}
function startMpGame(cfg){
  if(!cfg||!Array.isArray(cfg.roster))return;
  clearCinematic();
  initAudio();
  NET.playing=true;NET.starting=true;
  NET.suppressBannerUntil=performance.now()+1600;
  NET.snapTimer=0;NET.inputTimer=0;NET.lastBeamSent=null;
  guestMaps.enemies.clear();guestMaps.projs.clear();guestMaps.relics.clear();
  clearEntities();
  newGame(false,{seed:cfg.seed|0,mode:cfg.mode,city:cfg.city,
    roster:cfg.roster,mySlot:cfg.yourSlot|0,host:NET.isHost});
  NET.mySlot=cfg.yourSlot|0;
  document.getElementById('menu').classList.add('hidden');
  document.getElementById('pauseMenu').classList.add('hidden');
  document.getElementById('overMenu').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  document.getElementById('pingPill').classList.remove('hidden');
  document.getElementById('kaijuNextBtn').textContent='Next: City ›';
  stopBGM();startBGM(selKaiju);
  NET.starting=false;
  updatePingPill();
}
function returnToLobby(){
  NET.playing=false;NET.ready=false;
  clearCinematic();
  clearEntities();G=null;beamHeld=false;hideChargeHint();
  document.getElementById('pingPill').classList.add('hidden');
  if(NET.isHost){
    for(const r of NET.roster)if(r)r.ready=false;
    /* slots whose human left mid-battle become empty again */
    NET.roster=NET.roster.map(r=>(r&&!r.human&&!r.host)?null:r);
  }
  sceneData=buildScene(selCity,selKaiju);
  showLobbyScreen();
  if(NET.isHost)broadcastLobby();
}
function netRematch(){
  if(!G||!G.mp)return;
  if(!NET.isHost)return; /* guests wait for the host */
  netBroadcast({t:'toLobby'});
  returnToLobby();
}

/* ---------- host -> guests: events + snapshots ---------- */
function netEvent(ev){
  if(!NET.isHost||!NET.playing||NET.starting||(G&&G.over))return; /* cinematic is local-only */
  netBroadcast({t:'ev',ev:ev});
}
function netBannerHook(txt,dur){
  if(!NET.isHost||!NET.playing||NET.starting||(G&&G.over))return;
  if(performance.now()<NET.suppressBannerUntil)return;
  if(/for 14s!$/.test(txt)||/^(💚|⚔️|💨|🛡️) [A-Z ]+!$/.test(txt))return; /* personal relic banner */
  netBroadcast({t:'ev',ev:{k:'banner',txt:String(txt).slice(0,80),dur:dur||1900}});
}
const r1=v=>Math.round(v*10)/10, r0=v=>Math.round(v);
function buildSnapshot(){
  const actors=allActors().map(a=>({
    slot:a.slot,x:r0(a.x),y:r0(a.y),h:r1(a.heading*100)/100,alt:r0(a.alt||0),
    hp:r0(a.hp),maxhp:a.maxhp,en:r0(a.en),score:r0(a.score),
    buildings:a.buildings,level:a.level,dead:a.dead?1:0,moving:a.moving?1:0,
    charging:a.charging?1:0,cpow:a.charging?r1(chargePow(a)*100)/100:0,
    blast:a.blastT>0?1:0,bpow:r1((a.blastPow||0)*100)/100,
    jet:r1(a.jetT||0),stun:a.stunT>0?1:0,fall:r1(a.fallT||0),
    buffs:[r1(a.buffs.atk),r1(a.buffs.spd),r1(a.buffs.def)],
    heal:a.healFx>0?1:0,roar:a.roarT>0?1:0
  }));
  const dirty=[];
  for(const id of G.dirtyBuildings){
    const b=G.buildings[id];if(!b)continue;
    dirty.push([id,r0(b.hp),b.alive?1:0,b.landmark?r1(b.respawnT||0):0]);
  }
  G.dirtyBuildings.clear();
  /* landmarks always report respawn timers so guests count down in sync */
  for(const b of G.buildings)
    if(b.landmark&&!b.alive&&b.respawnT>0&&!dirty.some(d=>d[0]===b.id))
      dirty.push([b.id,0,0,r1(b.respawnT)]);
  return{t:'snap',actors:actors,dirty:dirty,
    enemies:G.enemies.filter(e=>!e.dead).map(e=>({
      id:e.nid,kind:e.kind,x:r0(e.x),y:r0(e.y),alt:r0(e.alt||0),
      dx:r1(e.dirX),dy:r1(e.dirY),hpf:r1(clamp(e.hp/e.maxhp,0,1)),
      stun:e.stun>0?1:0,ag:e.ag?1:0,spin:r1(e.spinA||0)})),
    projs:G.projs.filter(p=>p.t<7&&!(p.delay>0)).map(p=>{
      if(p.nid==null)p.nid=G.nextId++;
      return{id:p.nid,kind:p.kind,x:r0(p.x),y:r0(p.y),h:r0(p.h),
        vx:r0(p.vx||0),vy:r0(p.vy||0),vh:r0(p.vh||0),
        friendly:p.friendly?1:0,size:p.size||1};}),
    relics:G.relics.map(r=>({id:r.nid,type:r.type,x:r0(r.x),y:r0(r.y),
      life:r1(Math.max(0,r.life-r.t))})),
    timeLeft:r1(G.timeLeft),wave:G.wave,over:G.over?1:0};
}

/* ---------- guest: apply snapshot ---------- */
const guestMaps={enemies:new Map(),projs:new Map(),relics:new Map()};
function applySnapshot(s){
  if(!G||!G.mp||G.mpHost||G.over||!s||!Array.isArray(s.actors))return; /* local cinematic after end */
  for(const sa of s.actors){
    const a=actorBySlot(sa.slot);if(!a)continue;
    a.authX=sa.x;a.authY=sa.y;a.authHeading=sa.h;
    a.hp=sa.hp;a.maxhp=sa.maxhp;a.score=sa.score;
    a.buildings=sa.buildings;a.level=sa.level;
    a.buffs={atk:sa.buffs[0],spd:sa.buffs[1],def:sa.buffs[2]};
    a.healFx=sa.heal?Math.max(a.healFx,.4):0;
    a.stunT=sa.stun?Math.max(a.stunT,.2):0;
    a.fallT=sa.fall||0;
    if(sa.dead&&!a.dead){a.dead=true;a.beamOn=false;a.beams=[];a.charging=false;}
    if(!sa.dead)a.dead=false;
    if(a.isPlayer){
      a.altTarget=sa.alt;
      if(sa.jet>0)a.jetT=sa.jet;
      if(!a.charging)a.en=sa.en;
      if(Math.hypot(a.x-sa.x,a.y-sa.y)>260){a.x=sa.x;a.y=sa.y;}
      G.score=a.score;
    }else{
      a.en=sa.en;
      a.netMoving=!!sa.moving;
      a.altTarget=sa.alt;
      a.charging=!!sa.charging&&!a.dead;
      if(a.charging){a.chargeStartEn=100;a.chargeT=(sa.cpow||0)*CHARGE_TIME;}
      a.blastPow=sa.bpow||0;
      a.blastT=sa.blast?Math.max(a.blastT,.18):0;
      a.beamOn=!!sa.blast;
      a.jetT=sa.jet||0;
      if(sa.roar)a.roarT=Math.max(a.roarT,.3);
    }
  }
  if(Array.isArray(s.dirty))for(const d of s.dirty){
    const b=G.buildings[d[0]];if(!b)continue;
    const wasAlive=b.alive;
    if(d[1]<b.hp)b.shakeT=.3;
    b.hp=d[1];b.alive=!!d[2];
    if(b.landmark)b.respawnT=d[3]||0;
    if(b.mat){const dk=1-clamp(b.hp/b.maxhp,0,1);b.mat.color.setScalar(1-dk*.45);}
    if(b.alive&&!wasAlive){ /* landmark returned (event also fires) */
      if(b.group){b.group.scale.set(1,1,1);b.group.rotation.set(0,0,0);b.group.visible=true;}
      if(b.rubble)b.rubble.visible=false;
      b.deadT=0;b.fire=0;b.tilt=0;
    }
  }
  /* enemies */
  const seenE=new Set();
  for(const se of s.enemies||[]){
    seenE.add(se.id);
    let e=guestMaps.enemies.get(se.id);
    if(!e){
      e={kind:se.kind,x:se.x,y:se.y,alt:se.alt,dirX:se.dx,dirY:se.dy,
        hp:60,maxhp:60,stun:0,seed:Math.random()*9,dead:false,ag:null,spinA:0};
      e.model=buildEnemy(se.kind);scene.add(e.model.group);
      guestMaps.enemies.set(se.id,e);G.enemies.push(e);
    }
    e.authX=se.x;e.authY=se.y;e.alt=se.alt;e.dirX=se.dx;e.dirY=se.dy;
    e.hp=se.hpf*e.maxhp;e.stun=se.stun?.4:0;e.ag=se.ag?{}:null;e.spinA=se.spin||0;
  }
  for(const[id,e]of guestMaps.enemies){
    if(!seenE.has(id)){
      if(e.model)scene.remove(e.model.group);
      guestMaps.enemies.delete(id);
      G.enemies=G.enemies.filter(x=>x!==e);
    }
  }
  /* projectiles (visual only on guests) */
  const seenP=new Set();
  for(const sp of s.projs||[]){
    seenP.add(sp.id);
    let p=guestMaps.projs.get(sp.id);
    if(!p){
      p={kind:sp.kind,x:sp.x,y:sp.y,h:sp.h,vx:sp.vx,vy:sp.vy,vh:sp.vh,
        friendly:!!sp.friendly,size:sp.size,t:0};
      buildProjectileMesh(p);
      guestMaps.projs.set(sp.id,p);G.projs.push(p);
    }
    p.x=sp.x;p.y=sp.y;p.h=sp.h;p.vx=sp.vx;p.vy=sp.vy;p.vh=sp.vh;
  }
  for(const[id,p]of guestMaps.projs){
    if(!seenP.has(id)){
      if(p.mesh)scene.remove(p.mesh);
      guestMaps.projs.delete(id);
      G.projs=G.projs.filter(x=>x!==p);
    }
  }
  /* relics */
  const seenR=new Set();
  for(const sr of s.relics||[]){
    seenR.add(sr.id);
    let r=G.relics.find(x=>x.nid===sr.id);
    if(!r){spawnRelic(sr.x,sr.y,sr.type,sr.id);r=G.relics[G.relics.length-1];}
    if(r)r.life=r.t+sr.life;
  }
  for(let i=G.relics.length-1;i>=0;i--){
    if(!seenR.has(G.relics[i].nid)){
      scene.remove(G.relics[i].group);G.relics.splice(i,1);
    }
  }
  G.timeLeft=s.timeLeft;G.wave=s.wave;
}

/* ---------- guest: replay effect events ---------- */
function nearMe(x,y,d){return !G||Math.hypot(x-G.kaiju.x,y-G.kaiju.y)<(d||900);}
function applyNetEvent(ev){
  if(!G||!G.mp||G.mpHost||G.over||!ev||typeof ev.k!=='string')return;
  const a=ev.slot!=null?actorBySlot(ev.slot):null;
  const mine=a&&a.isPlayer;
  switch(ev.k){
    case 'banner':showBanner(String(ev.txt||''),ev.dur||1900);break;
    case 'stomp':{
      if(!a||mine)break;
      a.stompT=a.kind==='gamera'?.45:.32;
      spawnRing(a.x,4,a.y,cfgOf(a).stompR+(a.kind==='gamera'?85:40),
        a.kind==='gamera'?'#ff8a3c':'#ffb450',false);
      dust(a.x,a.y,30,true,10);
      burst(a.x,26,a.y,40,['#a1887f','#8d6e63','#d7ccc8','#ffb74d'],380,1.3,360);
      if(nearMe(a.x,a.y))SFX.stomp();
      shakeNear(a.x,a.y,12);
      break;}
    case 'special':{
      if(!a||mine)break;
      a.roarT=.85;
      if(ev.kind==='godzilla'){
        spawnRing(a.x,120,a.y,365,'#7fc4ff',true,0);
        spawnRing(a.x,4,a.y,345,'#ffffff',false,0);
        spawnRing(a.x,4,a.y,470,'#bfe8ff',true,.16);
        spawnFlash(a.x,150,a.y,330,'#8fd0ff');
        dust(a.x,a.y,20,true,10);
        floater(a.x,290,a.y,'ROAAAR! 📣','#8fd0ff',30);
        SFX.roarAt('godzilla',a.x,a.y,.95);
      }else if(ev.kind==='ghidorah'){
        spawnRing(a.x,150,a.y,500,'#ffd54f',true);
        spawnRing(a.x,4,a.y,500,'#c88cff',false);
        floater(a.x,330,a.y,'ANTI-GRAVITY! 🌀','#ffd54f',32);
        if(nearMe(a.x,a.y,1100))SFX.antigrav();
      }else if(ev.kind==='mecha'){
        floater(a.x,320,a.y,'MISSILE BARRAGE! 🚀','#dfe9ef',30);
        SFX.roarAt('mecha',a.x,a.y,.85);
      }else if(ev.kind==='gamera'){
        floater(a.x,340,a.y,'🌀 JET SPIN!','#ffb74d',32);
        spawnRing(a.x,4,a.y,240,'#ff8a3c',false);
        burst(a.x,80,a.y,44,['#ff7043','#ffb74d','#ffe082','#a5d6a7'],340,1,260);
        SFX.roarAt('gamera',a.x,a.y,.85);SFX.jetSpin();
      }
      shakeNear(a.x,a.y,8);
      break;}
    case 'blast':{
      if(!a||mine)break;
      const pow=clamp(+ev.pow||0,0,1);
      if(ev.kind==='gamera'){if(nearMe(a.x,a.y,1100))SFX.fireball(pow>.55);}
      else if(nearMe(a.x,a.y,1100))SFX.blast(ev.kind,pow);
      spawnRing(a.x,120,a.y,150+pow*230,cfgOf(a).beamColor,true);
      burst(a.x+a.dirX*70,140,a.y+a.dirY*70,Math.round(16+pow*40),
        [cfgOf(a).beamColor,'#ffffff','#ffb74d'],320+pow*220,.7,240);
      break;}
    case 'collapse':{
      const b=G.buildings[ev.bid];if(!b||!b.alive)break;
      b.alive=false;b.hp=0;b.deadT=0.0001;b.burnT=b.landmark?6:3.5;
      if(b.landmark)b.respawnT=35;
      if(b.rubble)b.rubble.visible=true;
      if(b.label)b.label.visible=false;
      if(b.hpBar)b.hpBar.visible=false;
      const atk=ev.slot>=0?actorBySlot(ev.slot):null;
      floater(b.x,b.h+44,b.y,(b.landmark?'⭐ ':'')+'+'+(ev.pts||0),
        atk?cfgOf(atk).color:'#ffffff',b.landmark?30:20);
      burst(b.x,b.h*.45,b.y,b.landmark?56:34,
        [b.color,shadeHex(b.color,.7),'#8d6e63','#b0bec5','#ffd54f'],320,1.4,270);
      explodeAt(b.x,b.h*.32,b.y,b.landmark?1:.6);
      dust(b.x,b.y,b.landmark?24:15,true,16);
      fireP(b.x,b.h*.3,b.y,b.landmark?26:14);
      if(nearMe(b.x,b.y,1200)){SFX.boom(b.landmark);setTimeout(()=>SFX.crumble(),120);}
      shakeNear(b.x,b.y,b.landmark?14:7);
      break;}
    case 'respawn':{
      const b=G.buildings[ev.bid];
      if(b&&!b.alive)respawnLandmark(b);
      break;}
    case 'relic':{
      if(!G.relics.some(r=>r.nid===ev.nid)&&RELICS[ev.type])
        spawnRelic(ev.x,ev.y,ev.type,ev.nid);
      break;}
    case 'pickup':{
      const i=G.relics.findIndex(r=>r.nid===ev.nid);
      if(i>=0){scene.remove(G.relics[i].group);G.relics.splice(i,1);}
      if(a&&RELICS[ev.type]){
        const r=RELICS[ev.type];
        a.buffShow=ev.type;
        if(ev.type==='heal')a.healFx=2.6;
        floater(a.x,330,a.y,r.icon+' '+r.name+'!',r.color,30);
        burst(a.x,130,a.y,44,[r.color,'#ffffff'],340,1.2,320);
        spawnRing(a.x,4,a.y,210,r.color,false);
        if(mine)showBanner(r.icon+' '+r.name+(ev.type==='heal'?'!':' for 14s!'),1300);
        if(mine||nearMe(a.x,a.y))SFX.relic();
      }
      break;}
    case 'ko':{
      if(a){
        burst(a.x,110,a.y,140,['#ffd54f','#ff7043','#ffffff'],460,2.1,400);
        explodeAt(a.x,110,a.y,1.8);dust(a.x,a.y,44,true,20);
        SFX.boom(true);
        SFX.roarAt(a.kind,a.x,a.y,1);
        shakeNear(a.x,a.y,26);
        if(mine)showBanner('💤 YOU ARE OUT — watching the rest!',3000);
      }
      break;}
    case 'enemyDown':{
      burst(ev.x,ev.alt||36,ev.y,64,['#ff7043','#ffb74d','#546e7a','#ffd54f'],380,1.5,320);
      explodeAt(ev.x,(ev.alt||36)+8,ev.y,1.05);
      fireP(ev.x,26,ev.y,26);dust(ev.x,ev.y,16,true,14);
      if(nearMe(ev.x,ev.y,1100))SFX.boom(false);
      break;}
    case 'level':{
      if(a)floater(a.x,330,a.y,'⭐ POWER Lv'+ev.level+'!',cfgOf(a).color,28);
      break;}
    case 'burn':{
      const mesh=new THREE.Mesh(new THREE.CircleGeometry(ev.r,26),
        new THREE.MeshBasicMaterial({color:0xff6d00,transparent:true,opacity:.42,
          depthWrite:false,blending:THREE.AdditiveBlending}));
      mesh.rotation.x=-Math.PI/2;
      mesh.position.set(ev.x-WORLD.w/2,4.5,ev.y-WORLD.h/2);
      scene.add(mesh);
      G.burnPatches.push({x:ev.x,y:ev.y,r:ev.r,t:ev.life,life:ev.life,
        pow:ev.pow,owner:null,mesh:mesh,visualOnly:true});
      explodeAt(ev.x,40,ev.y,.95+(ev.pow||0)*.75);
      fireP(ev.x,36,ev.y,30);dust(ev.x,ev.y,14,true,12);
      if(nearMe(ev.x,ev.y,1100))SFX.boom((ev.pow||0)>.55);
      shakeNear(ev.x,ev.y,7);
      break;}
    case 'takeover':{
      if(a){a.pname=String(ev.name||a.pname)+' (CPU)';refreshNameTag(a);}
      showBanner('🤖 '+String(ev.name||'A player')+' left — CPU takes over!',2600);
      break;}
  }
}

/* ---------- guest local simulation (prediction + visuals) ---------- */
function readMoveInput(){
  let mx=0,my=0;
  if(keys['a']||keys['arrowleft'])mx-=1;
  if(keys['d']||keys['arrowright'])mx+=1;
  if(keys['w']||keys['arrowup'])my-=1;
  if(keys['s']||keys['arrowdown'])my+=1;
  if(joy.active&&(joy.dx||joy.dy)){mx=joy.dx;my=joy.dy;}
  const mm=Math.hypot(mx,my);
  const fx=Math.sin(camYaw),fz=Math.cos(camYaw);
  const rx=-fz,rz=fx;
  let vx=0,vz=0;
  if(mm>.1){
    const nx=mx/Math.max(1,mm),ny=my/Math.max(1,mm);
    vx=fx*(-ny)+rx*nx;vz=fz*(-ny)+rz*nx;
    const m2=Math.hypot(vx,vz)||1;vx/=m2;vz/=m2;
  }
  return{vx:vx,vz:vz,mag:Math.min(1,mm),mx:mx,my:my,mm:mm};
}
function guestReleaseCharge(a){
  if(!a.charging)return;
  const pow=Math.max(chargePow(a),.12);
  a.charging=false;a.chargeT=0;
  const cost=clamp(Math.round(pow*100),BEAM_MIN_COST,100);
  a.en=Math.max(0,a.en-cost);a.enDelay=.55;
  a.fireCd=a.kind==='gamera'?.55:.32;
  hideChargeHint();
  if(a.kind==='gamera'){
    SFX.fireball(pow>.55); /* the fireball itself arrives via snapshot */
    burst(a.x+a.dirX*70,150,a.y+a.dirY*70,22,['#ff7043','#ffb74d','#ffe082'],270,.7,190);
    if(pow>=.99)floater(a.x,340,a.y,'🌟 FULL FIREBALL!','#ffb74d',30);
  }else{
    a.blastPow=pow;a.blastT=.30+pow*.78;a.beamOn=true;
    SFX.blast(a.kind,pow);
    spawnRing(a.x,120,a.y,150+pow*230,cfgOf(a).beamColor,true);
  }
  shakeNear(a.x,a.y,3+pow*11);
}
function guestUpdate(dt){
  const k=G.kaiju,cfg=cfgOf(k);G.time+=dt;
  const cine=cineActive();
  if(cine)updateCinematic(dt);
  if(keys['q'])camYaw+=dt*1.9;
  if(keys['e'])camYaw-=dt*1.9;
  if(G.mode==='royale'&&!G.over){
    G.timeLeft=Math.max(0,G.timeLeft-dt);
    const sec=Math.ceil(G.timeLeft);
    if(sec<=10&&sec>0&&sec!==G.lastTickSec){G.lastTickSec=sec;SFX.tick();}
  }
  /* own movement: predict locally, reconcile gently to the host */
  const inp=readMoveInput();
  let vx=inp.vx,vz=inp.vz,mag=inp.mag;
  if(k.jetT>0&&mag<=.1){vx=Math.sin(k.heading);vz=Math.cos(k.heading);mag=1;}
  if(!cine)k.moving=mag>.1&&!k.dead&&!G.over&&k.stunT<=0&&!k.lift;
  if(k.moving){
    k.heading=angLerp(k.heading,Math.atan2(vx,vz),dt*(k.jetT>0?4.2:8));
    const sp=(k.jetT>0?465:cfg.speed)*spdMult(k)*(k.charging?.38:(k.blastT>0?.5:1))*mag;
    k.x=clamp(k.x+vx*sp*dt,60,WORLD.w-60);
    k.y=clamp(k.y+vz*sp*dt,80,WORLD.h-50);
    k.walk+=dt*7.4;
    camYaw=angLerp(camYaw,k.heading,dt*(REDUCED?.5:1.05));
    k.stepT-=dt;
    if(k.stepT<=0){k.stepT=.42;if(k.jetT<=0)SFX.stomp();dust(k.x,k.y,3,false,8);addShake(k.jetT>0?.7:1.6);}
  }
  if(!cine&&k.authX!=null&&!k.dead){
    const ex=k.authX-k.x,ey=k.authY-k.y,d=Math.hypot(ex,ey);
    if(d>260){k.x=k.authX;k.y=k.authY;}
    else if(d>4){const f=Math.min(1,dt*3.2);k.x+=ex*f;k.y+=ey*f;}
  }
  /* own beam charge (visual + energy; host does the damage) */
  const held=(beamHeld||keys['j'])&&!k.dead&&!G.over&&k.stunT<=0&&!k.lift&&k.jetT<=0;
  if(!cine&&held&&!k.charging)startCharge(k);
  else if(!cine&&!held&&k.charging){
    if(k.dead||k.stunT>0||k.lift||k.jetT>0||G.over)cancelCharge(k,false);
    else guestReleaseCharge(k);
  }
  tickCharge(k,dt);
  if(!cine)k.alt=lerp(k.alt||0,k.altTarget||0,Math.min(1,dt*9));
  if(k.jetT>0){
    k.jetT-=dt;
    if(k.jetT<=0){k.jetT=0;k.dizzyT=.95;k.roarT=.5;
      dust(k.x,k.y,30,true,10);
      floater(k.x,330,k.y,'💫 dizzy…','#a5d6a7',24);}
  }
  if(!cine&&(k.charging||k.blastT>0)&&!k.dead){
    const foe=nearestOf(allActors(),k,o=>o!==k&&!o.dead);
    if(foe&&foe.d<680){
      const want=Math.atan2(foe.o.x-k.x,foe.o.y-k.y);
      let diff=(want-k.heading)%(Math.PI*2);
      if(diff>Math.PI)diff-=Math.PI*2;if(diff<-Math.PI)diff+=Math.PI*2;
      if(Math.abs(diff)<.55)k.heading=angLerp(k.heading,want,dt*2.4);
    }
  }
  /* timers + remote interpolation */
  for(const a of allActors()){
    a.dirX=Math.sin(a.heading);a.dirY=Math.cos(a.heading);
    a.stompCd=Math.max(0,a.stompCd-dt);a.roarCd=Math.max(0,a.roarCd-dt);
    a.hurtT=Math.max(0,a.hurtT-dt);a.roarT=Math.max(0,a.roarT-dt);
    a.stompT=Math.max(0,a.stompT-dt);a.dizzyT=Math.max(0,a.dizzyT-dt);
    a.fireCd=Math.max(0,a.fireCd-dt);a.hintCd=Math.max(0,a.hintCd-dt);
    a.enDelay=Math.max(0,a.enDelay-dt);
    if(a.dead)a.fallT=Math.min(1,a.fallT+dt/2.8);
    if(a.jetT>0){a.jetAngle+=dt*23;
      if(Math.random()<dt*40)
        spawnP(a.x+rnd(-70,70),rnd(24,90),a.y+rnd(-70,70),rnd(-120,120),rnd(10,80),rnd(-120,120),
          rnd(.35,.8),['#ff7043','#ffb74d','#ffe082'][irnd(0,2)],-60,false);}
    if(a.blastT>0){
      a.blastT-=dt;
      const range=520+(a.blastPow||0)*350;
      const hit={ex:a.x+a.dirX*range,ey:a.y+a.dirY*range};
      a.beams=makeBeams(a,hit);a.beamOn=true;
      burst(hit.ex,84,hit.ey,Math.round(6+(a.blastPow||0)*13),
        [cfgOf(a).beamColor,'#ffffff','#ffb74d'],300,.65,240);
      if(a.isPlayer||cineWinner(a))addShake(.8+(a.blastPow||0)*2.2);
      if(a.blastT<=0){a.blastT=0;a.beamOn=false;a.beams=[];a.blastPow=0;}
    }else{a.beamOn=false;a.beams=[];}
    if(!a.isPlayer&&!cine){
      const f=Math.min(1,dt*11);
      if(a.authX!=null){
        const d=Math.hypot(a.authX-a.x,a.authY-a.y);
        if(d>320){a.x=a.authX;a.y=a.authY;}
        else{a.x+=(a.authX-a.x)*f;a.y+=(a.authY-a.y)*f;}
      }
      a.heading=angLerp(a.heading,a.authHeading==null?a.heading:a.authHeading,Math.min(1,dt*10));
      a.alt=lerp(a.alt||0,a.altTarget||0,Math.min(1,dt*9));
      a.moving=!!a.netMoving&&!a.dead;
      if(a.moving)a.walk+=dt*7.4;
      if(a.jetT>0)a.jetT=Math.max(0,a.jetT-dt);
    }
  }
  if(!k.charging&&k.blastT<=0&&k.enDelay<=0)
    k.en=Math.min(100,k.en+15*dt);
  G.beams=[];
  for(const a of allActors())for(const bm of a.beams)G.beams.push(bm);
  for(const r of G.relics)r.t+=dt;
  /* burn patches: visual only */
  for(let i=G.burnPatches.length-1;i>=0;i--){
    const bp=G.burnPatches[i];bp.t-=dt;
    if(Math.random()<dt*22)fireP(bp.x+rnd(-bp.r,bp.r)*.7,16,bp.y+rnd(-bp.r,bp.r)*.7,2);
    if(bp.mesh)bp.mesh.material.opacity=.16+.3*clamp(bp.t/(bp.life||3.4),0,1);
    if(bp.t<=0){if(bp.mesh)scene.remove(bp.mesh);G.burnPatches.splice(i,1);}
  }
  /* enemies + projectiles: interpolate/extrapolate between snapshots */
  for(const e of G.enemies){
    if(cine){if(!e.dead)cineFleeEnemy(e,dt);continue;}
    if(e.authX!=null){
      const f=Math.min(1,dt*10);
      e.x+=(e.authX-e.x)*f;e.y+=(e.authY-e.y)*f;
    }
  }
  if(cine)G.enemies=G.enemies.filter(e=>!e.dead);
  for(const p of G.projs){
    p.t+=dt;
    if(p.cine&&p.kind==='fireball')p.vh-=295*dt;
    if(p.cine&&p.kind==='missile'&&p.delay>0){p.delay-=dt;continue;}
    if(p.cine&&p.mesh)p.mesh.visible=true;
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.h+=p.vh*dt;
    if(p.kind==='fireball')fireP(p.x,p.h,p.y,3);
    if(p.cine&&p.kind==='missile')
      spawnP(p.x,p.h,p.y,rnd(-14,14),rnd(-8,20),rnd(-14,14),.55,'#e8e8e8',-16,true);
    if(p.mesh){
      p.mesh.position.set(p.x-WORLD.w/2,p.h,p.y-WORLD.h/2);
      _v1.set(p.x+p.vx-WORLD.w/2,p.h+p.vh,p.y+p.vy-WORLD.h/2);
      p.mesh.lookAt(_v1);
      if(p.flame){const s=.85+Math.random()*.4;p.flame.scale.set(s,1,s);}
    }
  }
  /* buildings: collapse animation, fires, landmark countdown */
  for(const b of G.buildings){
    if(b.shakeT>0)b.shakeT-=dt;
    if(b.alive&&b.fire>0){
      b.fire=Math.max(0,b.fire-dt*.06);
      if(Math.random()<dt*13)fireP(b.x,b.h*rnd(.55,.9),b.y,2);
    }
    if(!b.alive&&b.burnT>0){
      b.burnT-=dt;
      if(Math.random()<dt*9)fireP(b.x+rnd(-30,30),30,b.y+rnd(-30,30),2);
    }
    if(!b.alive&&b.deadT>0&&b.deadT<1){
      b.deadT=Math.min(1,b.deadT+dt*1.5);
      const u=b.deadT,e=1-Math.pow(1-u,2);
      if(b.group){
        b.group.scale.y=Math.max(.09,1-e*.92);
        b.group.rotation.z=b.tilt*3.2*e;
        b.group.rotation.x=b.tilt*2.1*e;
      }
      if(Math.random()<dt*16)dust(b.x,b.y,2,false,20);
    }
    if(!b.alive&&b.landmark&&b.respawnT>0)b.respawnT=Math.max(0,b.respawnT-dt);
    if(b.label&&b.alive){
      const d=Math.hypot(b.x-k.x,b.y-k.y);
      b.label.material.opacity=clamp(1.25-d/1150,0,1);
      b.label.visible=b.label.material.opacity>.03;
    }
  }
  G.shake=Math.max(0,G.shake-dt*48);
  updateHUD();
}

/* ---------- actions from local input ---------- */
function playerAction(what){
  if(!G||G.state!=='playing'||G.over)return;
  const k=G.kaiju;
  if(G.mp&&!G.mpHost){
    if(k.dead||k.stunT>0||k.lift||k.jetT>0||k.charging)return;
    if(what==='stomp'){
      if(k.stompCd>0)return;
      k.stompCd=.85;k.stompT=k.kind==='gamera'?.45:.32;
      spawnRing(k.x,4,k.y,cfgOf(k).stompR+(k.kind==='gamera'?85:40),
        k.kind==='gamera'?'#ff8a3c':'#ffb450',false);
      dust(k.x,k.y,36,true,10);
      burst(k.x,26,k.y,48,['#a1887f','#8d6e63','#d7ccc8','#ffb74d'],380,1.3,360);
      SFX.stomp();shakeNear(k.x,k.y,15);
    }else{
      if(k.roarCd>0)return;
      k.roarCd=cfgOf(k).specialCd;k.roarT=.85;
      applyNetEventSelfSpecial(k);
    }
    netSend(NET.hostConn,{t:'act',a:what});
    return;
  }
  if(what==='stomp')doStomp(k);else doSpecial(k);
}
function applyNetEventSelfSpecial(k){
  /* local visual for my special; host event replay skips me */
  if(k.kind==='godzilla'){
    spawnRing(k.x,120,k.y,365,'#7fc4ff',true,0);
    spawnRing(k.x,4,k.y,345,'#ffffff',false,0);
    spawnRing(k.x,4,k.y,470,'#bfe8ff',true,.16);
    spawnFlash(k.x,150,k.y,330,'#8fd0ff');
    dust(k.x,k.y,20,true,10);
    floater(k.x,290,k.y,'ROAAAR! 📣','#8fd0ff',30);
    SFX.roarAt('godzilla',k.x,k.y,1);
  }else if(k.kind==='ghidorah'){
    spawnRing(k.x,150,k.y,500,'#ffd54f',true);
    spawnRing(k.x,4,k.y,500,'#c88cff',false);
    floater(k.x,330,k.y,'ANTI-GRAVITY! 🌀','#ffd54f',32);
    SFX.antigrav();
  }else if(k.kind==='mecha'){
    floater(k.x,320,k.y,'MISSILE BARRAGE! 🚀','#dfe9ef',30);
    SFX.roarAt('mecha',k.x,k.y,.85);
  }else if(k.kind==='gamera'){
    floater(k.x,340,k.y,'🌀 JET SPIN!','#ffb74d',32);
    spawnRing(k.x,4,k.y,240,'#ff8a3c',false);
    SFX.roarAt('gamera',k.x,k.y,.9);SFX.jetSpin();
    k.jetT=Math.max(k.jetT,2.6); /* host snapshot keeps it honest */
  }
  shakeNear(k.x,k.y,9);
}

/* ---------- end of battle ---------- */
function netEndGame(winnerSlot,reason){
  if(!G||G.over)return;
  const standings=allActors().slice().sort((x,y)=>y.score-x.score).map(a=>({
    slot:a.slot,name:a.pname||cfgOf(a).name,kind:a.kind,
    score:Math.round(a.score),buildings:a.buildings,level:a.level,dead:a.dead}));
  netBroadcast({t:'end',winner:winnerSlot,reason:reason,standings:standings});
  showMpOver(winnerSlot,reason,standings);
}
function showMpOver(winnerSlot,reason,standings){
  if(!G||G.over)return;
  G.over=true;G.state='over';G.won=winnerSlot===NET.mySlot;
  stopBGM();hideChargeHint();G.beams=[];
  for(const a of allActors()){a.beamOn=false;a.beams=[];cancelCharge(a,false);a.blastT=0;}
  const rows=(standings&&standings.length?standings:
    allActors().slice().sort((x,y)=>y.score-x.score).map(a=>({
      slot:a.slot,name:a.pname,kind:a.kind,score:Math.round(a.score),
      buildings:a.buildings,level:a.level,dead:a.dead})));
  const winnerRow=rows.find(r=>r.slot===winnerSlot);
  const draw=winnerSlot<0||!winnerRow;
  const winnerActor=draw?actorBySlot(rows.length?rows[0].slot:-1):actorBySlot(winnerSlot);
  let title,text;
  if(draw){
    title='⏱ TIME UP — DRAW!';
    text='Nobody could split them! Final scores:';
  }else if(G.won){
    title=G.mode==='vs'?'🏆 YOU WIN THE DUEL!':'👑 YOU WIN!';
    text=reason==='time'
      ?'Top score when the clock ran out — '+Math.round(winnerRow.score).toLocaleString()+' points!'
      :'Last kaiju standing in '+CITIES[selCity].name+'! Final scores:';
  }else{
    title='💤 '+winnerRow.name+' WINS!';
    text=(reason==='time'
      ?winnerRow.name+' had the top score ('+Math.round(winnerRow.score).toLocaleString()+' points) when time ran out.'
      :winnerRow.name+' is the last kaiju standing in '+CITIES[selCity].name+'.')
      +' Final scores:';
  }
  document.getElementById('overTitle').textContent=title;
  document.getElementById('overText').textContent=text;
  document.getElementById('overStats').classList.add('hidden');
  document.getElementById('overStandings').classList.remove('hidden');
  document.getElementById('overPie').classList.toggle('hidden',G.mode!=='royale');
  document.getElementById('overStandings').innerHTML=rows.map((r,i)=>
    '<div class="srow'+(!draw&&r.slot===winnerSlot?' winner-row':'')+(r.slot===NET.mySlot?' me-row':'')+'"><span>'+(!draw&&r.slot===winnerSlot?'👑':(i+1)+'.')+'</span>'+
    '<span class="who" style="color:'+SLOT_COLORS[r.slot&3]+'">'+
    KAIJU[r.kind].emoji+' '+escHtml(r.name)+(r.slot===NET.mySlot?' (you)':'')+(r.dead?' 💥':'')+'</span>'+
    '<span class="sub2">🏙️ '+r.buildings+' · ⭐Lv'+r.level+'</span>'+
    '<span class="pts">'+Math.round(r.score).toLocaleString()+'</span></div>').join('');
  if(G.mode==='royale')drawPie(document.getElementById('overPie'),allActors());
  const again=document.getElementById('againBtn');
  again.textContent=NET.isHost?'↻ Back to Lobby (rematch)':'⏳ Waiting for host…';
  again.style.opacity=NET.isHost?1:.55;
  document.getElementById('overMenu').classList.add('hidden');
  const g=G;
  startEndCinematic({won:G.won,draw:draw,winner:winnerActor,
    loser:!G.won&&!draw?G.kaiju:null,
    onScore:()=>{if(G===g)document.getElementById('overMenu').classList.remove('hidden');}});
}

/* ---------- per-frame net tick + ping ---------- */
function updatePingPill(){
  const el=document.getElementById('pingPill');
  if(!NET.playing){el.classList.add('hidden');return;}
  el.classList.remove('hidden');
  let ms=NET.pingMs;
  if(NET.isHost){
    const pings=NET.roster.filter(r=>r&&r.conn&&r.pingMs!=null).map(r=>r.pingMs);
    ms=pings.length?Math.max.apply(null,pings):null;
    el.textContent='👑 host'+(ms!=null?' · '+ms+'ms':'');
  }else{
    el.textContent='🌐 '+(ms!=null?ms+'ms':'…');
  }
  el.classList.toggle('slow',ms!=null&&ms>140&&ms<=320);
  el.classList.toggle('bad',ms!=null&&ms>320);
}
function netTick(dt){
  if(!NET.inRoom)return;
  NET.pingTimer-=dt;
  if(NET.pingTimer<=0){
    NET.pingTimer=2;
    if(NET.isHost){
      for(const r of NET.roster)if(r&&r.conn)netSend(r.conn,{t:'ping',at:performance.now()});
    }else if(NET.hostConn){
      netSend(NET.hostConn,{t:'ping',at:performance.now()});
    }
    updatePingPill();
  }
  if(!NET.playing||!G||!G.mp||G.over)return; /* end cinematic is local per client */
  if(NET.isHost){
    NET.snapTimer-=dt;
    if(NET.snapTimer<=0){
      NET.snapTimer=1/12;
      netBroadcast(buildSnapshot());
    }
  }else{
    NET.inputTimer-=dt;
    const beam=(beamHeld||!!keys['j']);
    if(NET.inputTimer<=0||beam!==NET.lastBeamSent){
      NET.inputTimer=1/15;NET.lastBeamSent=beam;
      const inp=readMoveInput();
      netSend(NET.hostConn,{t:'input',vx:Math.round(inp.vx*100)/100,
        vz:Math.round(inp.vz*100)/100,mag:Math.round(inp.mag*100)/100,beam:beam});
    }
  }
}

/* ---------- UI wiring ---------- */
(function(){
  const $id=id=>document.getElementById(id);
  $id('mpHostBtn').onclick=()=>netHostRoom();
  $id('mpJoinShowBtn').onclick=()=>{
    initAudio();SFX.pop();
    $id('mpJoinBox').classList.remove('hidden');
    $id('mpCode').focus();
  };
  $id('mpJoinBtn').onclick=()=>netJoinRoom($id('mpCode').value);
  $id('mpCode').addEventListener('keydown',e=>{
    if(e.key==='Enter')netJoinRoom($id('mpCode').value);
  });
  $id('mpBackBtn').onclick=()=>{initAudio();SFX.pop();showStep(1);};
  $id('mpLeaveBtn').onclick=()=>{
    initAudio();SFX.pop();
    netLeaveRoom(true);
    makeCards();showStep(1);
  };
  $id('mpReadyBtn').onclick=()=>{
    initAudio();SFX.pop();
    NET.ready=!NET.ready;
    if(NET.isHost){
      const me=NET.roster[NET.mySlot];if(me)me.ready=NET.ready;
      broadcastLobby();
    }else{
      netSend(NET.hostConn,{t:'ready',ready:NET.ready});
      renderLobby();
    }
  };
  $id('mpStartBtn').onclick=()=>{initAudio();SFX.pop();netHostStart();};
  const copyText=(txt,okMsg)=>{
    const done=()=>mpStatus(okMsg);
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(txt).then(done,()=>fallbackCopy(txt,done));
    }else fallbackCopy(txt,done);
  };
  const fallbackCopy=(txt,done)=>{
    const ta=document.createElement('textarea');
    ta.value=txt;ta.style.position='fixed';ta.style.opacity='0';
    document.body.appendChild(ta);ta.select();
    try{document.execCommand('copy');done();}
    catch(e){mpStatus('Copy this manually: '+txt);}
    ta.remove();
  };
  $id('mpCopyCodeBtn').onclick=()=>copyText(NET.code,'📋 Room code copied — send it to your friends!');
  /* invite link: ?room=KAIJU-XXXXXX lands on the join screen, code filled in */
  const q=new URLSearchParams(location.search);
  const room=q.get('room');
  if(room){
    selMode='mp';
    NET.pendingInvite=room.toUpperCase();
    setTimeout(()=>{
      if(typeof startupOn!=='undefined'&&startupOn)return; /* tap-to-continue lands here */
      NET.pendingInvite=null;
      makeCards();showStep('mp');netShowMpScreen();
      $id('mpJoinBox').classList.remove('hidden');
      $id('mpCode').value=room.toUpperCase();
      mpStatus('👋 You were invited to room '+room.toUpperCase()+'! Type your name, then tap Join.');
    },60);
  }
})();
