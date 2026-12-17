// Minami: two bolts, green heals an ally and red harms an enemy
import {
	HEAL_GREEN, drawFlame, flyTo, fx, healTrail, holder, knockBack, lightBall, lightRing,
	makeTrail, twinkle
} from "./effects.js";
import {units} from "./units.js";
import {giveHP, hurtEnemy} from "./damage.js";

const HARM_RED = "#ff2d4a";

let healSparks, harmSparks, harmTrail;

export function setupMinami() {
	// green light and plus signs, floating up
	healSparks = new Emitter({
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
	harmSparks = new Emitter({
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

	harmTrail = makeTrail(HARM_RED);
}

// a medical plus sign
function plusSign(size, color) {
	const thickness = size * .6;
	const plus = new Shape().f(color)
		.dr(-size, -thickness / 2, size * 2, thickness)
		.dr(-thickness / 2, -size, thickness, size * 2);
	return holder(plus, size);
}

function shootBolt(start, middle, end, time, color, trail, onHit) {
	const bolt = new Container(1, 1).loc(start.x, start.y, fx).sha(color, 0, 0, 24);
	drawFlame(bolt, 60, 12, color);
	drawFlame(bolt, 44, 5, white);
	flyTo(bolt, start, middle, end, time, trail, onHit);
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

// the ally with the lowest share of HP left, himself included
// anyone dashing is skipped, as the bolt would miss them
function pickWeakestAlly(healer) {
	let weakest = healer;
	for (let i = 0; i < units.length; i++) {
		const unit = units[i];
		const isDashing = unit.dash && unit.dash.visible;
		if (!unit.isOperator || !unit.ready || unit.hp <= 0 || isDashing) continue;
		if (unit.hp / unit.maxHP < weakest.hp / weakest.maxHP) weakest = unit;
	}
	return weakest;
}

// both bolts leave the crossbow at the same time
export function shootTwoBolts(unit, enemy) {
	const ally = pickWeakestAlly(unit);
	const start = {x:unit.x + 74, y:unit.y - 98};

	// red: straight at the enemy
	const enemyPoint = {x:enemy.x, y:enemy.y - 70, target:enemy};
	const halfway = {x:(start.x + enemyPoint.x) / 2, y:(start.y + enemyPoint.y) / 2};
	shootBolt(start, halfway, enemyPoint, .28, HARM_RED, harmTrail, () => {
		harmEnemy(enemy);
		hurtEnemy(unit, enemy, 0);
	});

	// green: up and over, then down onto the ally (who may be behind him)
	const allyPoint = {x:ally.x, y:ally.y - 70};
	const above = {x:start.x + 60, y:Math.min(start.y, allyPoint.y) - 230};
	shootBolt(start, above, allyPoint, .6, HEAL_GREEN, healTrail, () => {
		healAlly(ally);
		giveHP(unit, ally);
	});
}
