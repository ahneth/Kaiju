/* Kaiju Rampage 3D v1.4.0 — data.js: kaiju + city map data */
"use strict";
/* ============ DATA ============ */
const KAIJU={
  godzilla:{name:'GODZILLA',emoji:'🦖',desc:'Dark grey with glowing blue back spikes! HUGE atomic breath + a shockwave ROAR. Slow, super tough.',stat:'HP 1300 · BEAM ★★★★★',
    tag:'Slow, super tough — the biggest beam of all!',trait:'🐢 Slow · 🛡️ Super tanky',
    moves:[['👣','STOMP','Big shockwave stomp that crushes buildings and tanks.'],
      ['🔥','ATOMIC BREATH','Tap BEAM for a quick blast. HOLD to charge Lv1→Lv3 — a FULL charge is a huge mega beam, but uses ALL your beam energy!'],
      ['📣','ROAR','Shockwave roar: stuns the army and knocks rival kaiju flying.'],
      ['⭐','TRAIT','Glowing blue back spikes flare up while charging.']],
    color:'#4dd8ff',hp:1300,speed:185,beamDmg:150,beamColor:'#4dd8ff',beamCore:'#e8fbff',beamScale:1.65,stompR:165,stompDmg:90,scale:1.12,
    specialName:'ROAR',specialIcon:'📣',specialCd:6},
  ghidorah:{name:'GHIDORAH',emoji:'🐲',desc:'Three heads, triple lightning! ANTI-GRAV lifts enemies up and smashes them down!',stat:'HP 950 · SPEED ★★★★★',
    tag:'Fastest kaiju, but the most fragile. Three heads!',trait:'💨 Fastest · 💔 Fragile',
    moves:[['👣','STOMP','Quick stomp — small, but he can do it all day.'],
      ['⚡','GRAVITY LIGHTNING','Tap BEAM for triple lightning. HOLD to charge: thicker bolts, more forks, wider chain zap. FULL uses all your energy!'],
      ['🌀','ANTI-GRAV','Lifts tanks, helicopters — even rival kaiju — then SMASHES them down!'],
      ['⭐','TRAIT','All three heads glow while charging.']],
    color:'#ffd23f',hp:950,speed:235,beamDmg:105,beamColor:'#ffe14d',beamCore:'#fffbe0',beamScale:1,stompR:140,stompDmg:70,scale:1.05,
    specialName:'ANTI-GRAV',specialIcon:'🌀',specialCd:7},
  mecha:{name:'MECHA GODZILLA',emoji:'🤖',desc:'All-silver robot! Eye lasers + chest cannon, and auto-aim explosive MISSILES.',stat:'HP 1150 · RANGE ★★★★★',
    tag:'All-silver robot. Balanced speed and armour.',trait:'⚖️ Balanced · 🎯 Long range',
    moves:[['👣','STOMP','Heavy metal stomp with a big dust ring.'],
      ['🔥','SPACE BEAM','Tap BEAM for eye lasers + chest cannon. HOLD to charge — FULL fires twin mega beams with a huge impact, using all your energy!'],
      ['🚀','MISSILES','Auto-aim missile barrage that hunts rivals, army and buildings.'],
      ['⭐','TRAIT','Chest cannon and beacon flare while charging.']],
    color:'#b0bec5',hp:1150,speed:205,beamDmg:125,beamColor:'#cfe8ff',beamCore:'#ffffff',beamScale:1,stompR:150,stompDmg:80,scale:1.08,
    specialName:'MISSILES',specialIcon:'🚀',specialCd:5},
  gamera:{name:'GAMERA',emoji:'🐢',desc:'Friendly turtle with a huge shell! Hold FIREBALL to charge, JET SPIN smashes everything. Shell blocks hits from behind!',stat:'HP 1200 · FIRE ★★★★★',
    tag:'Friendly turtle with a huge shell. Slowest walker!',trait:'🐢 Slowest · 🐚 Tanky shell',
    moves:[['👣','STOMP','Shell-bounce hop, belly-first landing, biggest dust ring.'],
      ['🔥','FIREBALL','Tap for a quick fireball. HOLD to charge a bigger one: more splash, longer burning patch. FULL uses all your energy!'],
      ['🌀','JET SPIN','Tucks into his shell and spins like a flying saucer, smashing everything for ~3s.'],
      ['🐚','SHELL GUARD','Passive: takes 15% less damage from behind. Turn your shell to danger!']],
    color:'#66bb3a',hp:1200,speed:162,beamDmg:120,beamColor:'#ff7043',beamCore:'#ffe082',beamScale:1.15,stompR:182,stompDmg:95,scale:1.1,
    specialName:'JET SPIN',specialIcon:'🌀',specialCd:11}
};
const WORLD={w:2600,h:1750};
const CITIES={
  /* Map layout follows the real city: coastlines, rivers, districts,
     named roads and landmarks sit in their true relative places. */
  nyc:{name:'NEW YORK',emoji:'🗽',desc:'Manhattan, Brooklyn Bridge, Statue of Liberty & Times Square.',stat:'🗽 USA',
    sky:0x87b5e5,fog:0xc7d9ee,sun:0xfff2d8,ground:'#8d99ae',block:'#a9b4c6',road:'#4a4e69',water:'#2e86c9',park:'#57a773',
    palette:['#f4a261','#e9c46a','#a8dadc','#f1fa8c','#ffb4a2','#bdb2ff','#ffc8dd','#90e0a8','#f6bd60','#84a59d'],
    land:[
      [[0,0],[560,0],[520,420],[600,820],[540,1160],[390,1380],[0,1420]],
      [[1250,30],[1430,180],[1390,520],[1320,900],[1220,1240],[1090,1500],[970,1550],[895,1360],[875,950],[915,540],[1030,200]],
      [[1580,0],[2600,0],[2600,1750],[1510,1750],[1430,1460],[1540,1180],[1640,860],[1560,520],[1660,240]],
      [[90,1580],[460,1520],[580,1650],[500,1750],[70,1750]],
      [[700,1520],[800,1500],[850,1580],[790,1660],[690,1640]],
      [[1240,1580],[1380,1560],[1420,1660],[1280,1700]]],
    parks:[
      [[1035,300],[1245,255],[1285,600],[1075,650]],
      [[1760,1240],[2020,1220],[2060,1450],[1800,1480]],
      [[2050,420],[2320,400],[2360,640],[2080,660]],
      [[1750,60],[2050,40],[2080,220],[1780,240]],
      [[120,980],[420,960],[450,1180],[140,1210]]],
    waterLines:[],
    grids:[
      {cx:1140,cy:790,w:640,h:1580,ang:-0.17,sp:86},
      {cx:1900,cy:1280,w:1150,h:920,ang:0.12,sp:96},
      {cx:2080,cy:460,w:1150,h:840,ang:-0.06,sp:100},
      {cx:280,cy:700,w:580,h:1420,ang:0.05,sp:104},
      {cx:320,cy:1650,w:540,h:280,ang:0,sp:96}],
    roads:[
      {pts:[[1250,60],[1140,420],[1070,820],[1010,1180],[980,1500]],w:30,name:'BROADWAY'},
      {pts:[[1320,180],[1240,560],[1180,940],[1100,1320]],w:26,name:'5TH AVE'},
      {pts:[[960,220],[900,620],[890,1020],[930,1400]],w:28},
      {pts:[[1400,240],[1360,620],[1290,980],[1180,1360]],w:28},
      {pts:[[1620,300],[1600,700],[1580,1100],[1520,1480]],w:34,name:'BQE'},
      {pts:[[1680,620],[2050,560],[2450,520]],w:30,name:'QUEENS BLVD'},
      {pts:[[1500,1300],[1900,1320],[2350,1380]],w:30,name:'ATLANTIC AVE'},
      {pts:[[260,0],[300,500],[280,1000],[240,1400]],w:34,name:'NJ TURNPIKE'}],
    rails:[],
    ferryLines:[[[980,1520],[760,1600],[560,1640]]],
    bridges:[
      {a:[560,260],b:[1010,230],towers:true},
      {a:[1220,1240],b:[1550,1180]},
      {a:[1300,1020],b:[1600,960]},
      {a:[1330,760],b:[1620,700]},
      {a:[520,1640],b:[1450,1620],towers:true}],
    zones:[
      {x:1150,y:900,r:340,tall:1},{x:1030,y:1400,r:300,tall:.95},
      {x:1620,y:1280,r:300,tall:.55},{x:470,y:1050,r:260,tall:.6},
      {x:1680,y:700,r:240,tall:.6},{x:1240,y:300,r:220,tall:.45}],
    labels:[
      {t:'🌳 CENTRAL PARK',x:1160,y:450,c:'#1e5631',s:27},
      {t:'MANHATTAN',x:1115,y:720,c:'rgba(255,255,255,.75)',rot:-1.39,s:30},
      {t:'BROOKLYN',x:1980,y:1120,c:'rgba(255,255,255,.65)',s:36},
      {t:'QUEENS',x:2180,y:790,c:'rgba(255,255,255,.65)',s:36},
      {t:'THE BRONX',x:2080,y:300,c:'rgba(255,255,255,.6)',s:32},
      {t:'NEW JERSEY',x:270,y:640,c:'rgba(255,255,255,.6)',rot:-Math.PI/2,s:32},
      {t:'STATEN ISLAND',x:320,y:1650,c:'rgba(255,255,255,.6)',s:24},
      {t:'HUDSON RIVER',x:725,y:820,c:'#eaf6ff',rot:-Math.PI/2,s:32},
      {t:'EAST RIVER',x:1475,y:920,c:'#eaf6ff',rot:-1.25,s:30},
      {t:'UPPER BAY',x:1010,y:1680,c:'#eaf6ff',s:30}],
    landmarks:[
      {type:'liberty',name:'Statue of Liberty',x:765,y:1580},
      {type:'empire',name:'Empire State Building',x:1170,y:950},
      {type:'chrysler',name:'Chrysler Building',x:1265,y:900},
      {type:'wtc',name:'One World Trade Center',x:1010,y:1410},
      {type:'bridge',name:'Brooklyn Bridge',x:1345,y:1310},
      {type:'times',name:'Times Square',x:1065,y:875}],
    spawn:{x:1020,y:1080}},
  tokyo:{name:'TOKYO',emoji:'🗼',desc:'Skytree, Tokyo Tower, Shibuya Crossing & Mt. Fuji view.',stat:'🗼 JAPAN',
    sky:0x9db8ec,fog:0xf3d9dc,sun:0xffe9d2,ground:'#9aa5b1',block:'#bcc4cf',road:'#46465e',water:'#3a9ad9',park:'#6fbf73',
    palette:['#ffd6a5','#fdffb6','#caffbf','#9bf6ff','#a0c4ff','#ffc6ff','#ffadad','#bdb2ff','#f6bd60','#f7aef8'],
    land:[
      [[0,0],[2600,0],[2600,980],[2380,1240],[2240,1520],[1960,1600],[1720,1460],[1400,1540],[1080,1460],[760,1540],[420,1460],[0,1560]],
      [[1320,1580],[1560,1560],[1600,1680],[1360,1700]]],
    parks:[
      [[1120,340],[1340,320],[1360,540],[1140,560]],
      [[980,760],[1240,740],[1260,980],[1000,1000]],
      [[420,900],[700,880],[720,1120],[440,1140]],
      [[560,620],[820,600],[840,800],[580,820]],
      [[120,620],[380,600],[400,800],[140,820]]],
    waterLines:[
      {pts:[[1560,0],[1500,360],[1540,720],[1460,1080],[1500,1480]],w:86},
      {pts:[[1960,0],[1900,420],[1980,820],[1920,1220],[2000,1560]],w:130},
      {pts:[[0,1180],[360,1280],[700,1420],[900,1520]],w:80},
      {pts:[[2320,0],[2280,500],[2360,980]],w:90}],
    grids:[
      {cx:1050,cy:820,w:1750,h:1450,ang:0.08,sp:94},
      {cx:2080,cy:700,w:1050,h:1450,ang:-0.05,sp:100},
      {cx:350,cy:700,w:720,h:1450,ang:0.15,sp:104}],
    roads:[
      {pts:[[1120,520],[1240,820],[1180,1180],[1120,1460]],w:30,name:'CHUO-DORI'},
      {pts:[[620,300],[580,700],[620,1220]],w:30,name:'MEIJI-DORI'},
      {pts:[[300,1480],[800,1500],[1300,1520],[1900,1500],[2350,1300]],w:32,name:'BAYSHORE ROUTE'},
      {pts:[[420,420],[1050,300],[1700,420],[1850,1000],[1500,1450]],w:30},
      {pts:[[1500,760],[1900,760],[2350,820]],w:28}],
    rails:[
      {pts:[[1050,390],[1330,470],[1480,720],[1420,1020],[1180,1240],[820,1260],[560,1080],[500,760],[640,480]],color:'#43a047',loop:true},
      {pts:[[0,760],[500,760],[1050,820],[1500,760]],color:'#fb8c00'}],
    ferryLines:[[[1450,1630],[1100,1680],[760,1660]]],
    bridges:[
      {a:[1180,1470],b:[1450,1620],towers:true},
      {a:[1440,340],b:[1600,320]},
      {a:[1450,820],b:[1580,800]},
      {a:[1880,900],b:[2040,880]}],
    zones:[
      {x:620,y:700,r:300,tall:1},{x:760,y:380,r:260,tall:.8},
      {x:1280,y:880,r:300,tall:.95},{x:620,y:1220,r:260,tall:.8},
      {x:1450,y:350,r:220,tall:.5},{x:1460,y:1630,r:180,tall:.5},
      {x:260,y:1400,r:260,tall:.6}],
    labels:[
      {t:'SHINJUKU',x:620,y:545,c:'rgba(255,255,255,.7)',s:30},
      {t:'SHIBUYA',x:620,y:1345,c:'rgba(255,255,255,.7)',s:30},
      {t:'GINZA',x:1355,y:1000,c:'rgba(255,255,255,.7)',s:28},
      {t:'ASAKUSA',x:1380,y:215,c:'rgba(255,255,255,.7)',s:28},
      {t:'IKEBUKURO',x:760,y:295,c:'rgba(255,255,255,.65)',s:27},
      {t:'🌸 UENO PARK',x:1240,y:440,c:'#1e5631',s:25},
      {t:'IMPERIAL PALACE',x:1120,y:715,c:'#1e5631',s:24},
      {t:'SUMIDA RIVER',x:1515,y:920,c:'#eaf6ff',rot:-Math.PI/2,s:27},
      {t:'ARAKAWA RIVER',x:1945,y:700,c:'#eaf6ff',rot:-Math.PI/2,s:27},
      {t:'TOKYO BAY',x:950,y:1670,c:'#eaf6ff',s:34},
      {t:'← MT. FUJI',x:300,y:815,c:'rgba(255,255,255,.75)',s:27}],
    landmarks:[
      {type:'tower',name:'Tokyo Tower',x:980,y:1180},
      {type:'skytree',name:'Tokyo Skytree',x:1720,y:300},
      {type:'torii',name:'Senso-ji Torii',x:1455,y:300},
      {type:'fuji',name:'Mt. Fuji View',x:300,y:980},
      {type:'shibuya',name:'Shibuya Crossing',x:620,y:1220},
      {type:'castle',name:'Imperial Palace',x:1120,y:870}],
    spawn:{x:1050,y:1080}},
  hk:{name:'HONG KONG',emoji:'🌃',desc:'Victoria Harbour, IFC & ICC towers, Star Ferry & The Peak.',stat:'🌃 HONG KONG',
    sky:0x7fa8dd,fog:0xf2cfc0,sun:0xffe3c2,ground:'#8fa3b8',block:'#b2c2d4',road:'#3d405b',water:'#1f7a8c',park:'#4caf7d',
    palette:['#f9c74f','#f9844a','#90be6d','#43aa8b','#577590','#f3722c','#f8961e','#bdb2ff','#ffc8dd','#a8dadc'],
    land:[
      [[0,0],[2600,0],[2600,520],[2280,620],[1920,540],[1580,640],[1360,580],[1300,760],[1090,790],[1010,620],[760,680],[460,590],[170,670],[0,590]],
      [[680,1100],[950,1020],[1350,1060],[1800,1000],[2250,1080],[2450,1240],[2280,1420],[1850,1520],[1350,1580],[900,1520],[700,1400],[600,1240]],
      [[0,980],[300,920],[500,1020],[540,1300],[380,1560],[0,1600]],
      [[420,760],[620,730],[660,850],[460,890]]],
    parks:[
      [[1020,520],[1220,500],[1240,640],[1040,660]],
      [[1580,1060],[1820,1040],[1840,1200],[1600,1220]],
      [[650,1240],[1150,1200],[1500,1320],[1400,1540],[900,1520],[680,1400]],
      [[1500,80],[1950,60],[2000,300],[1550,320]],
      [[60,1050],[420,1000],[480,1300],[300,1520],[40,1480]]],
    waterLines:[],
    grids:[
      {cx:1300,cy:330,w:2450,h:640,ang:0.03,sp:92},
      {cx:1550,cy:1280,w:1950,h:580,ang:-0.04,sp:88},
      {cx:260,cy:1260,w:560,h:680,ang:0.1,sp:100}],
    roads:[
      {pts:[[1180,120],[1170,420],[1180,760]],w:32,name:'NATHAN RD'},
      {pts:[[980,700],[1180,760],[1400,640]],w:28},
      {pts:[[700,1120],[1050,1060],[1500,1080],[2000,1060],[2380,1180]],w:30,name:'CONNAUGHT RD'},
      {pts:[[1050,1180],[1450,1160],[1850,1180]],w:28,name:'HENNESSY RD'},
      {pts:[[1050,1180],[900,1280],[760,1400]],w:24,name:'PEAK RD'},
      {pts:[[300,300],[900,260],[1600,300],[2300,380]],w:30}] ,
    rails:[
      {pts:[[1180,300],[1180,760],[1150,1050],[1250,1250]],color:'#e53935'},
      {pts:[[500,500],[1050,1080],[1700,1120]],color:'#1e88e5'}],
    ferryLines:[[[1180,790],[1170,900],[1140,1030]]],
    bridges:[
      {a:[480,1000],b:[600,830],towers:true},
      {a:[600,760],b:[760,660]}],
    zones:[
      {x:1120,y:1120,r:320,tall:1},{x:1180,y:640,r:280,tall:.9},
      {x:1700,y:1120,r:260,tall:.8},{x:1180,y:380,r:260,tall:.75},
      {x:2050,y:520,r:240,tall:.6},{x:1650,y:220,r:240,tall:.5},
      {x:620,y:520,r:220,tall:.55}],
    labels:[
      {t:'KOWLOON',x:880,y:360,c:'rgba(255,255,255,.65)',s:34},
      {t:'NEW TERRITORIES',x:1950,y:230,c:'rgba(255,255,255,.6)',s:30},
      {t:'VICTORIA HARBOUR',x:1620,y:855,c:'#eaf6ff',s:34},
      {t:'HONG KONG ISLAND',x:1620,y:1380,c:'rgba(255,255,255,.65)',s:32},
      {t:'LANTAU ISLAND',x:255,y:1115,c:'rgba(255,255,255,.65)',s:24},
      {t:'⛰️ THE PEAK',x:760,y:1510,c:'#eaffea',s:25},
      {t:'TSIM SHA TSUI',x:1180,y:835,c:'#eaf6ff',s:23},
      {t:'CENTRAL',x:1120,y:985,c:'#eaf6ff',s:24},
      {t:'CAUSEWAY BAY',x:1700,y:975,c:'#eaf6ff',s:23},
      {t:'MONG KOK',x:1180,y:295,c:'rgba(255,255,255,.65)',s:24}],
    landmarks:[
      {type:'ifc',name:'IFC Tower',x:1050,y:1120},
      {type:'boc',name:'Bank of China Tower',x:1300,y:1150},
      {type:'icc',name:'ICC Tower',x:920,y:605},
      {type:'peak',name:'The Peak',x:760,y:1400},
      {type:'ferry',name:'Star Ferry Pier',x:1180,y:880},
      {type:'buddha',name:'Big Buddha',x:260,y:1280}],
    spawn:{x:1350,y:500}}
};
const MODES={
  city:{name:'CITY DESTRUCTION',emoji:'🏙️',desc:'Smash 80% of the city to win! Army and air-force waves keep coming to stop you — stomp, blast and roar them away.',stat:'🏙️ SOLO SMASH · 80% TO WIN'},
  vs:{name:'1-vs-1',emoji:'⚔️',desc:'You vs a CPU kaiju, starting at opposite corners. The army attacks you both. Destroy ⭐ landmarks for relics that heal and boost you. KO your rival to win!',stat:'⚔️ KO TO WIN · RELICS + POWER-UPS'},
  royale:{name:'BATTLE ROYALE',emoji:'👑',desc:'All 4 kaiju in one city, one in each corner! 3 minutes on the clock — smash, grab relics and hurt rivals. Highest score wins, watch the live pie chart!',stat:'👑 4 KAIJU · ⏱ 3:00 · TOP SCORE WINS'},
  mp:{name:'MULTIPLAYER',emoji:'🌐',desc:'Battle your friends online! One player creates a room and gets a code — friends join with the code, pick a kaiju, and fight in the same city. Up to 4 players, CPU fills empty slots.',stat:'🌐 2-4 PLAYERS ONLINE · ROOM CODE'}
};
/* Battle-mode corner spawns per city: [player NW, CPU SE (diagonally
   opposite), then NE and SW CPUs so Battle Royale puts one kaiju in
   each of the four corners]. Targets sit in each map's
   corner districts on land; cornerSpawn() nudges to the nearest valid
   spot (on land, clear of buildings/landmarks) at game start. */
const BATTLE_SPAWNS={
  nyc:[{x:300,y:300},{x:2280,y:1420},{x:2300,y:320},{x:300,y:1330}],
  tokyo:[{x:320,y:320},{x:2150,y:1360},{x:2220,y:320},{x:320,y:1360}],
  hk:[{x:320,y:320},{x:2150,y:1160},{x:2300,y:320},{x:300,y:1320}]
};
const RELICS={
  heal:{name:'HEAL',icon:'💚',color:'#69f0ae'},
  atk:{name:'ATK UP',icon:'⚔️',color:'#ff5252'},
  spd:{name:'SPEED UP',icon:'💨',color:'#40c4ff'},
  def:{name:'DEF UP',icon:'🛡️',color:'#b388ff'}
};
let selKaiju='godzilla',selCity='nyc',selMode='city';
let G=null;

function inRect(x,y,r,pad){pad=pad||0;return x>r.x-pad&&x<r.x+r.w+pad&&y>r.y-pad&&y<r.y+r.h+pad;}
function pointInPoly(x,y,poly){
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const xi=poly[i][0],yi=poly[i][1],xj=poly[j][0],yj=poly[j][1];
    if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))inside=!inside;
  }
  return inside;
}
function inLand(city,x,y){return city.land.some(poly=>pointInPoly(x,y,poly));}
function distSeg(px,py,ax,ay,bx,by){
  const dx=bx-ax,dy=by-ay,L2=dx*dx+dy*dy||1;
  const t=clamp(((px-ax)*dx+(py-ay)*dy)/L2,0,1);
  return Math.hypot(px-(ax+dx*t),py-(ay+dy*t));
}
function distLine(x,y,pts){
  let d=1e9;
  for(let i=0;i<pts.length-1;i++)d=Math.min(d,distSeg(x,y,pts[i][0],pts[i][1],pts[i+1][0],pts[i+1][1]));
  return d;
}
/* true when a building/tree should NOT sit here: water, park, river or main road */
function blockedSpot(city,x,y,pad){
  pad=pad||0;
  if(!inLand(city,x,y))return true;
  if(pad>0&&(!inLand(city,x-34,y)||!inLand(city,x+34,y)||!inLand(city,x,y-34)||!inLand(city,x,y+34)))return true;
  for(const poly of city.parks)if(pointInPoly(x,y,poly))return true;
  for(const r of city.waterLines)if(distLine(x,y,r.pts)<r.w/2+16+pad*.4)return true;
  for(const r of city.roads)if(distLine(x,y,r.pts)<r.w/2+22+pad*.35)return true;
  return false;
}
function buildWorldData(cityKey){
  const city=CITIES[cityKey],buildings=[];
  for(let gx=165;gx<WORLD.w-80;gx+=128){
    for(let gy=140;gy<WORLD.h-80;gy+=128){
      if(srand()<.05)continue;
      const n=srand()<.4?2:1;
      for(let i=0;i<n;i++){
        const x=gx+(n===2?(i?40:-40):rnd(-18,18)),y=gy+(n===2?rnd(-32,32):rnd(-18,18));
        if(blockedSpot(city,x,y,18))continue;
        if(city.landmarks.some(lm=>dist2(x,y,lm.x,lm.y)<140*140))continue;
        if(dist2(x,y,city.spawn.x,city.spawn.y)<115*115)continue;
        /* skyline clusters where the real downtowns are */
        let zf=0;
        for(const z of city.zones){
          const d=Math.hypot(x-z.x,y-z.y);
          if(d<z.r)zf=Math.max(zf,z.tall*(1-d/z.r));
        }
        const hgt=Math.min(265,rnd(56,112)+zf*rnd(75,155));
        const hp=Math.round(hgt*1.15);
        buildings.push({x,y,w:rnd(64,92),d:rnd(52,72),h:hgt,hp,maxhp:hp,
          color:city.palette[irnd(0,city.palette.length-1)],type:'block',
          seed:srand()*100,alive:true,fire:0,tilt:0,crushCd:0,deadT:0,shakeT:0,burnT:0});
      }
    }
  }
  const LM_COLOR={liberty:'#7fc8a9',empire:'#d7ccc8',chrysler:'#b0bec5',wtc:'#7fb6e8',bridge:'#90a4ae',
    times:'#ff4081',tower:'#e53935',skytree:'#b0bec5',torii:'#d84315',fuji:'#8fa3d9',shibuya:'#ff5252',
    castle:'#eceff1',ifc:'#b0bec5',boc:'#eceff1',icc:'#7fb6e8',peak:'#4e9a6b',ferry:'#2e7d32',buddha:'#93a892'};
  for(const lm of city.landmarks){
    const isNature=(lm.type==='fuji'||lm.type==='peak'||lm.type==='buddha'||lm.type==='torii'||lm.type==='bridge'||lm.type==='ferry');
    buildings.push({x:lm.x,y:lm.y,w:112,d:86,h:lm.type==='skytree'||lm.type==='wtc'||lm.type==='icc'?275:215,
      hp:isNature?420:620,maxhp:isNature?420:620,baseMaxhp:isNature?420:620,color:LM_COLOR[lm.type]||'#f1fa8c',type:lm.type,name:lm.name,
      seed:srand()*100,alive:true,fire:0,tilt:0,crushCd:0,landmark:true,deadT:0,shakeT:0,burnT:0});
  }
  const trees=[];
  for(const poly of city.parks){
    const xs=poly.map(q=>q[0]),ys=poly.map(q=>q[1]);
    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    let placed=0;
    for(let i=0;i<220&&placed<46;i++){
      const x=rnd(x0+18,x1-18),y=rnd(y0+18,y1-18);
      if(!pointInPoly(x,y,poly))continue;
      if(city.landmarks.some(lm=>dist2(x,y,lm.x,lm.y)<125*125))continue;
      trees.push({x,y,s:rnd(.85,1.45),pink:cityKey==='tokyo'&&srand()<.6});placed++;
    }
  }
  for(let i=0;i<420&&trees.length<280;i++){
    const x=rnd(90,WORLD.w-90),y=rnd(80,WORLD.h-80);
    if(blockedSpot(city,x,y,-14))continue;
    if(city.landmarks.some(lm=>dist2(x,y,lm.x,lm.y)<125*125))continue;
    trees.push({x,y,s:rnd(.7,1.15),pink:cityKey==='tokyo'&&srand()<.3});
  }
  return{buildings,trees};
}
