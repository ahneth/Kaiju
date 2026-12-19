KAIJU RAMPAGE 3D v1.6.2 — MULTIPLAYER README
============================================

HOW TO PLAY WITH FRIENDS
------------------------
1. Everyone opens the game (same web address) and picks
   MULTIPLAYER on the mode screen.
2. One player taps "Create Room" and gets a room code
   like KAIJU-AB3XYZ. Send the code to your friends.
   (Tip: a link ending in ?room=KAIJU-AB3XYZ also works —
   it opens the join screen with the code filled in.)
3. Friends tap "Join Room", type the code, and land in
   the lobby. Everyone picks a kaiju and taps Ready.
4. The host picks 1-vs-1 or Battle Royale and the city (New York, Tokyo, Hong Kong,
   Paris, London or San Francisco), then taps
   START BATTLE. Empty slots are filled by CPU
   kaiju. Up to 4 players.

DEPLOYING (PUTTING IT ON YOUR WEB SERVER)
-----------------------------------------
Good news: multiplayer needs NO extra server from you.

1. Upload ALL the files in this zip to your web host,
   flat, in one folder, exactly like previous versions
   (overwrite the old files). Same 29 filenames as the
   previous release — no new files, nothing to delete.
2. The site must be served over HTTPS (GitHub Pages,
   Netlify, Cloudflare Pages etc. all do this for free).
   Browsers only allow WebRTC on secure pages.
3. That's it. Open the page, create a room, share the
   code.

WHY NO SERVER? HOW PEERJS WORKS
-------------------------------
- PeerJS is a small library (peerjs.min.js in this zip)
  that wraps WebRTC, the browser's built-in
  player-to-player connection.
- A "signaling server" only introduces the players:
  the host registers its room code there, guests look
  the code up, and the server swaps connection details.
- By default the game uses the FREE public PeerJS Cloud
  signaling server (0.peerjs.com). No account, no key.
- After the introduction, game data travels DIRECTLY
  between the players' devices. The host's device runs
  the battle (army, buildings, damage, score) and
  streams the results to everyone else.

IF FRIENDS CANNOT CONNECT
-------------------------
Some strict Wi-Fi / mobile networks block direct
player-to-player connections (NAT). Symptoms: "No answer
from room..." or connection failed. Try, in order:
1. Same Wi-Fi for everyone (works almost always).
2. A different network for the player who cannot join
   (e.g. switch from mobile data to Wi-Fi).
3. Add a TURN relay server. TURN relays the game data
   when a direct path is impossible. Free/cheap TURN
   options exist (e.g. Metered, Twilio, or self-host
   coturn). Put the TURN details into NET_CONFIG at the
   top of net.js (iceServers), re-upload net.js.

OPTIONAL: YOUR OWN PEERSERVER
-----------------------------
Only needed if you outgrow the free cloud or want full
control. PeerServer is a tiny Node.js program:
  npm install peer
  npx peerjs --port 9000 --key peerjs --path /peerjs
Then serve it behind HTTPS (a reverse proxy) and point
the game at it by editing NET_CONFIG at the top of
net.js (host/port/path/secure/key), then re-upload
net.js. Everyone in a room must use the same signaling
server. (The server is set in code only, never from the
page URL, so a crafted link cannot redirect players.)

TROUBLESHOOTING
---------------
- "Room not found": host has not created the room yet,
  code typo, or host closed the tab (room dies with it).
- "Version mismatch": someone has an old cached copy.
  Refresh the page; the version on the menu must match.
- Host leaves = room closes for everyone. A guest who
  leaves mid-battle is replaced by a CPU kaiju.
- Laggy? The host's connection matters most — let the
  player with the best Wi-Fi host.
