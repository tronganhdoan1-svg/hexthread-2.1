// what the enemies do on their turn
import {later} from "./timers.js";
import {ENEMY_INFO} from "./settings.js";
import {
	ENEMY_RED, HEAL_GREEN, VIOLET, crackFloor, dust, flyTo, fx, healTrail, lightBall, lightRing,
	makeTrail, shakeScreen, showNumber, slash
} from "./effects.js";
import {enemies, sortDepth, units} from "./units.js";
import {hurtOperator} from "./damage.js";
import {battleOn} from "./fight.js";
import {changeTotal, enemyTotal} from "./hud.js";

const ENEMY_RUN_SPEED = 900;     // pixels per second

let orbTrail;

export function setupEnemies() {
	orbTrail = makeTrail(ENEMY_RED);
}

// a random operator who is standing at their own spot (null if there is nobody)
function pickOperator() {
	const targets = [];
	for (let i = 0; i < units.length; i++) {
		const unit = units[i];
		if (unit.isOperator && unit.ready && unit.hp > 0 && unit.x == unit.home.x) targets.push(unit);
	}
	if (targets.length == 0) return null;
	return pluck(targets);
}

// one attack, then the same again after a rest, until the enemy dies or the battle ends
export function enemyTurn(enemy) {
	if (!battleOn || enemy.isDead) return;
	const info = ENEMY_INFO[enemy.kind];
	const target = pickOperator();
	const isStuck = info.melee && enemy.isHeld;              // Rubina is hitting it
	if (target == null || isStuck) {                         // nobody to hit right now: try again soon
		later(.4, () => {enemyTurn(enemy);});
		return;
	}
	if (info.melee) {
		meleeAttack(enemy, target);                           // rests after running back
		return;
	}
	if (enemy.kind == "brute") slamFloor(enemy, target);
	if (enemy.kind == "drone") shootLaser(enemy, target);
	if (enemy.kind == "hexer") curseSquad(enemy);
	if (enemy.kind == "mender") healOrShoot(enemy, target);
	restEnemy(enemy);
}

function restEnemy(enemy) {
	later(ENEMY_INFO[enemy.kind].wait * rand(90, 110) / 100, () => {enemyTurn(enemy);});
}

// run to x, y: turned that way and leaning forward
function runEnemy(enemy, x, y, done) {
	const distanceX = x - enemy.x;
	const distanceY = y - enemy.y;
	const distance = Math.sqrt(distanceX * distanceX + distanceY * distanceY);
	let side = 1;                                            // 1 = facing left, the way they are drawn
	if (distanceX > 0) side = -1;
	enemy.art.scaleX = Math.abs(enemy.art.scaleX) * side;
	enemy.art.rotation = -10 * side;
	dust.loc(enemy.x, enemy.y - 6).spurt(4);
	enemy.animate({
		props:{x:x, y:y},
		time:Math.max(.25, distance / ENEMY_RUN_SPEED),
		ease:"quadOut",
		call:() => {
			if (enemy.isDead) return;
			enemy.art.rotation = 0;
			sortDepth();
			later(0, done);                                   // next frame, outside the tween tick (see moveTo)
		}
	});
}

// grunt, hound and reaper: run up, hit, run back
function meleeAttack(enemy, target) {
	const info = ENEMY_INFO[enemy.kind];
	enemy.isRunning = true;
	runEnemy(enemy, target.home.x + 80, target.home.y + 2, () => {
		for (let i = 0; i < info.hits; i++) {
			later(.15 + i * .22, () => {strike(enemy, target);});
		}
		later(.5 + info.hits * .2, () => {
			if (enemy.isDead) return;
			runEnemy(enemy, enemy.home.x, enemy.home.y, () => {
				enemy.art.scaleX = Math.abs(enemy.art.scaleX);   // face the squad again
				enemy.isRunning = false;
				restEnemy(enemy);
			});
		});
	});
}

// one melee blow: a red slash from the top right to the bottom left
function strike(enemy, target) {
	if (enemy.isDead) return;
	let size = 100;
	if (enemy.kind == "hound") size = 60;
	if (enemy.kind == "reaper") size = 135;
	enemy.art.animate({props:{rotation:-14}, time:.08, rewind:true, rewindTime:.14, ease:"quadOut"});
	slash({x:target.home.x + 30, y:target.home.y - 75, R:size, from:-50, to:-215, thick:size * .35, time:.1, color:ENEMY_RED, edge:null});
	later(.1, () => {
		const taken = hurtOperator(enemy, target);
		if (enemy.kind == "reaper" && taken > 0) healEnemy(enemy, taken);
	});
}

// mender and reaper
function healEnemy(enemy, amount) {
	if (enemy.isDead) return;
	const healing = Math.min(Math.round(amount), enemy.maxHP - enemy.hp);   // not above full HP
	if (healing == 0) return;
	enemy.hp += healing;
	enemy.healthFill.scaleX = enemy.hp / enemy.maxHP;
	showNumber(enemy, "+" + healing, HEAL_GREEN, 30);
	changeTotal(enemyTotal, healing);
}

// hexer: a curse under everyone's feet, one after the other
function curseSquad(enemy) {
	const glow = lightBall(40, VIOLET).loc(enemy.x - 58, enemy.y - 115, fx).ble("lighter").sca(.2);
	glow.animate({props:{scale:1.3}, time:.5, ease:"quadIn"});
	later(.55, () => {
		glow.removeFrom();
		if (enemy.isDead) return;
		const targets = [];
		for (let i = 0; i < units.length; i++) {
			if (units[i].isOperator) targets.push(units[i]);
		}
		for (let i = 0; i < targets.length; i++) {
			later(i * .12, () => {
				lightRing(targets[i].x, targets[i].y, VIOLET, true);
				hurtOperator(enemy, targets[i]);
			});
		}
	});
}

// mender: heals the enemy that needs it most. If nobody does, it shoots an orb instead
function healOrShoot(enemy, target) {
	let wounded = null;
	for (let i = 0; i < enemies.length; i++) {
		const other = enemies[i];
		if (other == enemy || other.hp == other.maxHP) continue;
		if (wounded == null || other.hp / other.maxHP < wounded.hp / wounded.maxHP) wounded = other;
	}
	const start = {x:enemy.x - 53, y:enemy.y - 112};          // its lantern
	if (wounded) {
		const orb = lightBall(26, HEAL_GREEN).loc(start.x, start.y, fx).ble("lighter");
		const end = {x:wounded.x, y:wounded.y - 70, target:wounded};
		const middle = {x:(start.x + end.x) / 2, y:Math.min(start.y, end.y) - 90};
		flyTo(orb, start, middle, end, .5, healTrail, () => {
			if (wounded.isDead) return;
			lightRing(wounded.x, wounded.y, HEAL_GREEN, true);
			healEnemy(wounded, ENEMY_INFO.mender.heal * enemy.hpBoost);
		});
	} else {
		const orb = lightBall(22, ENEMY_RED).loc(start.x, start.y, fx).ble("lighter");
		const end = {x:target.x, y:target.y - 70};
		const middle = {x:(start.x + end.x) / 2, y:(start.y + end.y) / 2 - 60};
		flyTo(orb, start, middle, end, .45, orbTrail, () => {hurtOperator(enemy, target);});
	}
}

// brute: jumps and lands so hard that the floor cracks all the way to the operator
function slamFloor(enemy, target) {
	enemy.art.animate({props:{y:-45}, time:.28, rewind:true, rewindTime:.14, ease:"quadOut"});
	later(.44, () => {
		if (enemy.isDead) return;
		dust.loc(enemy.x, enemy.y - 4).spurt(8);
		lightRing(enemy.x, enemy.y, ENEMY_RED, true);
		shakeScreen(8);
		crackFloor(enemy.x, enemy.y, target, .25, ENEMY_RED);
		later(.25, () => {
			lightRing(target.x, target.y, ENEMY_RED, true);
			hurtOperator(enemy, target);
		});
	});
}

// drone: its eye glows, then a laser
function shootLaser(enemy, target) {
	const eyeX = enemy.x - 5;
	const eyeY = enemy.y - 78;
	const glow = lightBall(34, ENEMY_RED).loc(eyeX, eyeY, fx).ble("lighter").sca(.2);
	glow.animate({props:{scale:1.2}, time:.4, ease:"quadIn"});
	later(.42, () => {
		glow.removeFrom();
		if (enemy.isDead) return;
		const laser = new Shape().loc(0, 0, fx).sha(ENEMY_RED, 0, 0, 18);
		laser.s(ENEMY_RED).ss(8).mt(eyeX, eyeY).lt(target.x, target.y - 75);
		laser.s(white).ss(3).mt(eyeX, eyeY).lt(target.x, target.y - 75);
		laser.animate({props:{alpha:0}, time:.25, ease:"quadIn", call:() => {laser.removeFrom();}});
		hurtOperator(enemy, target);
	});
}
