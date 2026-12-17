// every number and table you may want to tune

export const AUTO_ATTACK = true;        // false = click an operator to attack
export const NORMAL_SPEED = 10;         // SPD 10 plays attacks at normal speed, SPD 20 twice as fast
export const REATTACK_TIME = 3;         // seconds between two attacks at normal speed
export const WEAK_BONUS = 1.25;         // weakened enemies take 25% more damage
export const CRIT_PER_SPD = 2;          // each SPD gives 2% chance of a critical hit
export const CRIT_DAMAGE = 1.5;         // a critical hit does 150% damage...
export const CRIT_PER_ATK = .01;        // ...plus 1% for each ATK
export const LINGER_TIME = 1;           // seconds the lost HP stays red in the big bar

export const BLOCK_PER_DEF = 2;         // each DEF blocks 2% of the damage an operator takes...
export const MAX_BLOCK = 75;            // ...but never more than 75%
export const HEAL_POWER = 1.5;          // Minami's green bolt heals 150% of his ATK

// melee = runs up to an operator to attack, then runs back. hits = blows per attack, wait = seconds of rest
// grunt: slash   hound: two quick bites   reaper: slash that gives it the HP it took
// brute: cracks the floor   drone: laser   hexer: curses the whole squad   mender: heals the others
export const ENEMY_INFO = {
	grunt: {hp:200, atk:11, wait:3,   melee:true, hits:1},
	hound: {hp:110, atk:5,  wait:2.2, melee:true, hits:2},
	reaper:{hp:260, atk:17, wait:3.8, melee:true, hits:1},
	brute: {hp:360, atk:19, wait:4.5},
	drone: {hp:160, atk:8,  wait:2.4},
	hexer: {hp:170, atk:6,  wait:4.5},
	mender:{hp:180, atk:6,  wait:4, heal:30}
};
export const ENEMIES = ["grunt", "hound", "reaper", "brute", "drone", "hexer", "mender"];

// the enemies of each depth (up to 3). Deeper than this list: three random ones
export const DEPTHS = [
	["grunt", "drone"],
	["hound", "drone", "hound"],
	["grunt", "brute", "drone"],
	["reaper", "hound", "hexer"],
	["brute", "mender", "grunt"],
	["hound", "hexer", "hound"],
	["reaper", "grunt", "drone"],
	["brute", "hexer", "grunt"],
	["reaper", "mender", "hound"],
	["brute", "reaper", "mender"]
];
export const HP_GROWTH = .08;           // enemies get 8% more HP...
export const ATK_GROWTH = .05;          // ...and 5% more ATK with every depth
export const REST_HEAL = .4;            // the squad gets 40% of their HP back after each depth
export const CHECKPOINT_EVERY = 5;      // depths between two visits to the squad screen
export const BEACH_DEPTH = 11;    // from this depth on: the beach and the second battle theme

// real height of each operator in cm (Lorelei is the short one)
export const HEIGHTS = {
	rubina:178,
	lorelei:150,
	mitsuzane:180,
	sunday:183,
	minami:172,
	orobas:176
};

// where the eyes sit in each sheet's cell, from the top (0) to the bottom (1)
// sizing from eyes-to-feet ignores umbrellas, halos, hats and horns, so Rubina's umbrella doesn't make her shrink
export const EYES = {
	rubina:.39,
	lorelei:.37,
	mitsuzane:.32,
	sunday:.43,
	minami:.33,
	orobas:.34
};

// on-screen distance from eyes to feet for a 178cm operator, in pixels (raise to make everyone bigger)
export const EYE_TO_FEET = 120;

// entrance poses: one forward-leaning drawing that slides in, then swaps to the idle sheet
// eye   = eye line from the top (0) to the bottom (1) of the pose
// feetX = where the body would touch the floor, across the image (0 left, 1 right)
// size  = extra scale for poses that aren't upright (a leaping, diagonal pose needs shrinking to keep the head the same size)
// float = glides in hovering, bobbing gently, then touches down (instead of dashing with little hops)
// operators without an entry here just appear in place
export const ENTRY = {
	rubina:{eye:.33, feetX:.485},
	sunday:{eye:.45, feetX:.62, size:.78},
	mitsuzane:{eye:.34, feetX:.55, size:.78},
	lorelei:{eye:.38, feetX:.55, size:.95},
	minami:{eye:.41, feetX:.58, size:.7},
	orobas:{eye:.425, feetX:.57, size:.88}
};

// hurt poses: hurt/NAME.png, one still drawing shown for a moment after a hit (same meaning as ENTRY)
export const HURT = {
	rubina:{eye:.375, feetX:.6},
	lorelei:{eye:.33, feetX:.53},
	mitsuzane:{eye:.33, feetX:.57, size:.92},
	sunday:{eye:.38, feetX:.55},
	minami:{eye:.335, feetX:.6, size:.92},
	orobas:{eye:.355, feetX:.5, size:.92}
};

// attack sheets: sheets/NAME_attack.png, played once per attack
// damage = how strong each hit is: 1 = the operator's ATK, 1.8 = 180% of it
//          (Rubina: whack, stab. Lorelei: small blast, big blast. Orobas: every enemy)
// grid   = poses per row and per column of the sheet
// eye    = same meaning as EYES (keeps the attack the same size as the idle)
// frames = play order (frame 8 is skipped: it repeats the stab-ready pose; impacts are held)
// hits   = frames where a blow lands: the enemy reacts then
// lunge  = frame where the body pushes forward (the stab), in pixels
// reach  = how far left of the enemy she stops, so the parasol tip lands on it
// fx     = effects: swing = frame where the purple crescent starts (its head lands on the first hit),
//          stab = frame of the pink streak, swirling slashes and orange ring
// sfx    = one sound per hit (same order as hits): assets/audio/attacks/NAME/SOUND.mp3
// castFrame = for operators who attack from where they stand: the frame where the spell (or bolt, or arrow) is released
// drawFrame = the frame where the bow is fully drawn: the arrow of light appears then
// blastFrames = frames where a hand is stretched out: one small blast each time one of them comes up
// chargeFrame = the frame where the big blast starts to grow
// commandFrame = the frame where the open hand calls the roots up (castFrame is when the staff hits the floor)
export const ATTACKS = {
	rubina:{damage:[.7, 1.3], eye:.39, grid:4, time:1.4, frames:[0,1,2,3,3,4,5,5,5,6,7,9,10,10,10,11,12,13,14,15], hits:[5, 10], lunge:{frame:10, x:14}, reach:85, fx:{swing:4, stab:10}, sfx:["whack", "whack"]},
	sunday:{damage:[1.8], eye:.4, grid:3, time:1.5, frames:[0,1,2,3,3,3,4,5,5,5,5,6,6,7,8], castFrame:5},
	minami:{damage:[1.4], eye:.314, grid:3, time:1.7, frames:[0,1,1,2,2,3,3,4,4,5,5,5,6,6,6,7,8], castFrame:6},
	mitsuzane:{damage:[1.8], eye:.3, grid:3, time:1.8, frames:[0,1,1,2,2,3,4,5,5,5,5,5,5,6,6,6,7,8], drawFrame:5, castFrame:6},
	lorelei:{damage:[.25, 1], eye:.37, grid:3, time:2.1, frames:[0,1,2,3,3,4,5,5,4,3,3,4,5,5,4,3,3,4,5,5,4,6,6,6,6,6,6,7,7,7,7,7,7,8,8], blastFrames:[3, 5], chargeFrame:6, castFrame:7},
	orobas:{damage:[.8], eye:.36, grid:3, time:2.1, frames:[0,1,2,2,3,3,3,3,4,5,5,5,5,6,6,6,6,6,6,7,8], castFrame:5, commandFrame:6}
};

// moving to an enemy and back reuses the still entrance pose (ENTRY) with the same little hops;
// operators without an entrance pose glide in their attack's first frame instead
export const DASH_SPEED = 900;   // pixels per second across the floor

// attack sound file, preloaded from assets/audio/attacks/ (its own asset group, see startStage)
export const sfxFile = (id, name) => id + "/" + name + ".mp3";

export const BATTLE_TIME = 60;          // seconds for each depth

// idle sheets: 4 x 4, 16 frames each, cells equal and aligned (feet 8px above the cell bottom)
// time 1.3 = 16 frames in 1.3s = about 12 fps
// rewind = play 1 -> 16 -> 1, for sheets whose last frame doesn't flow back into the first
// frames = a custom play order: frames before a big jump are held longer, so the motion runs at an even speed
//          (frame numbers start at 0; it already plays forward and back, so no rewind)
export const SHEETS = {
	rubina:    {cols:4, rows:4, time:1.3, rewind:true},
	lorelei:   {cols:4, rows:4, time:1.3, rewind:true},
	mitsuzane: {cols:4, rows:4, time:3.6, frames:[0,0,0,1,1,1,2,2,2,3,3,4,4,5,5,5,6,6,7,7,8,8,9,10,11,11,12,13,14,15,14,13,12,11,11,10,9,8,8,7,7,6,6,5,5,5,4,4,3,3,2,2,2,1,1,1,0,0]},
	sunday:    {cols:4, rows:4, time:1.3, rewind:true},
	minami:    {cols:4, rows:4, time:1.9, frames:[0,0,0,1,1,1,2,2,3,3,3,4,4,4,5,5,6,6,7,7,8,9,10,11,11,12,13,14,15,15]},
	orobas:    {cols:4, rows:4, time:1.3, rewind:true}
};
