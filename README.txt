Elements of the Forgotten VR (web game) - v1, 12/11/26
Game idea and design by Greyson.

Files: index.html (start screen), js/game.js (the whole game), vendor/ (three.js 0.187, PeerJS), manifest + icons (for the Meta store later).
Runs in the Meta Quest browser (Enter VR) or any computer browser (Play on screen). Needs an https web address.
Multiplayer and voice use the free PeerJS server (0.peerjs.com). Voice only in friends rooms.
Tuning numbers are at the top of js/game.js (TUNE). Bundle prices are in BUNDLES. Admin code is stored only as a hash.
To test multiplayer on one computer with a local server, add ?peerhost=127.0.0.1&peerport=9000 to the address.
