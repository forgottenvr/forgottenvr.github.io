Elements of the Forgotten VR (web game) - v2, 12/12/26 (v1 was 12/11/26)
Game idea and design by Greyson.

Files: index.html (start screen), js/game.js (the whole game), vendor/ (three.js 0.187, PeerJS), manifest + icons (for the Meta store later).
Runs in the Meta Quest browser (Enter VR) or any computer browser (Play on screen). Needs an https web address.
Multiplayer and voice use the free PeerJS server (0.peerjs.com). Voice only in friends rooms.
Tuning numbers are at the top of js/game.js (TUNE). Bundle prices are in BUNDLES. Admin code is stored only as a hash.
To test multiplayer on one computer with a local server, add ?peerhost=127.0.0.1&peerport=9000 to the address.

v2 (12/12/26): the 6 Meshy 3D bosses from the Roblox game (models/), each on its own island: Inferno Golem (Fire),
Tide Warden (Water), Stone Colossus (Earth), Storm King (Storm), Void Wraith (new Void Isle), and the Forgotten Titan
raid at the new Titan Arena (first raid 4 min after the host starts, then every 10 min, stays 5 min).
Bosses walk with footstep dust and controller buzz, breathe and sway, rage at half health (faster, glowing, roar),
use their big move (Meteor Rain, Tsunami - find the gap, Rock Spikes, Thunderstorm, Void Pull), never heal,
dissolve into embers when beaten (everyone who hit it gets the coins), and rise back in a light beam 45 s later.
Boss music (made in code, Music on/off on the wrist), damage numbers, big banners. Admin > Spawn Boss picks any boss or starts a raid.
Boss settings are in BOSSES and RAID near the top of the boss section in js/game.js.
