// the floor, the city and the beach
import {BEACH_DEPTH} from "./settings.js";

export let battlefield;       // the floor and everyone on it
export let placeName;         // shown in the top left corner
export let dustColor;

// the floor's corners, the line where it meets the background, and the colour of the city
let BL, BR, FL, FR, HORIZON, ACCENT, background;

export function setupScenery(startDepth) {
	// the floor's four corners: move them to change the camera angle
	// the floor is wider than the screen on both sides, so it reads as a tiled floor running off-frame
	BL = {x:-120, y:300};        // back left (off-screen)
	BR = {x:W + 120, y:300};     // back right (off-screen)
	FL = {x:-520, y:H};          // front left (further off-screen = perspective)
	FR = {x:W + 520, y:H};       // front right

	HORIZON = Math.max(BL.y, BR.y);
	ACCENT = purple;

	const isBeach = startDepth >= BEACH_DEPTH;
	placeName = "THE ATELIER";
	dustColor = "#3a4058";
	if (isBeach) {
		placeName = "THE SHORE";
		dustColor = "#d9b48f";                                  // sand
	}

	// ================= LAYER 1: BACKGROUND =================
	background = new Container(W, H).loc(0, 0);
	if (isBeach) drawBeachSky();
	else drawCitySky();

	// ================= LAYER 2: BATTLEFIELD =================
	battlefield = new Container(W, H).loc(0, 0);
	if (isBeach) drawBeachFloor();
	else drawCityFloor();
}

const lerp = (a, b, t) => a + (b - a) * t;
const persp = d => Math.pow(d, 1.5);              // rows bunch up toward the back

// u = across the floor (0 left, 1 right), d = depth (0 back, 1 front) -> a point on screen
export function floorPoint(u, d) {
	const t = persp(d);
	const back  = {x:lerp(BL.x, BR.x, u), y:lerp(BL.y, BR.y, u)};
	const front = {x:lerp(FL.x, FR.x, u), y:lerp(FL.y, FR.y, u)};
	return {x:lerp(back.x, front.x, t), y:lerp(back.y, front.y, t)};
}

// ---------- the city (first depths) ----------
function drawCitySky() {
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
}

function drawCityFloor() {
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
}

// ---------- the beach (from BEACH_DEPTH on) ----------
function drawBeachSky() {
	const SEA_TOP = 215;
	const skyColor = new GradientColor(["#2a1f4f", "#8a3f73", "#f08a5d"], [0, .55, 1], 0, 0, 0, SEA_TOP);
	new Rectangle(W, SEA_TOP, skyColor).loc(0, 0, background);

	// the setting sun: its lower half is behind the sea
	new Circle(150, "#ffb26b").alp(.25).loc(W / 2, SEA_TOP, background)
		.animate({props:{scale:1.15}, time:3, ease:"sineInOut", rewind:true, loop:true});
	new Circle(75, "#ffd9a0").loc(W / 2, SEA_TOP, background);

	// clouds drifting slowly to the right
	loop(6, i => {
		const cloud = new Container(1, 1).alp(.35).loc(i * 240, rand(95, 165), background);
		new Circle(60, "#ffb3a0").sca(1.6, .16).loc(0, 0, cloud);
		new Circle(40, "#ffb3a0").sca(1.4, .2).loc(45, -8, cloud);
		cloud.animate({props:{x:cloud.x + 90}, time:rand(14, 22), ease:"sineInOut", rewind:true, loop:true});
	});

	const seaColor = new GradientColor(["#c9677a", "#5b4a86", "#2f5c86"], [0, .35, 1], 0, 0, 0, HORIZON - SEA_TOP);
	new Rectangle(W, HORIZON - SEA_TOP, seaColor).loc(0, SEA_TOP, background);

	// sunlight glittering on the water, most of it under the sun
	loop(36, i => {
		const y = rand(SEA_TOP + 4, HORIZON - 8);
		let x = rand(0, W);
		if (i < 20) x = rand(W / 2 - 80, W / 2 + 80);
		new Rectangle(rand(20, 60), 2, "#ffe3b8")
			.alp(.1)
			.loc(x, y, background)
			.animate({props:{alpha:.8}, time:rand(.6, 1.6), wait:rand(0, 1.5), ease:"sineInOut", rewind:true, loop:true});
	});
}

function drawBeachFloor() {
	const sandColor = new GradientColor(["#6b4f58", "#94705f", "#a98467"], [0, .4, 1], 0, 0, 0, H - HORIZON);
	new Rectangle(W, H - HORIZON, sandColor).loc(0, HORIZON, battlefield);

	// little ripples in the sand: longer and thicker toward the front
	const ripples = new Shape().loc(0, 0, battlefield);
	loop(70, () => {
		const spot = floorPoint(rand(0, 100) / 100, rand(12, 100) / 100);
		const length = (spot.y - BL.y) * .15 + 15;
		ripples.s(black.toAlpha(.12)).ss(2);
		ripples.mt(spot.x, spot.y).qt(spot.x + length / 2, spot.y - 6, spot.x + length, spot.y);
	});

	// shells and starfish
	loop(8, i => {
		const spot = floorPoint(rand(15, 85) / 100, rand(30, 100) / 100);
		if (i < 3) new Poly(11, 5, .5, "#e0705a").sca(1, .5).loc(spot.x, spot.y, battlefield);
		else new Circle(5, "#f3dcc4").sca(1, .6).loc(spot.x, spot.y, battlefield);
	});

	// two waves washing up the sand and pulling back, one after the other
	addWave("#3f6f95", 26, 3.4, 0);
	addWave("#2f5c86", 14, 2.6, .8);

	addPalm(70, 345, 60, 1);
	addPalm(W - 60, 340, -70, 1.05);
	addPalm(W - 170, 322, 30, .7);
}

// water with a wavy, foamy edge. reach = how far it runs up the sand
function addWave(color, reach, time, wait) {
	const wave = new Container(1, 1).loc(0, -6, battlefield);
	const water = new Shape().f(color).loc(0, 0, wave);
	const foam = new Shape().s(white.toAlpha(.75)).ss(4).loc(0, 0, wave);
	drawWaveEdge(water);
	water.lt(W + 80, HORIZON - 30).lt(-60, HORIZON - 30);      // up behind the edge, so no sand shows there
	drawWaveEdge(foam);
	wave.animate({props:{y:reach}, time:time, wait:wait, ease:"sineInOut", rewind:true, loop:true});
}

function drawWaveEdge(shape) {
	shape.mt(-60, HORIZON + 4);
	for (let x = -60; x < W + 60; x += 100) {
		shape.qt(x + 25, HORIZON + 12, x + 50, HORIZON + 4);
		shape.qt(x + 75, HORIZON - 4, x + 100, HORIZON + 4);
	}
}

// a dark palm tree. lean = how far the top is from the foot, in pixels
function addPalm(x, y, lean, size) {
	const DARK = "#1d1428";
	const palm = new Container(1, 1).sca(size).loc(x, y, battlefield);
	new Shape().s(DARK).ss(15, "round").mt(0, 0).qt(0, -120, lean, -220).loc(0, 0, palm);
	const leaves = new Container(1, 1).loc(lean, -220, palm);
	const tips = [{x:-125, y:25}, {x:-110, y:-30}, {x:-50, y:-65}, {x:50, y:-65}, {x:110, y:-30}, {x:125, y:25}, {x:-70, y:75}, {x:70, y:75}];
	for (let i = 0; i < tips.length; i++) {
		const tip = tips[i];
		new Shape().f(DARK)
			.mt(0, 0)
			.qt(tip.x * .5, tip.y - 55, tip.x, tip.y)
			.qt(tip.x * .5, tip.y - 15, 0, 0)
			.loc(0, 0, leaves);
	}
	new Circle(9, DARK).loc(-8, 8, leaves);                 // coconuts
	new Circle(9, DARK).loc(9, 10, leaves);
	leaves.rotation = -3;
	leaves.animate({props:{rotation:4}, time:rand(2, 3), ease:"sineInOut", rewind:true, loop:true});   // wind
}
