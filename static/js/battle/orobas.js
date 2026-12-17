// Orobas: Thornbloom, roots grab every enemy and weaken them
import {later} from "./timers.js";
import {ATTACKS} from "./settings.js";
import {GOLD, crackFloor, dust, fx, holder, knockBack, lightBall, lightRing, petal} from "./effects.js";
import {enemies, enemySlots} from "./units.js";
import {hurtEnemy} from "./damage.js";

const DEBUFF_TIME = 5;               // seconds
const ROOT_DARK = "#4a2c1a";
const ROOT_LIGHT = "#a8703c";
const BLOSSOM_PINK = "#ff8fa8";
const BLOSSOM_RED = "#d22f4a";
export const DEBUFF_PURPLE = "#c77dff";

export let staffPetals, slotPetals, slotLights;

export function setupOrobas() {
	staffPetals = makeBlossomPetals();

	// all enemies are hit at the same moment, so each one needs its own emitters
	// (one set per enemy slot, used again by the next stage's enemies)
	slotPetals = [];
	slotLights = [];
	for (let i = 0; i < enemySlots.length; i++) {
		slotPetals.push(makeBlossomPetals());
		slotLights.push(makeWeakLights());
	}
}

// plum blossom petals
function makeBlossomPetals() {
	return new Emitter({
		obj:[petal(8, BLOSSOM_PINK), petal(7, BLOSSOM_RED), petal(6, GOLD)],
		angle:{min:-160, max:-20},
		force:{min:1, max:5},
		gravity:1.2,
		life:1.2,
		random:{rotation:{min:0, max:360}, scale:{min:.7, max:1.3}},
		startPaused:true
	}).loc(0, 0, fx);
}

// an arrow pointing down, like "stats down" in other RPGs
function downArrow(size, color) {
	const arrow = new Shape().f(color)
		.mt(-size * .35, -size).lt(size * .35, -size).lt(size * .35, 0).lt(size * .9, 0)
		.lt(0, size).lt(-size * .9, 0).lt(-size * .35, 0).cp();
	return holder(arrow, size);
}

// purple arrows and lights sinking down a weakened enemy
function makeWeakLights() {
	const lights = new Emitter({
		obj:[downArrow(10, DEBUFF_PURPLE), downArrow(7, "#ecd0ff"), lightBall(15, DEBUFF_PURPLE)],
		angle:{min:86, max:94},                             // straight down
		force:{min:1, max:2},
		gravity:0,
		life:1,
		shrink:true,
		startPaused:true
	}).loc(0, 0, fx);
	lights.particles.ble("lighter");
	return lights;
}

// one thorny root: wide at the floor, pointed at the top, bending sideways
function drawRoot(roots, x, height, lean) {
	const tipX = x + lean * .3;
	new Shape().f(ROOT_DARK).s(ROOT_LIGHT).ss(2)
		.mt(x - 8, 0).qt(x - 8 + lean, -height * .6, tipX, -height)
		.qt(x + 8 + lean, -height * .6, x + 8, 0).cp()
		.loc(0, 0, roots);
	for (let i = 1; i <= 3; i++) {
		const along = i * .22;                               // how far up the root this thorn sits
		const left = 1 - along;
		const thornX = left * left * x + 2 * left * along * (x + lean) + along * along * tipX;
		const thornY = -(2 * left * along * height * .6 + along * along * height);
		let side = 1;
		if (i % 2 == 0) side = -1;
		new Shape().f(ROOT_LIGHT)
			.mt(thornX, thornY - 4).lt(thornX + side * 13, thornY - 7).lt(thornX, thornY + 4).cp()
			.loc(0, 0, roots);
	}
}

// a plum blossom: five round petals and a gold centre
function makeBlossom(x, y, color, parent) {
	const blossom = new Container(1, 1).loc(x, y, parent);
	for (let i = 0; i < 5; i++) {
		const angle = i * 72 * Math.PI / 180;
		new Circle(5, color).loc(Math.cos(angle) * 6, Math.sin(angle) * 6, blossom);
	}
	new Circle(3.5, GOLD).loc(0, 0, blossom);
	return blossom;
}

// the sign above a weakened enemy: its name and a bar that runs out
function makeDebuffSign(parent) {
	const sign = new Container(1, 1).loc(0, -158, parent);
	new Label({text:"WEAKENED", size:13, font:"Courier New", color:DEBUFF_PURPLE, bold:true, align:"center"}).loc(0, -20, sign);
	new Rectangle(70, 5, "#2a1638").loc(-35, 0, sign);
	const bar = new Rectangle(70, 5, DEBUFF_PURPLE).loc(-35, 0, sign);
	bar.animate({props:{scaleX:0}, time:DEBUFF_TIME, ease:"linear"});
	return sign;
}

// enemy.isWeak is true while the debuff lasts: hurtEnemy() checks it
function weakenEnemy(enemy) {
	if (enemy.debuff) enemy.debuff.removeFrom();          // cast again: start over with a fresh 5 seconds

	const debuff = new Container(1, 1).loc(0, 0, enemy);
	const roots = new Container(1, 1).loc(0, 4, debuff).sca(1, 0);
	drawRoot(roots, -34, 92, 26);
	drawRoot(roots, 36, 104, -30);
	drawRoot(roots, -12, 62, -22);
	drawRoot(roots, 14, 70, 20);
	roots.animate({props:{scaleY:1}, time:.25, ease:"backOut"});

	const flowerSpots = [{x:-22, y:-58}, {x:18, y:-66}, {x:-24, y:-30}, {x:28, y:-34}, {x:27, y:-98}];
	for (let i = 0; i < flowerSpots.length; i++) {
		let color = BLOSSOM_PINK;
		if (i % 2 == 0) color = BLOSSOM_RED;
		const blossom = makeBlossom(flowerSpots[i].x, flowerSpots[i].y, color, debuff).sca(0);
		blossom.animate({props:{scale:1}, time:.25, wait:.3 + i * .08, ease:"backOut"});
	}
	makeDebuffSign(debuff);

	enemy.debuff = debuff;
	enemy.isWeak = true;
	for (let i = 0; i < DEBUFF_TIME * 5; i++) {               // five times a second
		later(i * .2, () => {
			if (enemy.debuff != debuff) return;
			enemy.lights.loc(enemy.x + rand(-45, 45), enemy.y - rand(90, 130)).spurt(2);
			if (i % 5 == 0) lightRing(enemy.x, enemy.y, DEBUFF_PURPLE, true);      // a pulse every second
		});
	}
	later(DEBUFF_TIME, () => {
		if (enemy.debuff != debuff) return;                  // a newer debuff took over
		enemy.debuff = null;
		enemy.isWeak = false;
		enemy.petals.loc(enemy.x, enemy.y - 55).spurt(16);
		debuff.animate({props:{scaleY:0, alpha:0}, time:.3, ease:"quadIn", call:() => {debuff.removeFrom();}});
	});
}

export function thornbloom(unit) {
	const info = ATTACKS[unit.id];
	const frameTime = unit.attackTime / info.frames.length;
	const tapTime = info.frames.indexOf(info.castFrame) * frameTime;
	const commandTime = info.frames.indexOf(info.commandFrame) * frameTime;
	const staffX = unit.x + 25;                           // where the staff touches the floor

	later(.4 / unit.speed, () => {staffPetals.loc(staffX + 15, unit.y - 165).spurt(8);});     // petals fall from the raised staff
	later(tapTime, () => {
		dust.loc(staffX, unit.y - 4).spurt(8);
		lightRing(staffX, unit.y, GOLD, true);
		for (let i = 0; i < enemies.length; i++) {
			crackFloor(staffX, unit.y, enemies[i], commandTime - tapTime, GOLD);
		}
	});
	later(commandTime, () => {
		for (let i = enemies.length - 1; i >= 0; i--) {        // backwards: dead enemies leave the list
			const enemy = enemies[i];
			enemy.petals.loc(enemy.x, enemy.y - 40).spurt(10);
			lightRing(enemy.x, enemy.y, GOLD, true);
			knockBack(enemy, true);
			hurtEnemy(unit, enemy, 0);
			if (!enemy.isDead) weakenEnemy(enemy);
		}
	});
}
