Elements of the Forgotten VR (web game) - v6, 12/16/26 (v1 12/11/26, v2-v5 12/12/26)
Game idea and design by Greyson.

Files: index.html (start screen), js/game.js (the whole game), vendor/ (three.js 0.187, PeerJS), manifest + icons (for the Meta store later).
Runs in the Meta Quest browser (Enter VR) or any computer browser (Play on screen). Needs an https web address.
Multiplayer and voice use the free PeerJS server (0.peerjs.com). Voice only in friends rooms.
Tuning numbers are at the top of js/game.js (TUNE). Bundle prices are in BUNDLES. Greyson's code is never stored here, only a public key that checks it.
To test multiplayer on one computer with a local server, add ?peerhost=127.0.0.1&peerport=9000 to the address.

v2 (12/12/26): the 6 Meshy 3D bosses from the Roblox game (models/), each on its own island: Inferno Golem (Fire),
Tide Warden (Water), Stone Colossus (Earth), Storm King (Storm), Void Wraith (new Void Isle), and the Forgotten Titan
raid at the new Titan Arena (first raid 4 min after the host starts, then every 10 min, stays 5 min).
Bosses walk with footstep dust and controller buzz, breathe and sway, rage at half health (faster, glowing, roar),
use their big move (Meteor Rain, Tsunami - find the gap, Rock Spikes, Thunderstorm, Void Pull), never heal,
dissolve into embers when beaten (everyone who hit it gets the coins), and rise back in a light beam 45 s later.
Boss music (made in code, Music on/off on the wrist), damage numbers, big banners. Admin > Spawn Boss picks any boss or starts a raid.
Boss settings are in BOSSES and RAID near the top of the boss section in js/game.js.

v3 (12/12/26 night): Greyson's Roblox updates brought into VR.
All 17 Roblox cores (Titan Core + 7 fusion cores added), each with its own 3 powers from Roblox (51 powers),
its own Titan form name and passive (heal, burn, armor, shock, ghost, speed...) and its own creature (with a roar).
Punch right = power 1 (a quick core shot fires while it recharges), punch left = power 2, push = power 3.
Fusion Altar at the Shrine (touch it, or Cores > Fusion): two cores you own + 75 coins.
Wrist menu: Book (3 daily quests, 11 badges, daily chest with a 7-day streak), Travel (every island, the arena, or a friend),
Settings (hand powers, arm run, mic, music). World events: Double Coins, Coin Rain, Meteor Storm, Night of Power
(first about 5 min in, then every 8 min; admin can start one). Pets follow everyone. Greyson (admin) gets the crown,
golden wings, rainbow trail and THE BOSS title, core orbs circling him, and a grand entrance. +5 coins a minute for playing.
Core list and powers: CORES and POWERS in js/game.js.

v4 (12/12/26 night): Greyson's handwritten notes + a realism pass.
Arm-running never fires powers now (both arms swinging opposite ways = running), and it's a lot faster (2.4x walk, 3.4x for Greyson).
Every creature form has its own 3 abilities (Dragon Breath, Shark Bite, Golem Smash, Web Net, Pounce, Feather Storm, Trample...).
5 new cores: Nature, Ice, Shadow, Light, Rhythm (22 cores total). 3 new bundles: Elements, Night, Titan (7 bundles).
New monsters on each island: Magma Imps (throw fireballs), Reef Crabs, Rock Brutes, Storm Hawks (dive), Void Shades (teleport).
Trading Table with a sign at the Shrine: walk up to it to trade cores with a friend.
Realism: real sky with sun, drifting clouds and stars at night; ocean with rolling waves, sun glint, sky reflection and foam;
rugged layered cliffs; patchy ground; 2,700 clumps of grass swaying in the wind; layered pines and leafy trees;
clouds drifting below the islands; a waterfall off Water Island and a lava fall off Fire Island; bird flocks by day;
pollen by day and fireflies at night; film-style lighting; nature sounds (wind, waves, birds, crickets; on/off in Settings).

v5 (12/12/26, late): real arms, realistic monsters, everyone jumps.
Arms: your arms now have shoulders and elbows that bend naturally to reach your hands, and gloved hands with fingers
that curl when you squeeze the grip or pull the trigger. Friends now see a whole body: head, chest, arms that bend at
the elbow to reach their real hands (pointing and curling like theirs), and legs that walk, crouch and tuck up when they
jump. Their movement is smoothed and predicted between network updates, so it flows instead of stepping.
Monsters rebuilt like the bosses: real bodies on joints (legs, arms, claws, wings, tails), breathing, heads that turn to
watch you, footstep dust, a flinch when hit, rage at half health (red glow, roar, faster), Brute ground-pounds, Crab claw
snaps (and they scuttle sideways), Hawk wing flaps that ripple and fold into a dive, Shade floating robes and claws.
Beaten monsters burn away into embers and rise back out of the ground in a light beam.
Jumping: every monster leaps at you (it crouches and the landing spot glows first, so you can dodge); bosses crouch
and leap across their island and slam down where you were. You can jump too: click either thumbstick, or hop for real
with the headset on (Settings > Hop to jump), or Space on a computer.
Fix: friends now see boss rock throws, Imp fireballs and meteor showers (they were only showing for the host).
Tuning: TUNE.jumpSpeed and TUNE.hopSpeed at the top of js/game.js; monster jumps in MOBS (jump: min, max, h, dur, every, r, dmg).

v6 (12/16/26): Greyson is the only boss, cores come only in bundles, items, cosmetics, and the Rift Realm (PvP).
Boss: new code (the old one stopped working). It makes a secret key on his device, and every other player's game checks a
signature from that key, so nobody else can get the crown, the Admin Core or the boss tools. He owns every core and bundle.
"Lock it" on the start screen lets someone else on the same headset play their own separate game.
Bundles: the only way to get cores, and they hold only cores (no bonus coins; prices came down by the same amount).
10 bundles: the 7 from before plus Fire Fusion, Sky Fusion and Dark Fusion. New players start with no core and exactly
enough coins for the Starter Bundle. Old saves: every core you had became its whole bundle. Core rolling and fusing are gone:
the Core Altar is now the Item Altar, the Fusion Altar is now the Core Bundles stand. Trading swaps whole bundles or cosmetics.
Items (8): potion, shield, speed boots, spring boots, bomb, freeze orb, power crystal, phoenix feather. Wrist > Items, or the
belt item: right hand at your hip + squeeze the grip (VR), Q (computer).
Cosmetics (28): hats, face, back, suits, trails. Everyone sees them. Wardrobe at the Shrine shows you your look.
3 Rift pieces are earned by knocking out 5, 15 and 30 real players.
Rift Realm: purple portal at the Shrine. First to 5 knockouts wins. Powers do half damage to players, one hit takes 40 at most.
Item pads, jump pads to 4 islets, pillars and crystals block shots. Alone? Two practice rivals show up.
Admin > Fair Fights (on): Greyson's unlimited, god and speed rest inside the Rift. Settings: PVP, ITEMS, COSMETICS, BUNDLES.
