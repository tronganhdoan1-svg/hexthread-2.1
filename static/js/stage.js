// =========================================================
// HEXTHREAD - THE ATELIER (2.5D battle stage, ZIM)
// startStage(squad, onReady) builds the stage inside <div id="battle">
// squad   = array of operator ids, e.g. ["rubina", "sunday"]
// onReady = called once everything is on screen (main.js opens the doors then)
// ZIM is imported in main.js, so all ZIM globals are available here.
// =========================================================

// real height of each operator in cm (Lorelei is the short one)
const HEIGHTS = {
	rubina:178,
	lorelei:150,
	mitsuzane:180,
	sunday:183,
	minami:172,
	orobas:176
};

// where the eyes sit in each sheet's cell, from the top (0) to the bottom (1)
// sizing from eyes-to-feet ignores umbrellas, halos, hats and horns, so Rubina's umbrella doesn't make her shrink
const EYES = {
	rubina:.39,
	lorelei:.37,
	mitsuzane:.32,
	sunday:.43,
	minami:.33,
	orobas:.34
};

// on-screen distance from eyes to feet for a 178cm operator, in pixels (raise to make everyone bigger)
const EYE_TO_FEET = 120;

// entrance poses: one forward-leaning drawing that slides in, then swaps to the idle sheet
// eye   = eye line from the top (0) to the bottom (1) of the pose
// feetX = where the body would touch the floor, across the image (0 left, 1 right)
// size  = extra scale for poses that aren't upright (a leaping, diagonal pose needs shrinking to keep the head the same size)
// float = glides in hovering, bobbing gently, then touches down (instead of dashing with little hops)
// operators without an entry here just appear in place
const ENTRY = {
	rubina:{eye:.33, feetX:.485},
	sunday:{eye:.45, feetX:.62, size:.78},
	mitsuzane:{eye:.34, feetX:.55, size:.78},
	lorelei:{eye:.38, feetX:.55, size:.95},
	minami:{eye:.41, feetX:.58, size:.7},
	orobas:{eye:.425, feetX:.57, size:.88}
};

// attack sheets: sheets/NAME_attack.png, played once when the operator is clicked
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
const ATTACKS = {
	rubina:{eye:.39, grid:4, time:1.4, frames:[0,1,2,3,3,4,5,5,5,6,7,9,10,10,10,11,12,13,14,15], hits:[5, 10], lunge:{frame:10, x:14}, reach:85, fx:{swing:4, stab:10}, sfx:["whack", "whack"]},
	sunday:{eye:.4, grid:3, time:1.5, frames:[0,1,2,3,3,3,4,5,5,5,5,6,6,7,8], castFrame:5},
	minami:{eye:.314, grid:3, time:1.7, frames:[0,1,1,2,2,3,3,4,4,5,5,5,6,6,6,7,8], castFrame:6},
	mitsuzane:{eye:.3, grid:3, time:1.8, frames:[0,1,1,2,2,3,4,5,5,5,5,5,5,6,6,6,7,8], drawFrame:5, castFrame:6},
	lorelei:{eye:.37, grid:3, time:2.1, frames:[0,1,2,3,3,4,5,5,4,3,3,4,5,5,4,3,3,4,5,5,4,6,6,6,6,6,6,7,7,7,7,7,7,8,8], blastFrames:[3, 5], chargeFrame:6, castFrame:7},
	orobas:{eye:.36, grid:3, time:2.1, frames:[0,1,2,2,3,3,3,3,4,5,5,5,5,6,6,6,6,6,6,7,8], castFrame:5, commandFrame:6}
};

// moving to an enemy and back reuses the still entrance pose (ENTRY) with the same little hops;
// operators without an entrance pose glide in their attack's first frame instead
const DASH_SPEED = 900;   // pixels per second across the floor

// attack sound file, preloaded from assets/audio/attacks/ (its own asset group, see startStage)
const sfxFile = (id, name) => id + "/" + name + ".mp3";

const ENEMIES = ["grunt", "brute", "drone"];

export function startStage(squad, onReady) {

	const assets = [
		...squad.map(id => "sheets/" + id + ".png"),        // calibrated idle sheets: 4 x 4 equal cells
		...squad.filter(id => ENTRY[id]).map(id => "entry/" + id + ".png"),   // entrance poses
		...squad.filter(id => ATTACKS[id]).map(id => "sheets/" + id + "_attack.png"),   // attack sheets
		...ENEMIES.map(id => "enemies/" + id + ".svg")
	];
	const sounds = [...new Set(squad.filter(id => ATTACKS[id]).flatMap(id => (ATTACKS[id].sfx || []).map(name => sfxFile(id, name))))];   // hit sounds, each file once

	// timed steps of an attack (hits, effects, sounds) go through later(), so Restart can cancel them:
	// a timer firing after the Frame is disposed would draw on a stage that no longer exists
	const timers = new Set();
	function later(time, fn) {
		const timer = timeout(time, () => {
			timers.delete(timer);
			fn();
		});
		timers.add(timer);
	}

	// "battle" = fit the canvas inside that div instead of the whole page
	// two asset groups, each with its own path: sprites, then sounds
	const groups = [{assets:assets, path:"assets/sprites/"}];
	if (sounds.length) groups.push({assets:sounds, path:"assets/audio/attacks/"});
	const frame = new Frame("battle", 1280, 720, "#0b0c10", null, ready, groups);
	const dispose = frame.dispose;
	frame.dispose = () => {
		loop([...timers], timer => {timer.clear();});
		timers.clear();
		return dispose.call(frame);
	};
	return frame;

	function ready() {

		// ================= STAGE LAYOUT =================
		// the floor's four corners: move them to change the camera angle
		// the floor is wider than the screen on both sides, so it reads as a tiled floor running off-frame
		const BL = {x:-120, y:300};        // back left (off-screen)
		const BR = {x:W + 120, y:300};     // back right (off-screen)
		const FL = {x:-520, y:H};          // front left (further off-screen = perspective)
		const FR = {x:W + 520, y:H};       // front right

		// units only stand in this band of the floor's depth: the strip behind D_MIN stays empty,
		// so they look like they're standing IN the scene, not on its back edge
		const D_MIN = .3;
		const D_MAX = .9;
		const HORIZON = Math.max(BL.y, BR.y);
		const ACCENT = purple;
		// idle sheets: 4 x 4, 16 frames each, cells equal and aligned (feet 8px above the cell bottom)
		// time 1.3 = 16 frames in 1.3s = about 12 fps
		// rewind = play 1 -> 16 -> 1, for sheets whose last frame doesn't flow back into the first
		// frames = a custom play order: frames before a big jump are held longer, so the motion runs at an even speed
		//          (frame numbers start at 0; it already plays forward and back, so no rewind)
		const SHEETS = {
			rubina:    {cols:4, rows:4, time:1.3, rewind:true},
			lorelei:   {cols:4, rows:4, time:1.3, rewind:true},
			mitsuzane: {cols:4, rows:4, time:3.6, frames:[0,0,0,1,1,1,2,2,2,3,3,4,4,5,5,5,6,6,7,7,8,8,9,10,11,11,12,13,14,15,14,13,12,11,11,10,9,8,8,7,7,6,6,5,5,5,4,4,3,3,2,2,2,1,1,1,0,0]},
			sunday:    {cols:4, rows:4, time:1.3, rewind:true},
			minami:    {cols:4, rows:4, time:1.9, frames:[0,0,0,1,1,1,2,2,3,3,3,4,4,4,5,5,6,6,7,7,8,9,10,11,11,12,13,14,15,15]},
			orobas:    {cols:4, rows:4, time:1.3, rewind:true}
		};



		const lerp = (a, b, t) => a + (b - a) * t;
		const persp = d => Math.pow(d, 1.5);              // rows bunch up toward the back

		// u = across the floor (0 left, 1 right), d = depth (0 back, 1 front) -> a point on screen
		function floorPoint(u, d) {
			const t = persp(d);
			const back  = {x:lerp(BL.x, BR.x, u), y:lerp(BL.y, BR.y, u)};
			const front = {x:lerp(FL.x, FR.x, u), y:lerp(FL.y, FR.y, u)};
			return {x:lerp(back.x, front.x, t), y:lerp(back.y, front.y, t)};
		}

		// ================= LAYER 1: BACKGROUND =================
		const background = new Container(W, H).loc(0, 0);
		new Rectangle(W, HORIZON, "#141722").loc(0, 0, background);
		// soft light behind the arena: two circles breathing in and out of step
		new Circle(300, ACCENT).alp(.1).loc(W / 2, HORIZON - 30, background)
			.animate({props:{scale:1.12}, time:3, ease:"sineInOut", rewind:true, loop:true});
		new Circle(160, ACCENT).alp(.1).loc(W / 2, HORIZON - 30, background)
			.animate({props:{scale:.85}, time:2.2, ease:"sineInOut", rewind:true, loop:true});
		new Tile({
			obj:() => new Rectangle(rand(50, 90), rand(90, 230), "#1c2030"),
			cols:16,
			rows:1,
			spacingH:14,
			valign:BOTTOM
		}).pos(0, H - Math.min(BL.y, BR.y), CENTER, BOTTOM, background);
		// purple rain: streaks fall from above the screen and vanish behind the floor
		loop(40, () => {
			const length = rand(40, 180);
			new Rectangle(2, length, ACCENT)
				.alp(rand(.15, .45))
				.loc(rand(0, W), -length, background)
				.animate({
					props:{y:HORIZON},              // the floor covers everything below the horizon
					time:rand(.9, 2.2),             // longer streaks don't have to be faster: random looks more natural
					ease:"linear",
					wait:rand(0, 2),                // staggered start so they don't all fall together
					loop:true
				});
		});

		// ================= LAYER 2: BATTLEFIELD =================
		const battlefield = new Container(W, H).loc(0, 0);

		new Shape()
			.f("#22273a")
			.mt(BL.x, BL.y).lt(BR.x, BR.y).lt(FR.x, FR.y).lt(FL.x, FL.y).cp()
			.loc(0, 0, battlefield);

		const grid = new Shape().loc(0, 0, battlefield);
		grid.s(white.toAlpha(.07)).ss(1);
		loop(25, i => {                                    // lines running toward the back
			const a = floorPoint(i / 24, 0);
			const b = floorPoint(i / 24, 1);
			grid.mt(a.x, a.y).lt(b.x, b.y);
		});
		loop(11, i => {                                    // lines running across
			const a = floorPoint(0, i / 10);
			const b = floorPoint(1, i / 10);
			grid.mt(a.x, a.y).lt(b.x, b.y);
		});
		new Shape().s(ACCENT.toAlpha(.7)).ss(3).mt(BL.x, BL.y).lt(BR.x, BR.y).loc(0, 0, battlefield);

		// ---------- units ----------
		const units = [];

		// dust kicked up when someone skids to a stop
		const dust = new Emitter({
			obj:new Circle({min:4, max:9}, "#3a4058"),
			angle:{min:150, max:210},
			force:{min:1, max:3},
			gravity:0,
			life:.5,
			startPaused:true
		}).loc(0, 0, battlefield);

		// slide in from off-screen left in the forward pose, skid, then switch to the idle sheet
		// the still forward pose, reg at the feet, scaled to match the idle (also reused for dashing to attack)
		function makePose(id) {
			const e = ENTRY[id];
			const pose = new Pic("entry/" + id + ".png");
			pose.reg(pose.width * e.feetX, pose.height);
			return pose.sca(EYE_TO_FEET * (HEIGHTS[id] / 178) / (pose.height * (1 - e.eye)) * (e.size || 1));
		}

		function enterStage(unit, id, i) {
			const e = ENTRY[id];
			const pose = makePose(id).loc(0, 0, unit);
			unit.art.vis(false);

			const endX = unit.x;
			unit.x = -300;
			if (e.float) {
				pose.y = -e.float;                                                              // hovering above the floor
				pose.animate({props:{y:-e.float - 10}, time:.3, ease:"sineInOut", rewind:true, loop:true});   // slow, floaty bob
			} else {
				pose.animate({props:{y:-12}, time:.11, ease:"quadOut", rewind:true, loop:true});   // little hops while dashing
			}

			unit.animate({
				props:{x:endX},
				time:.55,
				wait:1.2 + i * .12,                     // doors are almost fully open by now; each one a beat after the last
				ease:"quadOut",                         // fast start, skids to a stop
				call:() => {
					pose.stopAnimate();
					const land = () => {
						pose.removeFrom();
						unit.art.vis(true);
						unit.ready = true;                   // can be clicked now
						dust.loc(unit.x - 20, unit.y - 6).spurt(e.float ? 3 : 6);
						const sy = unit.art.scaleY;
						unit.art.animate({props:{scaleY:sy * .9}, time:.07, rewind:true});   // tiny squash on landing
					};
					if (e.float) pose.animate({props:{y:0}, time:.25, ease:"quadIn", call:land});   // touch down, then switch
					else land();
				}
			});
		}

		// art = a display object with its reg at the feet; scale = how big to draw it
		// units keep the same size wherever they stand (the floor still has perspective, the people don't)
		function placeUnit(art, scale, u, d) {
			const unit = new Container(1, 1);
			art.sca(scale);
			new Circle(art.width * scale * .3, black).alp(.4).sca(1, .26).loc(0, 0, unit);   // floor shadow
			art.loc(0, 0, unit);
			const spot = floorPoint(u, D_MIN + d * (D_MAX - D_MIN));   // d 0-1 = back to front of the usable band
			unit.loc(spot.x, spot.y, battlefield);
			unit.art = art;
			units.push(unit);
			return unit;
		}

		// slots fill in this order: front row first, then back row
		const allySlots = [
			{u:.47, d:.05}, {u:.43, d:.45}, {u:.47, d:.88},   // front row (zigzag)
			{u:.35, d:.22}, {u:.30, d:.62}, {u:.36, d:1}     // back row: zigzag between the front row, so nobody hides
		];
		const enemySlots = [{u:.58, d:.15}, {u:.67, d:.55}, {u:.58, d:.95}];

		loop(squad, (id, i) => {
			const s = SHEETS[id];
			const art = new Sprite({
				image:"sheets/" + id + ".png",
				cols:s.cols,
				rows:s.rows,
				animations:s.frames ? {idle:{frames:s.frames}} : null
			});
			art.reg(art.width / 2, art.height - 8);                     // bottom-centre of a cell = feet
			if (s.frames) art.run({time:s.time, label:"idle", loop:true});
			else art.run({time:s.time, rewind:s.rewind, loop:true});

			// scale so eyes-to-feet matches their real height
			const eyeToFeet = art.height - 8 - EYES[id] * art.height;   // in the sheet, in pixels
			const scale = EYE_TO_FEET * (HEIGHTS[id] / 178) / eyeToFeet;
			const unit = placeUnit(art, scale, allySlots[i].u, allySlots[i].d);
			unit.id = id;
			if (ATTACKS[id]) addAttack(unit, id);
			if (ENTRY[id]) enterStage(unit, id, i);
			else unit.ready = true;
		});
		const enemies = [];
		loop(ENEMIES, (id, i) => {
			const art = asset("enemies/" + id + ".svg").clone().reg(64, 122);   // SVGs come from asset()
			enemies.push(placeUnit(art, 175 * .9 / art.height, enemySlots[i].u, enemySlots[i].d));
		});

		// depth sorting: closer units draw on top
		function sortDepth() {
			units.sort((a, b) => a.y - b.y);
			loop(units, unit => {unit.top();});
		}
		sortDepth();

		// ---------- attacks ----------
		// the attack sheet sits in the unit next to the idle sheet, hidden until it plays
		function addAttack(unit, id) {
			const a = ATTACKS[id];
			const atk = new Sprite({
				image:"sheets/" + id + "_attack.png",
				cols:a.grid,
				rows:a.grid,
				animations:{attack:{frames:a.frames}}
			});
			atk.reg(atk.width / 2, atk.height - 8);
			atk.sca(EYE_TO_FEET * (HEIGHTS[id] / 178) / (atk.height - 8 - a.eye * atk.height))
				.loc(0, 0, unit).vis(false);
			unit.atk = atk;
			unit.home = {x:unit.x, y:unit.y};

			if (ENTRY[id]) unit.dash = makePose(id).loc(0, 0, unit).vis(false);   // same still pose as the entrance
		}

		// dash to x, y in the entrance pose (facing the way she goes, with little hops),
		// or glide in the attack's first frame if there's no entrance pose
		function moveTo(unit, x, y, done) {
			const dist = Math.sqrt((x - unit.x) ** 2 + (y - unit.y) ** 2);
			const dash = unit.dash;
			unit.art.vis(false);
			unit.atk.vis(false);
			let hop = null;
			if (dash) {
				dash.scaleX = Math.abs(dash.scaleX) * (x < unit.x ? -1 : 1);   // turn around to go back
				dash.y = 0;
				dash.vis(true);
				// little hops, drawn from the move's own "animation" ticks rather than a second looping tween:
				// stopping a looping tween from inside another tween's call can drop every running tween
				// (she'd freeze mid-dash with busy stuck on)
				const start = Date.now();
				hop = unit.on("animation", () => {
					dash.y = -12 * Math.abs(Math.sin((Date.now() - start) / 1000 * Math.PI / .22));
				});
			} else {
				unit.atk.gotoAndStop(ATTACKS[unit.id].frames[0]);
				unit.atk.vis(true);
			}
			unit.animate({
				props:{x:x, y:y},
				time:dash ? Math.max(.25, dist / DASH_SPEED) : .35,
				ease:dash ? "quadOut" : "quadInOut",     // fast start, skids to a stop, like the entrance
				events:!!dash,
				call:() => {
					if (dash) {
						unit.off("animation", hop);
						dash.y = 0;
						dash.vis(false);
						dust.loc(unit.x - 20, unit.y - 6).spurt(4);
					}
					// carry on next frame, outside the tween tick: Sprite.run() pauses and restarts its previous run,
					// and doing that mid-tick corrupts CreateJS's tween list (every tween stops; she freezes, busy forever)
					later(0, done);
				}
			});
		}

		// hit sounds, panned to where the enemy stands
		function playSfx(id, name, x) {
			const pan = constrain(x / W * 2 - 1, -1, 1);
			asset(sfxFile(id, name)).play({pan:pan});
		}

		// ---------- attack effects ----------
		// drawn above the units; sparkly particles use "lighter" blending so they glow on the dark stage,
		// the crimson slashes and petals use normal blending so they stay deep red
		const fx = new Container(W, H).loc(0, 0).noMouse();

		// Rubina's palette: crimson like her gown, pale rose cores, gold like her tiara and heart jewels
		const CRIMSON = "#b8122f";
		const ROSE = "#ffc2cc";
		const GLOW = "#ff1f45";
		const GOLD = "#f2c14e";
		const GOLD_LIGHT = "#ffe39a";

		// small shapes for the particles, drawn around their centre
		// each Shape sits in a Container: Emitter's fade expects a particle with a parent like Circle/Triangle have
		const holder = (shape, size) => {
			const box = new Container(-size, -size, size * 2, size * 2);
			shape.addTo(box);
			return box;
		};
		const petal = (size, color) => holder(new Shape().f(color)
			.mt(0, -size).qt(size * .75, -size * .1, 0, size).qt(-size * .75, -size * .1, 0, -size).cp(), size);
		const heart = (size, color) => holder(new Shape().f(color)
			.mt(0, size * .5).bt(-size * .65, size * .05, -size * .55, -size * .5, 0, -size * .2)
			.bt(size * .55, -size * .5, size * .65, size * .05, 0, size * .5).cp(), size);
		const twinkle = (size, color) => new Poly(size, 4, .75, color);   // four-point sparkle

		// glass-like triangle shards that burst out where a blow lands
		const shards = new Emitter({
			obj:[
				new Triangle(24, 24, 24, white),
				new Triangle(18, 18, 18, ROSE),
				new Triangle(30, 20, 20, CRIMSON),
				new Triangle(15, 15, 15, GOLD)
			],
			angle:{min:-170, max:-10},          // mostly upward
			force:{min:5, max:12},
			gravity:5,
			life:.7,
			shrink:true,
			random:{rotation:{min:0, max:360}, scale:{min:.6, max:1.3}},
			startPaused:true
		}).loc(0, 0, fx);
		shards.particles.ble("lighter");

		// thin gold sparks flying in every direction
		const embers = new Emitter({
			obj:[new Rectangle(18, 2, GOLD), new Rectangle(12, 2, GOLD_LIGHT)],
			angle:{min:0, max:360},
			force:{min:3, max:9},
			gravity:1,
			life:.55,
			random:{rotation:{min:0, max:360}},
			startPaused:true
		}).loc(0, 0, fx);
		embers.particles.ble("lighter");

		// small triangles and gold twinkles shed by a slash as it sweeps: they drift and fade around the arc
		const glints = new Emitter({
			obj:[new Triangle(12, 12, 12, white), new Triangle(16, 12, 12, ROSE), twinkle(9, GOLD), twinkle(7, GOLD_LIGHT)],
			angle:{min:0, max:360},
			force:{min:.5, max:2},
			gravity:0,
			life:.6,
			shrink:true,
			random:{rotation:{min:0, max:360}, scale:{min:.7, max:1.4}},
			startPaused:true
		}).loc(0, 0, fx);
		glints.particles.ble("lighter");

		// rose petals scattered by every hit: they flutter out and drift down (solid colour, not glowing)
		const petals = new Emitter({
			obj:[petal(9, CRIMSON), petal(7, "#8f0e26"), petal(8, "#e0344f"), petal(6, ROSE)],
			angle:{min:-180, max:0},
			force:{min:2, max:6},
			gravity:1.4,
			life:1.3,
			random:{rotation:{min:0, max:360}, scale:{min:.8, max:1.4}},
			startPaused:true
		}).loc(0, 0, fx);

		// little hearts, like her jewels, floating up after the finishing stab
		const hearts = new Emitter({
			obj:[heart(16, CRIMSON), heart(12, "#e0344f"), heart(13, GOLD)],
			angle:{min:-125, max:-55},
			force:{min:1.5, max:3.5},
			gravity:.3,
			life:1.2,
			random:{rotation:{min:-20, max:20}, scale:{min:.8, max:1.3}},
			startPaused:true
		}).loc(0, 0, fx);

		// one tapered crescent between angles a0 and a1 (degrees, 0 = right, 90 = down), centre cx, cy
		// only the stretch from tail to head (0-1 along the arc) is drawn, so it can sweep and then trail away
		function crescent(shape, cx, cy, R, a0, a1, thick, head, tail, color) {
			if (head - tail < .01) return;
			const n = 30;
			const point = (s, r) => {
				const a = (a0 + (a1 - a0) * s) * Math.PI / 180;
				return {x:cx + Math.cos(a) * r, y:cy + Math.sin(a) * r};
			};
			const width = s => thick * Math.pow(Math.sin(Math.PI * s), .8);   // thin at both ends, widest in the middle
			shape.f(color);
			loop(n + 1, i => {
				const s = tail + (head - tail) * i / n;
				const p = point(s, R);
				if (i == 0) shape.mt(p.x, p.y); else shape.lt(p.x, p.y);
			});
			loop(n + 1, i => {
				const s = head - (head - tail) * i / n;
				const p = point(s, R - width(s));
				shape.lt(p.x, p.y);
			});
			shape.cp();
		}

		// a glowing slash that sweeps along an arc (head reaches the end after `time`), then its tail catches up
		function slash({x, y, R, from, to, thick, time, color = CRIMSON, core = ROSE, glow = GLOW, edge = GOLD, shed}) {
			const arc = new Shape().loc(0, 0, fx).sha(glow, 0, 0, 30);   // normal blending keeps the crimson deep
			arc.p = 0;
			arc.on("animation", () => {
				arc.c();
				const head = Math.min(1, arc.p);
				if (shed && arc.p < 1) {                                          // drop glints at the slash's head
					const a = (from + (to - from) * head) * Math.PI / 180;
					const r = R - thick * rand(0, .8);
					glints.loc(x + Math.cos(a) * r, y + Math.sin(a) * r).spurt(shed);
				}
				const tail = Math.max(0, arc.p - .55) / 1.15;
				crescent(arc, x, y, R, from, to, thick, head, tail, color);
				crescent(arc, x, y, R, from, to, thick * .4, head, tail, core);   // bright leading edge
				if (edge) crescent(arc, x, y, R + 3, from, to, thick * .12, head, tail, edge);   // thin gold trim on the outside
			});
			arc.animate({props:{p:1}, time:time, ease:"quadIn", events:true, call:() => {
				arc.animate({props:{p:1.7, alpha:0}, time:.28, ease:"quadOut", events:true, call:() => {arc.removeFrom();}});
			}});
		}

		// the overhead whack: a big crimson crescent from behind her, over the top, down onto the enemy
		function swingFx(unit, time) {
			slash({x:unit.x + 45, y:unit.y - 105, R:180, from:160, to:400, thick:72, time:time, shed:2});
		}

		// the stab: a crimson streak straight through the enemy, two swirling slashes and a gold ring
		function stabFx(unit, enemy) {
			const ex = enemy.x, ey = enemy.y - 70;
			const startX = unit.x + 70, y = unit.y - 100;
			const length = ex + 180 - startX;
			const streak = new Shape().loc(startX, y, fx).sha(GLOW, 0, 0, 28).sca(0, 1);
			streak.f(CRIMSON).mt(0, 0).qt(length * .3, -20, length, 0).qt(length * .3, 20, 0, 0).cp();
			streak.f(GOLD).mt(0, -1).qt(length * .3, -12, length, 0).qt(length * .3, -9, 0, -1).cp();   // gold glint along the top
			streak.f("#fff0f2").mt(0, 0).qt(length * .3, -6, length, 0).qt(length * .3, 6, 0, 0).cp();
			streak.animate({props:{scaleX:1}, time:.07, ease:"quadOut", call:() => {
				streak.animate({props:{scaleY:0, alpha:0}, time:.22, ease:"quadIn", call:() => {streak.removeFrom();}});
			}});
			slash({x:ex, y:ey - 10, R:120, from:140, to:300, thick:40, time:.1, shed:1});
			slash({x:ex, y:ey - 10, R:95, from:320, to:480, thick:32, time:.13, shed:1});
			new Circle(60, clear, GOLD, 4).loc(ex, ey, fx).ble("lighter").sca(.3)
				.animate({props:{scale:1.5, alpha:0}, time:.4, ease:"quadOut", call:target => {target.removeFrom();}});
			new Circle(46, clear, CRIMSON, 2).loc(ex, ey, fx).ble("lighter").sca(.2)          // second, thinner ring just behind
				.animate({props:{scale:1.6, alpha:0}, time:.5, wait:.05, ease:"quadOut", call:target => {target.removeFrom();}});
			later(.15, () => {hearts.loc(ex - 10, ey - 30).spurt(6);});
		}

		function hitReact(enemy, heavy) {
			shards.loc(enemy.x - 25, enemy.y - (heavy ? 70 : 30)).spurt(heavy ? 26 : 16);
			embers.loc(enemy.x - 25, enemy.y - 60).spurt(heavy ? 16 : 10);
			petals.loc(enemy.x - 20, enemy.y - 80).spurt(heavy ? 16 : 10);
			knockBack(enemy, heavy);
		}

		// an enemy who is still recoiling isn't pushed again, or quick hits would add up and move it for good
		let isShaking = false;
		function knockBack(enemy, heavy) {
			const art = enemy.art;
			if (!enemy.isHit) {
				enemy.isHit = true;
				art.animate({props:{x:heavy ? 16 : 10}, time:.06, rewind:true, rewindTime:.18, ease:"quadOut"});   // knocked back
				art.animate({props:{alpha:.35}, time:.05, rewind:true, loopCount:2});                                  // flash
				later(.3, () => {enemy.isHit = false;});
			}
			if (!isShaking) {
				isShaking = true;
				battlefield.animate({props:{x:heavy ? 6 : 3}, time:.04, rewind:true, loopCount:2});                   // screen shake
				later(.25, () => {isShaking = false;});
			}
		}

		// ---------- Sunday's fire bolt ----------
		const FIRE_RED = "#ff5a1f";
		const FIRE_ORANGE = "#ff9d2e";
		const FIRE_YELLOW = "#ffe39a";
		const BOLT_SPEED = 1000;             // pixels per second

		// a soft ball of fire: bright in the middle, see-through at the edge
		function fireBall(radius) {
			const glow = new RadialColor([FIRE_YELLOW, FIRE_ORANGE, FIRE_RED, "rgba(255,90,31,0)"], [0, .25, .5, 1], 0, 0, 0, 0, 0, radius);
			return new Circle(radius, glow);
		}

		// sparks that float up out of the grimoire while he prepares the spell
		const bookSparks = new Emitter({
			obj:[fireBall(9), fireBall(6), twinkle(7, FIRE_YELLOW)],
			angle:{min:-120, max:-60},
			force:{min:1, max:3},
			gravity:0,
			life:.7,
			shrink:true,
			startPaused:true
		}).loc(0, 0, fx);
		bookSparks.particles.ble("lighter");

		// flames left behind by the flying bolt
		const fireTrail = new Emitter({
			obj:[fireBall(26), fireBall(18)],
			angle:{min:0, max:360},
			force:{min:.3, max:1.5},
			gravity:-1,                      // flames rise
			life:.45,
			shrink:true,
			startPaused:true
		}).loc(0, 0, fx);
		fireTrail.particles.ble("lighter");

		// the explosion when the bolt hits
		const fireBurst = new Emitter({
			obj:[fireBall(44), fireBall(30), fireBall(16), twinkle(12, FIRE_YELLOW)],
			angle:{min:0, max:360},
			force:{min:1, max:6},
			gravity:-2,
			life:.7,
			shrink:true,
			random:{scale:{min:.6, max:1.4}},
			startPaused:true
		}).loc(0, 0, fx);
		fireBurst.particles.ble("lighter");

		// one flame shape pointing right: round at the front, pointed at the back
		function drawFlame(bolt, length, height, color) {
			new Shape().f(color)
				.mt(-length, 0).qt(0, -height, height, 0).qt(0, height, -length, 0).cp()
				.loc(0, 0, bolt);
		}

		function burnEnemy(enemy) {
			const hitY = enemy.y - 70;
			fireBurst.loc(enemy.x, hitY).spurt(30);
			new Circle(50, clear, FIRE_YELLOW, 5).loc(enemy.x, hitY, fx).ble("lighter").sca(.3)
				.animate({props:{scale:1.6, alpha:0}, time:.4, ease:"quadOut", call:ring => {ring.removeFrom();}});
			knockBack(enemy, true);
		}

		// the bolt flies from Sunday's open hand to the enemy
		function throwFireBolt(unit, enemy) {
			const startX = unit.x + 80;
			const startY = unit.y - 115;
			const distanceX = enemy.x - startX;
			const distanceY = enemy.y - 70 - startY;
			const distance = Math.sqrt(distanceX * distanceX + distanceY * distanceY);

			const bolt = new Container(1, 1).loc(startX, startY, fx).sha(FIRE_RED, 0, 0, 30);
			drawFlame(bolt, 70, 24, FIRE_RED);
			drawFlame(bolt, 48, 16, FIRE_ORANGE);
			drawFlame(bolt, 28, 9, FIRE_YELLOW);
			bolt.rot(Math.atan2(distanceY, distanceX) * 180 / Math.PI);   // point at the enemy

			bookSparks.loc(startX, startY).spurt(6);
			bolt.on("animation", () => {
				fireTrail.loc(bolt.x, bolt.y).spurt(2);
			});
			bolt.animate({
				props:{x:enemy.x, y:enemy.y - 70},
				time:distance / BOLT_SPEED,
				ease:"quadIn",
				events:true,
				call:() => {
					bolt.removeFrom();
					burnEnemy(enemy);
				}
			});
		}

		// ---------- Minami's two bolts: green heals an ally, red harms an enemy ----------
		const HEAL_GREEN = "#3dff8f";
		const HARM_RED = "#ff2d4a";

		// a soft ball of light: white in the middle, see-through at the edge
		function lightBall(radius, color) {
			const glow = new RadialColor([white, color, color.toAlpha(0)], [0, .35, 1], 0, 0, 0, 0, 0, radius);
			return new Circle(radius, glow);
		}

		// a medical plus sign
		function plusSign(size, color) {
			const thickness = size * .6;
			const plus = new Shape().f(color)
				.dr(-size, -thickness / 2, size * 2, thickness)
				.dr(-thickness / 2, -size, thickness, size * 2);
			return holder(plus, size);
		}

		// green light and plus signs, floating up
		const healSparks = new Emitter({
			obj:[plusSign(9, HEAL_GREEN), plusSign(6, "#c9ffe0"), lightBall(16, HEAL_GREEN)],
			angle:{min:-130, max:-50},
			force:{min:1, max:4},
			gravity:-1,
			life:1,
			shrink:true,
			startPaused:true
		}).loc(0, 0, fx);
		healSparks.particles.ble("lighter");

		// red light and sharp splinters, flying everywhere
		const harmSparks = new Emitter({
			obj:[lightBall(30, HARM_RED), lightBall(18, HARM_RED), new Triangle(16, 16, 16, HARM_RED), twinkle(11, "#ffc2cc")],
			angle:{min:0, max:360},
			force:{min:2, max:7},
			gravity:0,
			life:.5,
			shrink:true,
			random:{rotation:{min:0, max:360}},
			startPaused:true
		}).loc(0, 0, fx);
		harmSparks.particles.ble("lighter");

		// small lights left behind by the flying bolts
		function makeTrail(color) {
			const trail = new Emitter({
				obj:[lightBall(14, color), lightBall(9, color)],
				angle:{min:0, max:360},
				force:{min:.1, max:.8},
				gravity:0,
				life:.4,
				shrink:true,
				startPaused:true
			}).loc(0, 0, fx);
			trail.particles.ble("lighter");
			return trail;
		}
		const healTrail = makeTrail(HEAL_GREEN);
		const harmTrail = makeTrail(HARM_RED);

		function shootBolt(start, middle, end, time, color, trail, onHit) {
			const bolt = new Container(1, 1).loc(start.x, start.y, fx).sha(color, 0, 0, 24);
			drawFlame(bolt, 60, 12, color);
			drawFlame(bolt, 44, 5, white);
			flyTo(bolt, start, middle, end, time, trail, onHit);
		}

		// a bolt or arrow flies from start to end, bending toward the middle point on the way
		// progress goes from 0 (at the start) to 1 (at the target)
		function flyTo(bolt, start, middle, end, time, trail, onHit) {
			bolt.rot(Math.atan2(middle.y - start.y, middle.x - start.x) * 180 / Math.PI);
			bolt.progress = 0;
			bolt.on("animation", () => {
				const done = bolt.progress;
				const left = 1 - done;
				const newX = left * left * start.x + 2 * left * done * middle.x + done * done * end.x;
				const newY = left * left * start.y + 2 * left * done * middle.y + done * done * end.y;
				if (newX != bolt.x || newY != bolt.y) {
					bolt.rot(Math.atan2(newY - bolt.y, newX - bolt.x) * 180 / Math.PI);   // point where it is going
				}
				bolt.x = newX;      // not loc(): that would put the bolt back on stage after it lands
				bolt.y = newY;
				trail.loc(newX, newY).spurt(2);
			});
			bolt.animate({
				props:{progress:1},
				time:time,
				ease:"linear",
				events:true,
				call:() => {
					bolt.removeFrom();
					onHit();
				}
			});
		}

		// a ring of light that grows and fades (flat = lying on the floor)
		function lightRing(x, y, color, flat) {
			let height = 1.6;
			if (flat) height = .45;
			new Circle(50, clear, color, 5).loc(x, y, fx).ble("lighter").sca(.3, height * .2)
				.animate({props:{scaleX:1.6, scaleY:height, alpha:0}, time:.5, ease:"quadOut", call:ring => {ring.removeFrom();}});
		}

		function healAlly(ally) {
			healSparks.loc(ally.x, ally.y - 50).spurt(22);
			lightRing(ally.x, ally.y, HEAL_GREEN, true);
		}

		function harmEnemy(enemy) {
			harmSparks.loc(enemy.x, enemy.y - 70).spurt(24);
			lightRing(enemy.x, enemy.y - 70, HARM_RED, false);
			knockBack(enemy, false);
		}

		// a random teammate who is standing still (if there is nobody, he heals himself)
		function pickAlly(healer) {
			const allies = [];
			for (let i = 0; i < units.length; i++) {
				const unit = units[i];
				const isTeammate = unit.id && unit != healer;      // enemies have no id
				const isDashing = unit.dash && unit.dash.visible;
				if (isTeammate && unit.ready && !isDashing) allies.push(unit);
			}
			if (allies.length == 0) return healer;
			return pluck(allies);
		}

		// both bolts leave the crossbow at the same time
		function shootTwoBolts(unit, enemy) {
			const ally = pickAlly(unit);
			const start = {x:unit.x + 74, y:unit.y - 98};

			// red: straight at the enemy
			const enemyPoint = {x:enemy.x, y:enemy.y - 70};
			const halfway = {x:(start.x + enemyPoint.x) / 2, y:(start.y + enemyPoint.y) / 2};
			shootBolt(start, halfway, enemyPoint, .28, HARM_RED, harmTrail, () => {harmEnemy(enemy);});

			// green: up and over, then down onto the ally (who may be behind him)
			const allyPoint = {x:ally.x, y:ally.y - 70};
			const above = {x:start.x + 60, y:Math.min(start.y, allyPoint.y) - 230};
			shootBolt(start, above, allyPoint, .6, HEAL_GREEN, healTrail, () => {healAlly(ally);});
		}

		// ---------- Mitsuzane's arrow of light ----------
		const ARROW_ORANGE = "#ff8a3d";
		const ARROW_PALE = "#fff1e0";

		// thin, sharp sparks
		const arrowSparks = new Emitter({
			obj:[new Rectangle(22, 2, white), new Rectangle(16, 2, ARROW_ORANGE), twinkle(8, ARROW_PALE)],
			angle:{min:0, max:360},
			force:{min:3, max:9},
			gravity:0,
			life:.45,
			shrink:true,
			random:{rotation:{min:0, max:360}},
			startPaused:true
		}).loc(0, 0, fx);
		arrowSparks.particles.ble("lighter");

		// small glints at the quiver and along the arrow while it forms
		const arrowGlints = new Emitter({
			obj:[twinkle(7, ARROW_PALE), twinkle(5, ARROW_ORANGE), lightBall(8, ARROW_ORANGE)],
			angle:{min:0, max:360},
			force:{min:.3, max:1.5},
			gravity:0,
			life:.4,
			shrink:true,
			startPaused:true
		}).loc(0, 0, fx);
		arrowGlints.particles.ble("lighter");

		const arrowTrail = makeTrail(ARROW_ORANGE);

		// the arrow points right and its tip is at 0, 0
		function makeArrow() {
			const arrow = new Container(1, 1).loc(0, 0, fx).sha(ARROW_ORANGE, 0, 0, 18);
			new Shape().f(white)
				.mt(-84, -1.5).lt(-12, -1.5).lt(-14, -7).lt(0, 0).lt(-14, 7).lt(-12, 1.5).lt(-84, 1.5).cp()   // shaft and head
				.loc(0, 0, arrow);
			new Shape().f(ARROW_ORANGE)
				.mt(-70, 0).lt(-78, -7).lt(-92, -7).lt(-84, 0).lt(-92, 7).lt(-78, 7).cp()                     // feathers
				.loc(0, 0, arrow);
			return arrow;
		}

		// the arrow grows out of nothing on the drawn bow
		function formArrow(unit) {
			const tipX = unit.x + 88;
			const tipY = unit.y - 95;
			const arrow = makeArrow().loc(tipX, tipY).alp(0).sca(.2, 1);
			arrow.animate({props:{alpha:1, scaleX:1}, time:.25, ease:"quadOut"});
			for (let i = 0; i < 4; i++) {
				later(i * .08, () => {arrowGlints.loc(tipX - 80 + i * 24, tipY).spurt(3);});
			}
			return arrow;
		}

		function pierceEnemy(enemy) {
			const hitY = enemy.y - 70;
			arrowSparks.loc(enemy.x, hitY).spurt(26);
			lightRing(enemy.x, hitY, ARROW_ORANGE, false);
			const flash = twinkle(60, ARROW_PALE).loc(enemy.x, hitY, fx).ble("lighter").sca(.3);
			flash.animate({props:{scale:1.3, alpha:0}, time:.25, ease:"quadOut", call:() => {flash.removeFrom();}});
			knockBack(enemy, true);
		}

		// it leaves the bow level, then bends toward the enemy
		function shootArrow(arrow, enemy) {
			const start = {x:arrow.x, y:arrow.y};
			const end = {x:enemy.x, y:enemy.y - 70};
			const middle = {x:start.x + (end.x - start.x) * .4, y:start.y};
			flyTo(arrow, start, middle, end, .24, arrowTrail, () => {pierceEnemy(enemy);});
		}

		// ---------- Lorelei's eldritch blasts ----------
		const VIOLET = "#9b5cff";
		const TEAL = "#2ee6d6";
		const VOID = "#1a0b2e";

		// violet light and teal splinters
		const voidSparks = new Emitter({
			obj:[lightBall(26, VIOLET), lightBall(14, TEAL), new Triangle(13, 13, 13, VIOLET), twinkle(9, TEAL)],
			angle:{min:0, max:360},
			force:{min:2, max:7},
			gravity:0,
			life:.5,
			shrink:true,
			random:{rotation:{min:0, max:360}, scale:{min:.6, max:1.3}},
			startPaused:true
		}).loc(0, 0, fx);
		voidSparks.particles.ble("lighter");

		const voidTrail = makeTrail(VIOLET);

		// a spiky ball of magic with a dark hole in the middle
		function makeOrb(x, y, size) {
			const orb = new Container(1, 1).loc(x, y, fx).sca(size);
			const glow = new RadialColor([VIOLET, VIOLET.toAlpha(.5), VIOLET.toAlpha(0)], [0, .45, 1], 0, 0, 0, 0, 0, 34);
			new Circle(34, glow).loc(0, 0, orb);
			new Poly(19, 7, .45, VIOLET).loc(0, 0, orb);
			new Circle(10, VOID, TEAL, 3).loc(0, 0, orb);
			return orb;
		}

		function voidHit(enemy, big) {
			const hitY = enemy.y - 70;
			voidSparks.loc(enemy.x, hitY).spurt(big ? 36 : 9);
			if (big) {
				lightRing(enemy.x, hitY, VIOLET, false);
				lightRing(enemy.x, enemy.y, TEAL, true);
			}
			knockBack(enemy, big);
		}

		// each blast swerves up or down a little on its way, so no two look the same
		function shootOrb(orb, enemy, time, big) {
			const start = {x:orb.x, y:orb.y};
			const end = {x:enemy.x, y:enemy.y - 70};
			const middle = {x:(start.x + end.x) / 2, y:(start.y + end.y) / 2 + rand(-90, 90)};
			flyTo(orb, start, middle, end, time, voidTrail, () => {voidHit(enemy, big);});
		}

		function blastSpam(unit) {
			const info = ATTACKS[unit.id];
			const frameTime = info.time / info.frames.length;

			// small blasts: one every time a hand is stretched out, each at a random enemy
			for (let i = 1; i < info.frames.length; i++) {
				const isBlast = info.blastFrames.includes(info.frames[i]);
				const isNewFrame = info.frames[i] != info.frames[i - 1];
				if (isBlast && isNewFrame) {
					later(i * frameTime, () => {
						const orb = makeOrb(unit.x + 72, unit.y - 85, .7);
						shootOrb(orb, pluck(enemies), .28, false);
					});
				}
			}

			// the big finish: an orb grows between both hands, then flies
			let bigOrb;
			later(info.frames.indexOf(info.chargeFrame) * frameTime, () => {
				bigOrb = makeOrb(unit.x + 62, unit.y - 75, .2);
				bigOrb.animate({props:{scale:1.7}, time:.34, ease:"quadIn"});
			});
			later(info.frames.indexOf(info.castFrame) * frameTime, () => {
				shootOrb(bigOrb, pluck(enemies), .35, true);
			});
		}

		// ---------- Orobas's Thornbloom: roots grab every enemy and weaken them ----------
		const DEBUFF_TIME = 5;               // seconds
		const ROOT_DARK = "#4a2c1a";
		const ROOT_LIGHT = "#a8703c";
		const BLOSSOM_PINK = "#ff8fa8";
		const BLOSSOM_RED = "#d22f4a";
		const DEBUFF_PURPLE = "#c77dff";

		// plum blossom petals
		function makeBlossomPetals() {
			return new Emitter({
				obj:[petal(8, BLOSSOM_PINK), petal(7, BLOSSOM_RED), petal(6, GOLD)],
				angle:{min:-160, max:-20},
				force:{min:1, max:5},
				gravity:1.2,
				life:1.2,
				random:{rotation:{min:0, max:360}, scale:{min:.7, max:1.3}},
				startPaused:true
			}).loc(0, 0, fx);
		}
		const staffPetals = makeBlossomPetals();

		// an arrow pointing down, like "stats down" in other RPGs
		function downArrow(size, color) {
			const arrow = new Shape().f(color)
				.mt(-size * .35, -size).lt(size * .35, -size).lt(size * .35, 0).lt(size * .9, 0)
				.lt(0, size).lt(-size * .9, 0).lt(-size * .35, 0).cp();
			return holder(arrow, size);
		}

		// purple arrows and lights sinking down a weakened enemy
		function makeWeakLights() {
			const lights = new Emitter({
				obj:[downArrow(10, DEBUFF_PURPLE), downArrow(7, "#ecd0ff"), lightBall(15, DEBUFF_PURPLE)],
				angle:{min:86, max:94},                             // straight down
				force:{min:1, max:2},
				gravity:0,
				life:1,
				shrink:true,
				startPaused:true
			}).loc(0, 0, fx);
			lights.particles.ble("lighter");
			return lights;
		}

		// all enemies are hit at the same moment, so each one needs its own emitters
		for (let i = 0; i < enemies.length; i++) {
			enemies[i].petals = makeBlossomPetals();
			enemies[i].lights = makeWeakLights();
		}

		// a glowing crack that runs along the floor from the staff to an enemy
		function crackFloor(startX, startY, enemy, time) {
			const steps = 10;
			const points = [];
			for (let i = 0; i <= steps; i++) {
				let bend = rand(-12, 12);
				if (i == 0 || i == steps) bend = 0;                 // both ends stay exact
				points.push({
					x:startX + (enemy.x - startX) * i / steps,
					y:startY + (enemy.y - startY) * i / steps + bend
				});
			}
			const crack = new Shape().loc(0, 0, battlefield).sha(GOLD, 0, 0, 14);
			sortDepth();                                          // puts everyone back on top of the crack
			crack.progress = 0;
			crack.on("animation", () => {
				const lastPoint = Math.round(crack.progress * steps);
				crack.c().s(GOLD).ss(4).mt(points[0].x, points[0].y);
				for (let i = 1; i <= lastPoint; i++) {
					crack.lt(points[i].x, points[i].y);
				}
			});
			crack.animate({props:{progress:1}, time:time, ease:"linear", events:true});
			later(time + .3, () => {
				crack.animate({props:{alpha:0}, time:.5, call:() => {crack.removeFrom();}});
			});
		}

		// one thorny root: wide at the floor, pointed at the top, bending sideways
		function drawRoot(roots, x, height, lean) {
			const tipX = x + lean * .3;
			new Shape().f(ROOT_DARK).s(ROOT_LIGHT).ss(2)
				.mt(x - 8, 0).qt(x - 8 + lean, -height * .6, tipX, -height)
				.qt(x + 8 + lean, -height * .6, x + 8, 0).cp()
				.loc(0, 0, roots);
			for (let i = 1; i <= 3; i++) {
				const along = i * .22;                               // how far up the root this thorn sits
				const left = 1 - along;
				const thornX = left * left * x + 2 * left * along * (x + lean) + along * along * tipX;
				const thornY = -(2 * left * along * height * .6 + along * along * height);
				let side = 1;
				if (i % 2 == 0) side = -1;
				new Shape().f(ROOT_LIGHT)
					.mt(thornX, thornY - 4).lt(thornX + side * 13, thornY - 7).lt(thornX, thornY + 4).cp()
					.loc(0, 0, roots);
			}
		}

		// a plum blossom: five round petals and a gold centre
		function makeBlossom(x, y, color, parent) {
			const blossom = new Container(1, 1).loc(x, y, parent);
			for (let i = 0; i < 5; i++) {
				const angle = i * 72 * Math.PI / 180;
				new Circle(5, color).loc(Math.cos(angle) * 6, Math.sin(angle) * 6, blossom);
			}
			new Circle(3.5, GOLD).loc(0, 0, blossom);
			return blossom;
		}

		// the sign above a weakened enemy: its name and a bar that runs out
		function makeDebuffSign(parent) {
			const sign = new Container(1, 1).loc(0, -158, parent);
			new Label({text:"WEAKENED", size:13, font:"Courier New", color:DEBUFF_PURPLE, bold:true, align:"center"}).loc(0, -20, sign);
			new Rectangle(70, 5, "#2a1638").loc(-35, 0, sign);
			const bar = new Rectangle(70, 5, DEBUFF_PURPLE).loc(-35, 0, sign);
			bar.animate({props:{scaleX:0}, time:DEBUFF_TIME, ease:"linear"});
			return sign;
		}

		// enemy.isWeak is true while the debuff lasts: damage rules can check it later
		function weakenEnemy(enemy) {
			if (enemy.debuff) enemy.debuff.removeFrom();          // cast again: start over with a fresh 5 seconds

			const debuff = new Container(1, 1).loc(0, 0, enemy);
			const roots = new Container(1, 1).loc(0, 4, debuff).sca(1, 0);
			drawRoot(roots, -34, 92, 26);
			drawRoot(roots, 36, 104, -30);
			drawRoot(roots, -12, 62, -22);
			drawRoot(roots, 14, 70, 20);
			roots.animate({props:{scaleY:1}, time:.25, ease:"backOut"});

			const flowerSpots = [{x:-22, y:-58}, {x:18, y:-66}, {x:-24, y:-30}, {x:28, y:-34}, {x:27, y:-98}];
			for (let i = 0; i < flowerSpots.length; i++) {
				let color = BLOSSOM_PINK;
				if (i % 2 == 0) color = BLOSSOM_RED;
				const blossom = makeBlossom(flowerSpots[i].x, flowerSpots[i].y, color, debuff).sca(0);
				blossom.animate({props:{scale:1}, time:.25, wait:.3 + i * .08, ease:"backOut"});
			}
			makeDebuffSign(debuff);

			enemy.debuff = debuff;
			enemy.isWeak = true;
			for (let i = 0; i < DEBUFF_TIME * 5; i++) {               // five times a second
				later(i * .2, () => {
					if (enemy.debuff != debuff) return;
					enemy.lights.loc(enemy.x + rand(-45, 45), enemy.y - rand(90, 130)).spurt(2);
					if (i % 5 == 0) lightRing(enemy.x, enemy.y, DEBUFF_PURPLE, true);      // a pulse every second
				});
			}
			later(DEBUFF_TIME, () => {
				if (enemy.debuff != debuff) return;                  // a newer debuff took over
				enemy.debuff = null;
				enemy.isWeak = false;
				enemy.petals.loc(enemy.x, enemy.y - 55).spurt(16);
				debuff.animate({props:{scaleY:0, alpha:0}, time:.3, ease:"quadIn", call:() => {debuff.removeFrom();}});
			});
		}

		function thornbloom(unit) {
			const info = ATTACKS[unit.id];
			const frameTime = info.time / info.frames.length;
			const tapTime = info.frames.indexOf(info.castFrame) * frameTime;
			const commandTime = info.frames.indexOf(info.commandFrame) * frameTime;
			const staffX = unit.x + 25;                           // where the staff touches the floor

			later(.4, () => {staffPetals.loc(staffX + 15, unit.y - 165).spurt(8);});     // petals fall from the raised staff
			later(tapTime, () => {
				dust.loc(staffX, unit.y - 4).spurt(8);
				lightRing(staffX, unit.y, GOLD, true);
				for (let i = 0; i < enemies.length; i++) {
					crackFloor(staffX, unit.y, enemies[i], commandTime - tapTime);
				}
			});
			later(commandTime, () => {
				for (let i = 0; i < enemies.length; i++) {
					weakenEnemy(enemies[i]);
					enemies[i].petals.loc(enemies[i].x, enemies[i].y - 40).spurt(10);
					knockBack(enemies[i], true);
					lightRing(enemies[i].x, enemies[i].y, GOLD, true);
				}
			});
		}

		// everyone except Rubina attacks from where they stand, so there is no dash
		function castSpell(unit) {
			const info = ATTACKS[unit.id];
			const enemy = pluck(enemies);
			const castTime = info.frames.indexOf(info.castFrame) * info.time / info.frames.length;
			unit.busy = true;
			unit.art.vis(false);
			unit.atk.gotoAndStop(info.frames[0]);
			unit.atk.vis(true);
			unit.atk.run({
				label:"attack",
				time:info.time,
				call:() => {later(0, () => {     // next frame, outside the tween tick (see moveTo)
					unit.atk.vis(false);
					unit.art.vis(true);
					unit.busy = false;
				});}
			});
			if (unit.id == "sunday") {
				for (let i = 1; i <= 5; i++) {
					later(castTime * i / 6, () => {bookSparks.loc(unit.x + 55, unit.y - 102).spurt(3);});
				}
				later(castTime, () => {throwFireBolt(unit, enemy);});
			}
			if (unit.id == "minami") {
				later(castTime, () => {shootTwoBolts(unit, enemy);});
			}
			if (unit.id == "mitsuzane") {
				const drawTime = info.frames.indexOf(info.drawFrame) * info.time / info.frames.length;
				let arrow;
				later(.2, () => {arrowGlints.loc(unit.x - 32, unit.y - 110).spurt(6);});     // his hand at the quiver
				later(drawTime, () => {arrow = formArrow(unit);});
				later(castTime, () => {shootArrow(arrow, enemy);});
			}
			if (unit.id == "lorelei") blastSpam(unit);
			if (unit.id == "orobas") thornbloom(unit);
		}

		// glide to a random enemy, play the attack once, glide back
		function attack(unit) {
			const a = ATTACKS[unit.id];
			const target = pluck(enemies);
			const atk = unit.atk;
			const at = f => a.frames.indexOf(f) * a.time / a.frames.length;    // when a frame comes up, in seconds
			unit.busy = true;

			// dash up to just in front of the enemy (drawn behind it)
			moveTo(unit, target.x - a.reach, target.y - 2, () => {
				sortDepth();
				atk.gotoAndStop(a.frames[0]);
				atk.vis(true);
				atk.run({
					label:"attack",
					time:a.time,
					call:() => {later(0, () => {     // next frame, outside the tween tick (see moveTo)
						// dash back home (pose flipped), then face the enemies again in the idle
						moveTo(unit, unit.home.x, unit.home.y, () => {
							atk.vis(false);
							unit.art.vis(true);
							sortDepth();
							unit.busy = false;
						});
					});}
				});
				loop(a.hits, (f, i) => {later(at(f), () => {
					hitReact(target, i == a.hits.length - 1);
					if (a.sfx && a.sfx[i]) playSfx(unit.id, a.sfx[i], target.x);
				});});
				if (a.fx) {
					// the crescent starts a beat before the swing frame so its head lands exactly on the impact
					const start = at(a.fx.swing) - .08;
					later(start, () => swingFx(unit, at(a.hits[0]) - start));
					later(at(a.fx.stab), () => stabFx(unit, target));
				}
				if (a.lunge) later(at(a.lunge.frame) - .05, () => {
					atk.animate({props:{x:a.lunge.x}, time:.08, ease:"quadOut", rewind:true, rewindWait:.15});
				});
			});
		}

		// tag mode: ZIM doesn't scale the canvas (CSS does), so test against F.mouseX / F.mouseY
		const clickable = () => units.filter(u => u.atk && u.ready && !u.busy);
		S.on("stagemousedown", () => {
			const unit = clickable().find(u => u.art.hitTestPoint(F.mouseX, F.mouseY));
			if (!unit) return;
			if (ATTACKS[unit.id].castFrame) castSpell(unit);
			else attack(unit);
		});
		S.on("stagemousemove", () => {
			const over = clickable().some(u => u.art.hitTestPoint(F.mouseX, F.mouseY));
			S.cursor = over ? "pointer" : null;    // ZIM's mouseover check applies this to the canvas
		});

		// ================= LAYER 3: FOREGROUND =================
		const foreground = new Container(W, H).loc(0, 0).noMouse();
		new Rectangle(W, 70, black).alp(.35).pos(0, 0, LEFT, BOTTOM, foreground);

		// ================= HUD ================= 
		// shape commands: f = fill, s = stroke, ss = stroke size, mt = move to, lt = line to, cp = close path
		const BLUE = "#3b82ff";
		const YELLOW = "#ffeb3b";
		const CYAN = "#22d3ee";
		const PANEL = "#0d1115";
		const BATTLE_TIME = 60;              // seconds
		const hud = new Container(W, H).loc(0, 0).noMouse();

		// a health bar: straight at the screen edge, slanted next to the timer
		function drawBar(edgeX, slantTopX, slantBottomX) {
			new Shape().f(YELLOW).s(white).ss(2)
				.mt(edgeX, 28).lt(slantTopX, 28).lt(slantBottomX, 52).lt(edgeX, 52).cp()
				.sha(YELLOW, 0, 0, 14).loc(0, 0, hud);
		}
		drawBar(40, 534, 546);               // the squad, on the left
		drawBar(W - 40, W - 534, W - 546);   // the enemies, on the right

		new Label({text:"THE ATELIER // DEPTH 1", size:18, font:"Courier New", color:white.toAlpha(.7)})
			.loc(40, 64, hud);

		// timer panel: its sides follow the slant of the bars
		new Shape().f(PANEL).s(CYAN).ss(2)
			.mt(544, 20).lt(W - 544, 20).lt(W - 592, 116).lt(592, 116).cp()
			.alp(.85).loc(0, 0, hud);
		new Label({text:"TIME", size:16, font:"Courier New", bold:true, color:CYAN, align:CENTER})
			.loc(W / 2, 28, hud);

		// holographic numbers: a pink and a blue copy stick out behind the bright one
		const hologram = new Container(W, H).loc(0, 0, hud);
		function makeNumber(color, offsetX) {
			return new Label({text:BATTLE_TIME, size:60, font:"Courier New", bold:true, color:color, align:CENTER})
				.loc(W / 2 + offsetX, 50, hologram);
		}
		const pinkNumber = makeNumber("#ff4fa3", -5).alp(.7);
		const blueNumber = makeNumber(BLUE, 5).alp(.8);
		const brightNumber = makeNumber("#c8f8ff", 0).sha(CYAN, 0, 0, 16);

		// dark lines across the numbers, then a soft flicker
		for (let i = 0; i < 15; i++) {
			new Rectangle(84, 1, PANEL).loc(W / 2 - 42, 50 + i * 4, hologram);
		}
		hologram.animate({props:{alpha:.75}, time:.9, ease:"sineInOut", rewind:true, loop:true});

		// count down once a second, starting when the doors are open
		let timeLeft = BATTLE_TIME;
		function countDown() {
			timeLeft -= 1;
			let timeText = String(timeLeft);
			if (timeLeft < 10) timeText = "0" + timeLeft;
			pinkNumber.text = timeText;
			blueNumber.text = timeText;
			brightNumber.text = timeText;
		}
		later(1.4, () => {
			timers.add(interval(1, countDown, BATTLE_TIME));   // stops at 0; in timers so Restart can stop it too
		});

		S.update();
		if (onReady) onReady();
	}
}
