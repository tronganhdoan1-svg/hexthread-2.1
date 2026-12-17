// drawings and particles that more than one character uses
import {later} from "./timers.js";
import {battlefield, dustColor} from "./scenery.js";
import {sortDepth} from "./units.js";

export let fx;                // everything that flies or glows, drawn above the units
export let dust, glints, healTrail, hurtSparks;

// Rubina's palette: crimson like her gown, pale rose cores, gold like her tiara and heart jewels
export const CRIMSON = "#b8122f";
export const ROSE = "#ffc2cc";
export const GLOW = "#ff1f45";
export const GOLD = "#f2c14e";
export const GOLD_LIGHT = "#ffe39a";

export const HEAL_GREEN = "#3dff8f";
export const VIOLET = "#9b5cff";
export const ENEMY_RED = "#ff3048";

export function setupEffects() {
	isShaking = false;

	// dust kicked up when someone skids to a stop
	dust = new Emitter({
		obj:new Circle({min:4, max:9}, dustColor),
		angle:{min:150, max:210},
		force:{min:1, max:3},
		gravity:0,
		life:.5,
		startPaused:true
	}).loc(0, 0, battlefield);

	// drawn above the units; sparkly particles use "lighter" blending so they glow on the dark stage,
	// the crimson slashes and petals use normal blending so they stay deep red
	fx = new Container(W, H).loc(0, 0).noMouse();

	// small triangles and gold twinkles shed by a slash as it sweeps: they drift and fade around the arc
	glints = new Emitter({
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

	healTrail = makeTrail(HEAL_GREEN);

	// red sparks when an operator is hit
	hurtSparks = new Emitter({
		obj:[lightBall(22, ENEMY_RED), lightBall(12, ENEMY_RED), twinkle(9, "#ffd0d6")],
		angle:{min:120, max:240},                           // away from the enemies
		force:{min:2, max:7},
		gravity:0,
		life:.45,
		shrink:true,
		startPaused:true
	}).loc(0, 0, fx);
	hurtSparks.particles.ble("lighter");
}

// small shapes for the particles, drawn around their centre
// each Shape sits in a Container: Emitter's fade expects a particle with a parent like Circle/Triangle have
export const holder = (shape, size) => {
	const box = new Container(-size, -size, size * 2, size * 2);
	shape.addTo(box);
	return box;
};
export const petal = (size, color) => holder(new Shape().f(color)
	.mt(0, -size).qt(size * .75, -size * .1, 0, size).qt(-size * .75, -size * .1, 0, -size).cp(), size);

export const twinkle = (size, color) => new Poly(size, 4, .75, color);   // four-point sparkle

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
export function slash({x, y, R, from, to, thick, time, color = CRIMSON, core = ROSE, glow = GLOW, edge = GOLD, shed}) {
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

// an enemy who is still recoiling isn't pushed again, or quick hits would add up and move it for good
let isShaking = false;
export function knockBack(enemy, heavy) {
	const art = enemy.art;
	if (enemy.isDead) return;
	if (!enemy.isHit) {
		enemy.isHit = true;
		art.animate({props:{x:heavy ? 16 : 10}, time:.06, rewind:true, rewindTime:.18, ease:"quadOut"});   // knocked back
		art.animate({props:{alpha:.35}, time:.05, rewind:true, loopCount:2});                                  // flash
		later(.3, () => {enemy.isHit = false;});
	}
	shakeScreen(heavy ? 6 : 3);
}

export function shakeScreen(distance) {
	if (isShaking) return;
	isShaking = true;
	battlefield.animate({props:{x:distance}, time:.04, rewind:true, loopCount:2});
	later(.25, () => {isShaking = false;});
}

// one flame shape pointing right: round at the front, pointed at the back
export function drawFlame(bolt, length, height, color) {
	new Shape().f(color)
		.mt(-length, 0).qt(0, -height, height, 0).qt(0, height, -length, 0).cp()
		.loc(0, 0, bolt);
}

// a soft ball of light: white in the middle, see-through at the edge
export function lightBall(radius, color) {
	const glow = new RadialColor([white, color, color.toAlpha(0)], [0, .35, 1], 0, 0, 0, 0, 0, radius);
	return new Circle(radius, glow);
}

// small lights left behind by the flying bolts
export function makeTrail(color) {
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

// a bolt or arrow flies from start to end, bending toward the middle point on the way
// progress goes from 0 (at the start) to 1 (at the target)
// end.target (if there is one) = the enemy to follow, as some of them run around
export function flyTo(bolt, start, middle, end, time, trail, onHit) {
	bolt.rot(Math.atan2(middle.y - start.y, middle.x - start.x) * 180 / Math.PI);
	bolt.progress = 0;
	bolt.on("animation", () => {
		if (end.target) {
			end.x = end.target.x;
			end.y = end.target.y - 70;
		}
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
export function lightRing(x, y, color, flat) {
	let height = 1.6;
	if (flat) height = .45;
	new Circle(50, clear, color, 5).loc(x, y, fx).ble("lighter").sca(.3, height * .2)
		.animate({props:{scaleX:1.6, scaleY:height, alpha:0}, time:.5, ease:"quadOut", call:ring => {ring.removeFrom();}});
}

// a glowing crack that runs along the floor to an enemy (or, from a brute, to an operator)
export function crackFloor(startX, startY, enemy, time, color) {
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
	const crack = new Shape().loc(0, 0, battlefield).sha(color, 0, 0, 14);
	sortDepth();                                          // puts everyone back on top of the crack
	crack.progress = 0;
	crack.on("animation", () => {
		const lastPoint = Math.round(crack.progress * steps);
		crack.c().s(color).ss(4).mt(points[0].x, points[0].y);
		for (let i = 1; i <= lastPoint; i++) {
			crack.lt(points[i].x, points[i].y);
		}
	});
	crack.animate({props:{progress:1}, time:time, ease:"linear", events:true});
	later(time + .3, () => {
		crack.animate({props:{alpha:0}, time:.5, call:() => {crack.removeFrom();}});
	});
}

// a number that jumps out of someone
export function showNumber(unit, text, color, size) {
	const number = new Label({text:text, size:size, font:"Courier New", bold:true, color:color, align:CENTER})
		.loc(unit.x + rand(-30, 30), unit.y - 110, fx).sha(black, 2, 2, 4);
	number.animate({props:{y:number.y - 50, alpha:0}, time:.9, ease:"quadIn", call:() => {number.removeFrom();}});
}
