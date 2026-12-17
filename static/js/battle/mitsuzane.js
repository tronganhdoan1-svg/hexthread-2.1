// Mitsuzane: arrow of light
import {later} from "./timers.js";
import {flyTo, fx, knockBack, lightBall, lightRing, makeTrail, twinkle} from "./effects.js";
import {hurtEnemy} from "./damage.js";

const ARROW_ORANGE = "#ff8a3d";
const ARROW_PALE = "#fff1e0";

export let arrowSparks, arrowGlints, arrowTrail;

export function setupMitsuzane() {
	// thin, sharp sparks
	arrowSparks = new Emitter({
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
	arrowGlints = new Emitter({
		obj:[twinkle(7, ARROW_PALE), twinkle(5, ARROW_ORANGE), lightBall(8, ARROW_ORANGE)],
		angle:{min:0, max:360},
		force:{min:.3, max:1.5},
		gravity:0,
		life:.4,
		shrink:true,
		startPaused:true
	}).loc(0, 0, fx);
	arrowGlints.particles.ble("lighter");

	arrowTrail = makeTrail(ARROW_ORANGE);
}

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
export function formArrow(unit) {
	const tipX = unit.x + 88;
	const tipY = unit.y - 95;
	const arrow = makeArrow().loc(tipX, tipY).alp(0).sca(.2, 1);
	arrow.animate({props:{alpha:1, scaleX:1}, time:.25 / unit.speed, ease:"quadOut"});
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
export function shootArrow(unit, arrow, enemy) {
	const start = {x:arrow.x, y:arrow.y};
	const end = {x:enemy.x, y:enemy.y - 70, target:enemy};
	const middle = {x:start.x + (end.x - start.x) * .4, y:start.y};
	flyTo(arrow, start, middle, end, .24, arrowTrail, () => {
		pierceEnemy(enemy);
		hurtEnemy(unit, enemy, 0);
	});
}
