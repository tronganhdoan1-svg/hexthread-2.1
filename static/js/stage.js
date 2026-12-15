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
	lorelei:{eye:.38, feetX:.55, size:.95}
};

const ENEMIES = ["grunt", "brute", "drone"];

export function startStage(squad, onReady) {

	const assets = [
		...squad.map(id => "sheets/" + id + ".png"),        // calibrated idle sheets: 4 x 4 equal cells
		...squad.filter(id => ENTRY[id]).map(id => "entry/" + id + ".png"),   // entrance poses
		...ENEMIES.map(id => "enemies/" + id + ".svg")
	];

	// "battle" = fit the canvas inside that div instead of the whole page
	return new Frame("battle", 1280, 720, "#0b0c10", null, ready, assets, "assets/sprites/");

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
		function enterStage(unit, id, i) {
			const e = ENTRY[id];
			const pose = new Pic("entry/" + id + ".png");
			pose.reg(pose.width * e.feetX, pose.height);                            // feet
			const poseScale = EYE_TO_FEET * (HEIGHTS[id] / 178) / (pose.height * (1 - e.eye)) * (e.size || 1);   // same size as the idle
			pose.sca(poseScale).loc(0, 0, unit);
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
			if (ENTRY[id]) enterStage(unit, id, i);
		});
		loop(ENEMIES, (id, i) => {
			const art = asset("enemies/" + id + ".svg").clone().reg(64, 122);   // SVGs come from asset()
			placeUnit(art, 175 * .9 / art.height, enemySlots[i].u, enemySlots[i].d);
		});

		// depth sorting: closer units draw on top
		units.sort((a, b) => a.y - b.y);
		loop(units, unit => {unit.top();});

		// ================= LAYER 3: FOREGROUND =================
		const foreground = new Container(W, H).loc(0, 0).noMouse();
		new Rectangle(W, 70, black).alp(.35).pos(0, 0, LEFT, BOTTOM, foreground);

		// ================= HUD =================
		new Label({text:"THE ATELIER // DEPTH 1", size:18, font:"Courier New", color:white.toAlpha(.7)})
			.pos(30, 24);

		S.update();
		if (onReady) onReady();
	}
}
