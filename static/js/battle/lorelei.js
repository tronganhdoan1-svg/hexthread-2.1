// Lorelei: eldritch blasts
import {later} from "./timers.js";
import {ATTACKS} from "./settings.js";
import {VIOLET, flyTo, fx, knockBack, lightBall, lightRing, makeTrail, twinkle} from "./effects.js";
import {hurtEnemy} from "./damage.js";
import {pickEnemy} from "./fight.js";

const TEAL = "#2ee6d6";
const VOID = "#1a0b2e";

let voidSparks, voidTrail;

export function setupLorelei() {
	// violet light and teal splinters
	voidSparks = new Emitter({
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

	voidTrail = makeTrail(VIOLET);
}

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
function shootOrb(unit, orb, enemy, time, big) {
	const start = {x:orb.x, y:orb.y};
	const end = {x:enemy.x, y:enemy.y - 70, target:enemy};
	const middle = {x:(start.x + end.x) / 2, y:(start.y + end.y) / 2 + rand(-90, 90)};
	flyTo(orb, start, middle, end, time, voidTrail, () => {
		voidHit(enemy, big);
		hurtEnemy(unit, enemy, big ? 1 : 0);
	});
}

export function blastSpam(unit) {
	const info = ATTACKS[unit.id];
	const frameTime = unit.attackTime / info.frames.length;

	// small blasts: one every time a hand is stretched out, each at a random enemy
	for (let i = 1; i < info.frames.length; i++) {
		const isBlast = info.blastFrames.includes(info.frames[i]);
		const isNewFrame = info.frames[i] != info.frames[i - 1];
		if (isBlast && isNewFrame) {
			later(i * frameTime, () => {
				const orb = makeOrb(unit.x + 72, unit.y - 85, .7);
				shootOrb(unit, orb, pickEnemy(), .28, false);
			});
		}
	}

	// the big finish: an orb grows between both hands, then flies
	let bigOrb;
	later(info.frames.indexOf(info.chargeFrame) * frameTime, () => {
		bigOrb = makeOrb(unit.x + 62, unit.y - 75, .2);
		bigOrb.animate({props:{scale:1.7}, time:.34 / unit.speed, ease:"quadIn"});
	});
	later(info.frames.indexOf(info.castFrame) * frameTime, () => {
		shootOrb(unit, bigOrb, pickEnemy(), .35, true);
	});
}
