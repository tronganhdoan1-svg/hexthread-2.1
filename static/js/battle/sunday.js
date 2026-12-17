// Sunday: fire bolt
import {drawFlame, flyTo, fx, knockBack, twinkle} from "./effects.js";
import {hurtEnemy} from "./damage.js";

const FIRE_RED = "#ff5a1f";
const FIRE_ORANGE = "#ff9d2e";
const FIRE_YELLOW = "#ffe39a";
const BOLT_SPEED = 1000;             // pixels per second

export let bookSparks, fireTrail, fireBurst;

export function setupSunday() {
	// sparks that float up out of the grimoire while he prepares the spell
	bookSparks = new Emitter({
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
	fireTrail = new Emitter({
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
	fireBurst = new Emitter({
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
}

// a soft ball of fire: bright in the middle, see-through at the edge
function fireBall(radius) {
	const glow = new RadialColor([FIRE_YELLOW, FIRE_ORANGE, FIRE_RED, "rgba(255,90,31,0)"], [0, .25, .5, 1], 0, 0, 0, 0, 0, radius);
	return new Circle(radius, glow);
}

function burnEnemy(enemy) {
	const hitY = enemy.y - 70;
	fireBurst.loc(enemy.x, hitY).spurt(30);
	new Circle(50, clear, FIRE_YELLOW, 5).loc(enemy.x, hitY, fx).ble("lighter").sca(.3)
		.animate({props:{scale:1.6, alpha:0}, time:.4, ease:"quadOut", call:ring => {ring.removeFrom();}});
	knockBack(enemy, true);
}

// the bolt flies from Sunday's open hand to the enemy
export function throwFireBolt(unit, enemy) {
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
	const start = {x:startX, y:startY};
	const end = {x:enemy.x, y:enemy.y - 70, target:enemy};
	const middle = {x:(startX + end.x) / 2, y:(startY + end.y) / 2};
	flyTo(bolt, start, middle, end, distance / BOLT_SPEED, fireTrail, () => {
		burnEnemy(enemy);
		hurtEnemy(unit, enemy, 0);
	});
}
