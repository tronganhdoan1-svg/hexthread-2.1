// Rubina: dashes to an enemy, then whack and stab
import {later} from "./timers.js";
import {ATTACKS, sfxFile} from "./settings.js";
import {CRIMSON, GLOW, GOLD, GOLD_LIGHT, ROSE, fx, holder, knockBack, petal, slash} from "./effects.js";
import {moveTo, sortDepth} from "./units.js";
import {waitForNextAttack} from "./attacks.js";
import {hurtEnemy} from "./damage.js";

let shards, embers, petals, hearts;

const heart = (size, color) => holder(new Shape().f(color)
	.mt(0, size * .5).bt(-size * .65, size * .05, -size * .55, -size * .5, 0, -size * .2)
	.bt(size * .55, -size * .5, size * .65, size * .05, 0, size * .5).cp(), size);

export function setupRubina() {
	// glass-like triangle shards that burst out where a blow lands
	shards = new Emitter({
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
	embers = new Emitter({
		obj:[new Rectangle(18, 2, GOLD), new Rectangle(12, 2, GOLD_LIGHT)],
		angle:{min:0, max:360},
		force:{min:3, max:9},
		gravity:1,
		life:.55,
		random:{rotation:{min:0, max:360}},
		startPaused:true
	}).loc(0, 0, fx);
	embers.particles.ble("lighter");

	// rose petals scattered by every hit: they flutter out and drift down (solid colour, not glowing)
	petals = new Emitter({
		obj:[petal(9, CRIMSON), petal(7, "#8f0e26"), petal(8, "#e0344f"), petal(6, ROSE)],
		angle:{min:-180, max:0},
		force:{min:2, max:6},
		gravity:1.4,
		life:1.3,
		random:{rotation:{min:0, max:360}, scale:{min:.8, max:1.4}},
		startPaused:true
	}).loc(0, 0, fx);

	// little hearts, like her jewels, floating up after the finishing stab
	hearts = new Emitter({
		obj:[heart(16, CRIMSON), heart(12, "#e0344f"), heart(13, GOLD)],
		angle:{min:-125, max:-55},
		force:{min:1.5, max:3.5},
		gravity:.3,
		life:1.2,
		random:{rotation:{min:-20, max:20}, scale:{min:.8, max:1.3}},
		startPaused:true
	}).loc(0, 0, fx);
}

// glide to a random enemy, play the attack once, glide back
export function attack(unit, target) {
	const a = ATTACKS[unit.id];
	target.isHeld = true;                                  // it can't run off while she attacks it
	const atk = unit.atk;
	const at = f => a.frames.indexOf(f) * unit.attackTime / a.frames.length;    // when a frame comes up, in seconds
	unit.busy = true;

	// dash up to just in front of the enemy (drawn behind it)
	moveTo(unit, target.x - a.reach, target.y - 2, () => {
		sortDepth();
		atk.gotoAndStop(a.frames[0]);
		atk.vis(true);
		atk.run({
			label:"attack",
			time:unit.attackTime,
			call:() => {later(0, () => {     // next frame, outside the tween tick (see moveTo)
				target.isHeld = false;
				// dash back home (pose flipped), then face the enemies again in the idle
				moveTo(unit, unit.home.x, unit.home.y, () => {
					atk.vis(false);
					unit.art.vis(true);
					sortDepth();
					waitForNextAttack(unit);
				});
			});}
		});
		loop(a.hits, (f, i) => {later(at(f), () => {
			hitReact(target, i == a.hits.length - 1);
			hurtEnemy(unit, target, i);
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

// hit sounds, panned to where the enemy stands
function playSfx(id, name, x) {
	const pan = constrain(x / W * 2 - 1, -1, 1);
	asset(sfxFile(id, name)).play({pan:pan});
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
