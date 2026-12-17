// losing and getting HP
import {later} from "./timers.js";
import {ATTACKS, BLOCK_PER_DEF, HEAL_POWER, MAX_BLOCK, WEAK_BONUS} from "./settings.js";
import {GOLD, HEAL_GREEN, dust, hurtSparks, lightRing, showNumber} from "./effects.js";
import {units} from "./units.js";
import {DEBUFF_PURPLE} from "./orobas.js";
import {depth, isOver, killEnemy, lose} from "./fight.js";
import {changeTotal, enemyTotal, squadTotal} from "./hud.js";

// the damage number of an enemy
function showDamage(enemy, damage, isCrit) {
	let color = white;
	let size = 30;
	let text = damage;
	if (enemy.isWeak) color = DEBUFF_PURPLE;
	if (isCrit) {                                             // big and gold, with a ring
		color = GOLD;
		size = 46;
		text = damage + "!";
		lightRing(enemy.x, enemy.y - 70, GOLD, false);
	}
	showNumber(enemy, text, color, size);
}

// damage = ATK x the strength of this hit, give or take 10%, and more if the enemy is weakened or it is a critical hit
export function hurtEnemy(unit, enemy, hit) {
	if (enemy.isDead) return;
	let damage = unit.atkStat * ATTACKS[unit.id].damage[hit] * rand(90, 110) / 100;
	if (enemy.isWeak) damage = damage * WEAK_BONUS;
	if (unit.isCrit) damage = damage * unit.critDamage;
	damage = Math.max(1, Math.round(damage));
	showDamage(enemy, damage, unit.isCrit);

	const lostHP = Math.min(damage, enemy.hp);                // can't lose more than it has left
	enemy.hp -= lostHP;
	enemy.healthFill.scaleX = enemy.hp / enemy.maxHP;
	changeTotal(enemyTotal, -lostHP);
	if (enemy.hp <= 0) killEnemy(enemy);
}

// damage = the enemy's ATK, give or take 10%, minus what the operator's DEF blocks
// returns the HP they lost
export function hurtOperator(enemy, unit) {
	if (unit.hp <= 0 || isOver) return 0;
	if (unit.x != unit.home.x) return 0;                     // already running: dodged
	const block = Math.min(MAX_BLOCK, unit.defStat * BLOCK_PER_DEF);
	let damage = enemy.atk * rand(90, 110) / 100 * (100 - block) / 100;
	damage = Math.max(1, Math.round(damage));
	showNumber(unit, damage, "#ff6b7d", 30);
	hurtSparks.loc(unit.x, unit.y - 70).spurt(14);

	const lostHP = Math.min(damage, unit.hp);
	unit.hp -= lostHP;
	unit.healthFill.scaleX = unit.hp / unit.maxHP;
	changeTotal(squadTotal, -lostHP);

	if (!unit.isAttacking) {                                 // a hit doesn't stop an attack
		if (unit.hp <= 0) fall(unit);
		else showHurt(unit);
	}
	return lostHP;
}

// swap to the hurt pose for a moment, pushed back and flashing
function showHurt(unit) {
	unit.hits += 1;
	const thisHit = unit.hits;
	unit.art.vis(false);
	unit.hurt.vis(true);
	if (!unit.isPushed) {                                    // like the enemies: no second push during the first
		unit.isPushed = true;
		unit.hurt.animate({props:{x:-14}, time:.07, rewind:true, rewindTime:.25, ease:"quadOut"});
		unit.hurt.animate({props:{alpha:.4}, time:.06, rewind:true, loopCount:2});
		later(.4, () => {unit.isPushed = false;});
	}
	later(.5, () => {
		if (unit.hits != thisHit || unit.isAttacking) return;   // hit again, or attacking by now
		unit.hurt.vis(false);
		unit.art.vis(true);
	});
}

// an operator with no HP left: stays in the hurt pose, then fades away
export function fall(unit) {
	unit.hits += 1;                                          // so showHurt() doesn't bring back the idle
	units.splice(units.indexOf(unit), 1);
	unit.art.vis(false);
	unit.atk.vis(false);
	unit.waitBar.alp(0);
	unit.hurt.vis(true);
	dust.loc(unit.x, unit.y - 6).spurt(8);
	unit.animate({props:{alpha:0}, time:.6, wait:.5, ease:"quadIn", call:() => {unit.removeFrom();}});

	let standing = 0;
	for (let i = 0; i < units.length; i++) {
		if (units[i].isOperator) standing += 1;
	}
	if (standing == 0) lose("DEFEAT AT DEPTH " + depth);
}

// Minami's green bolt
export function giveHP(healer, unit) {
	if (unit.hp <= 0) return;                                 // too late
	let healing = healer.atkStat * HEAL_POWER;
	if (healer.isCrit) healing = healing * healer.critDamage;
	addHP(unit, healing);
}

export function addHP(unit, amount) {
	if (unit.hp <= 0) return;
	const healing = Math.min(Math.round(amount), unit.maxHP - unit.hp);   // not above full HP
	if (healing == 0) return;
	unit.hp += healing;
	unit.healthFill.scaleX = unit.hp / unit.maxHP;
	showNumber(unit, "+" + healing, HEAL_GREEN, 30);
	changeTotal(squadTotal, healing);
}
