// when operators attack, and which attack they use
import {later} from "./timers.js";
import {ATTACKS, AUTO_ATTACK, REATTACK_TIME} from "./settings.js";
import {units} from "./units.js";
import {attack} from "./rubina.js";
import {bookSparks, throwFireBolt} from "./sunday.js";
import {shootTwoBolts} from "./minami.js";
import {arrowGlints, formArrow, shootArrow} from "./mitsuzane.js";
import {blastSpam} from "./lorelei.js";
import {thornbloom} from "./orobas.js";
import {fall} from "./damage.js";
import {battleOn, pickEnemy, pickStandingEnemy} from "./fight.js";

export function startAttack(unit) {
	if (!battleOn || !unit.ready || unit.busy || unit.hp <= 0) return;
	const isDasher = !ATTACKS[unit.id].castFrame;             // Rubina runs to the enemy
	const standing = pickStandingEnemy();
	if (isDasher && standing == null) {
		later(.3, () => {startAttack(unit);});
		return;
	}
	unit.isAttacking = true;
	unit.hurt.vis(false);
	unit.isCrit = rand(1, 100) <= unit.critChance;            // one roll per attack: all its hits are critical, or none
	if (isDasher) attack(unit, standing);
	else castSpell(unit);
}

// after an attack: rest, then attack again. The more SPD, the shorter the rest
export function waitForNextAttack(unit) {
	unit.isAttacking = false;
	if (unit.hp <= 0) {                                       // lost their last HP during the attack
		fall(unit);
		return;
	}
	const waitTime = REATTACK_TIME / unit.speed;
	unit.waitBar.vis(true);
	unit.waitFill.scaleX = 0;
	unit.waitFill.animate({props:{scaleX:1}, time:waitTime, ease:"linear"});
	later(waitTime, () => {
		unit.waitBar.vis(false);
		unit.busy = false;
		if (AUTO_ATTACK) startAttack(unit);
	});
}

// everyone except Rubina attacks from where they stand, so there is no dash
function castSpell(unit) {
	const info = ATTACKS[unit.id];
	const enemy = pickEnemy();
	const castTime = info.frames.indexOf(info.castFrame) * unit.attackTime / info.frames.length;
	unit.busy = true;
	unit.art.vis(false);
	unit.atk.gotoAndStop(info.frames[0]);
	unit.atk.vis(true);
	unit.atk.run({
		label:"attack",
		time:unit.attackTime,
		call:() => {later(0, () => {     // next frame, outside the tween tick (see moveTo)
			unit.atk.vis(false);
			unit.art.vis(true);
			waitForNextAttack(unit);
		});}
	});
	if (unit.id == "sunday") {
		for (let i = 1; i <= 5; i++) {
			later(castTime * i / 6, () => {bookSparks.loc(unit.x + 55, unit.y - 102).spurt(3);});
		}
		later(castTime, () => {throwFireBolt(unit, enemy);});
	}
	if (unit.id == "minami") {
		later(castTime, () => {shootTwoBolts(unit, enemy);});
	}
	if (unit.id == "mitsuzane") {
		const drawTime = info.frames.indexOf(info.drawFrame) * unit.attackTime / info.frames.length;
		let arrow;
		later(.2 / unit.speed, () => {arrowGlints.loc(unit.x - 32, unit.y - 110).spurt(6);});     // his hand at the quiver
		later(drawTime, () => {arrow = formArrow(unit);});
		later(castTime, () => {shootArrow(unit, arrow, enemy);});
	}
	if (unit.id == "lorelei") blastSpam(unit);
	if (unit.id == "orobas") thornbloom(unit);
}

// clicking: only does something when AUTO_ATTACK is false
export function setupClicks() {
	// tag mode: ZIM doesn't scale the canvas (CSS does), so test against F.mouseX / F.mouseY
	const clickable = () => units.filter(u => u.atk && u.ready && !u.busy && battleOn);
	S.on("stagemousedown", () => {
		const unit = clickable().find(u => u.art.hitTestPoint(F.mouseX, F.mouseY));
		if (unit) startAttack(unit);
	});
	S.on("stagemousemove", () => {
		const over = clickable().some(u => u.art.hitTestPoint(F.mouseX, F.mouseY));
		S.cursor = over ? "pointer" : null;    // ZIM's mouseover check applies this to the canvas
	});
}
