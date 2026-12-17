// the depths: waves of enemies, clearing a depth and losing
import {later} from "./timers.js";
import {
	ATK_GROWTH, AUTO_ATTACK, CHECKPOINT_EVERY, DEPTHS, ENEMIES, ENEMY_INFO, HP_GROWTH, REST_HEAL
} from "./settings.js";
import {dust} from "./effects.js";
import {addHealthBar, enemies, enemySlots, placeUnit, sortDepth, units} from "./units.js";
import {slotLights, slotPetals} from "./orobas.js";
import {startAttack} from "./attacks.js";
import {addHP} from "./damage.js";
import {enemyTurn} from "./enemies.js";
import {enemyTotal, fillTotal, resetTime, showDepth, showMessage} from "./hud.js";

export let battleOn;            // true while there are enemies to fight
export let depth;
let lastEnemy;           // shots still in the air when everyone is dead fly here
export let isOver;              // true after a defeat or at a checkpoint
let firstDepth;          // the depth this battle began at
let openCheckpoint;      // onCheckpoint from main.js

export function setupFight(startDepth, onCheckpoint) {
	battleOn = false;
	depth = startDepth;
	lastEnemy = null;
	isOver = false;
	firstDepth = startDepth;
	openCheckpoint = onCheckpoint;
}

export function pickEnemy() {
	if (enemies.length == 0) return lastEnemy;
	return pluck(enemies);
}

// for Rubina: an enemy at its own spot, not one that is running (null if there is none)
export function pickStandingEnemy() {
	const standing = [];
	for (let i = 0; i < enemies.length; i++) {
		if (!enemies[i].isRunning) standing.push(enemies[i]);
	}
	if (standing.length == 0) return null;
	return pluck(standing);
}

export function killEnemy(enemy) {
	enemy.isDead = true;
	enemy.debuff = null;                                      // stops the debuff particles
	lastEnemy = enemy;
	enemies.splice(enemies.indexOf(enemy), 1);
	units.splice(units.indexOf(enemy), 1);
	dust.loc(enemy.x, enemy.y - 6).spurt(8);
	enemy.animate({props:{alpha:0}, time:.5, ease:"quadIn", call:() => {enemy.removeFrom();}});
	if (enemies.length == 0) clearStage();
}

export function startWave() {
	let kinds = DEPTHS[depth - 1];
	if (!kinds) kinds = [pluck(ENEMIES), pluck(ENEMIES), pluck(ENEMIES)];
	let waveHP = 0;
	for (let i = 0; i < kinds.length; i++) {
		const id = kinds[i];
		const art = asset("enemies/" + id + ".svg").clone().reg(64, 122);   // SVGs come from asset()
		const enemy = placeUnit(art, 175 * .9 / art.height, enemySlots[i].u, enemySlots[i].d);
		enemy.kind = id;
		enemy.hpBoost = 1 + HP_GROWTH * (depth - 1);
		enemy.maxHP = Math.round(ENEMY_INFO[id].hp * enemy.hpBoost);
		enemy.atk = ENEMY_INFO[id].atk * (1 + ATK_GROWTH * (depth - 1));
		enemy.home = {x:enemy.x, y:enemy.y};
		enemy.hp = enemy.maxHP;
		enemy.petals = slotPetals[i];
		enemy.lights = slotLights[i];
		addHealthBar(enemy, -148);
		enemies.push(enemy);
		waveHP += enemy.maxHP;

		if (depth > firstDepth) {                              // later depths: run in from the right
			const endX = enemy.x;
			enemy.x = endX + 700;
			enemy.animate({props:{x:endX}, time:.7, wait:i * .15, ease:"quadOut"});
		}
	}
	fillTotal(enemyTotal, waveHP);
	sortDepth();
}

export function startFight() {
	if (isOver) return;
	battleOn = true;
	for (let i = 0; i < enemies.length; i++) {
		const enemy = enemies[i];
		later(rand(80, 250) / 100, () => {enemyTurn(enemy);});
	}
	if (!AUTO_ATTACK) return;
	for (let i = 0; i < units.length; i++) {
		const unit = units[i];
		if (unit.isOperator) later(rand(0, 60) / 100, () => {startAttack(unit);});   // not all in the same instant
	}
}

function clearStage() {
	if (isOver) return;
	battleOn = false;
	const cleared = "DEPTH " + depth + " CLEARED";
	if (depth % CHECKPOINT_EVERY == 0) {
		isOver = true;                                        // this battle is done: main.js opens the squad screen
		later(.8, () => {showMessage(cleared, 0, "#c8f8ff");});
		later(2.6, () => {openCheckpoint(depth);});
		return;
	}
	later(.8, () => {
		if (!isOver) showMessage(cleared, 1.6, "#c8f8ff");
	});
	later(1.4, restSquad);
	later(2.8, () => {
		if (isOver) return;
		depth += 1;
		showDepth(depth);
		resetTime();
		startWave();
	});
	later(4, startFight);
}

// everyone still standing gets some HP back between two depths
function restSquad() {
	for (let i = 0; i < units.length; i++) {
		if (units[i].isOperator) addHP(units[i], units[i].maxHP * REST_HEAL);
	}
}

export function lose(text) {
	if (isOver) return;
	isOver = true;
	battleOn = false;
	later(.8, () => {showMessage(text, 0, "#ff5a5a");});
}
