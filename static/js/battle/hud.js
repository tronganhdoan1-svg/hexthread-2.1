// the top of the screen: HP bars, timer and messages
import {every, later} from "./timers.js";
import {BATTLE_TIME, LINGER_TIME} from "./settings.js";
import {placeName} from "./scenery.js";
import {units} from "./units.js";
import {battleOn, depth, lose} from "./fight.js";

// shape commands: f = fill, s = stroke, ss = stroke size, mt = move to, lt = line to, cp = close path
const BLUE = "#3b82ff";
const YELLOW = "#ffeb3b";
const CYAN = "#22d3ee";
const PANEL = "#0d1115";

let hud, depthLabel, pinkNumber, blueNumber, brightNumber;
export let squadTotal, enemyTotal;      // the two big HP bars
let timeLeft;

export function setupHud() {
	const foreground = new Container(W, H).loc(0, 0).noMouse();
	new Rectangle(W, 70, black).alp(.35).pos(0, 0, LEFT, BOTTOM, foreground);

	hud = new Container(W, H).loc(0, 0).noMouse();

	squadTotal = makeTotal(40, 1);             // on the left
	enemyTotal = makeTotal(W - 40, -1);        // on the right

	// white outlines on top
	new Shape().s(white).ss(2)
		.mt(40, 28).lt(534, 28).lt(546, 52).lt(40, 52).cp()
		.mt(W - 40, 28).lt(W - 534, 28).lt(W - 546, 52).lt(W - 40, 52).cp()
		.loc(0, 0, hud);

	every(.03, () => {
		shrinkRed(squadTotal);
		shrinkRed(enemyTotal);
	});

	depthLabel = new Label({text:"", size:18, font:"Courier New", color:white.toAlpha(.7)})
		.loc(40, 64, hud);
	showDepth(depth);

	// timer panel: its sides follow the slant of the bars
	new Shape().f(PANEL).s(CYAN).ss(2)
		.mt(544, 20).lt(W - 544, 20).lt(W - 592, 116).lt(592, 116).cp()
		.alp(.85).loc(0, 0, hud);
	new Label({text:"TIME", size:16, font:"Courier New", bold:true, color:CYAN, align:CENTER})
		.loc(W / 2, 28, hud);

	// holographic numbers: a pink and a blue copy stick out behind the bright one
	const hologram = new Container(W, H).loc(0, 0, hud);
	function makeNumber(color, offsetX) {
		return new Label({text:BATTLE_TIME, size:60, font:"Courier New", bold:true, color:color, align:CENTER})
			.loc(W / 2 + offsetX, 50, hologram);
	}
	pinkNumber = makeNumber("#ff4fa3", -5).alp(.7);
	blueNumber = makeNumber(BLUE, 5).alp(.8);
	brightNumber = makeNumber("#c8f8ff", 0).sha(CYAN, 0, 0, 16);

	// dark lines across the numbers, then a soft flicker
	for (let i = 0; i < 15; i++) {
		new Rectangle(84, 1, PANEL).loc(W / 2 - 42, 50 + i * 4, hologram);
	}
	hologram.animate({props:{alpha:.75}, time:.9, ease:"sineInOut", rewind:true, loop:true});

	timeLeft = BATTLE_TIME;
	every(1, countDown);

	let squadHP = 0;
	for (let i = 0; i < units.length; i++) {
		squadHP += units[i].maxHP;                                // only the squad is on stage so far
	}
	fillTotal(squadTotal, squadHP);
}

// a health bar: straight at the screen edge, slanted next to the timer
// direction = 1 grows to the right (squad), -1 grows to the left (enemies)
// amount = how full it is, from 0 to 1. The slanted end moves, so it stays angled
function drawBar(bar, edgeX, direction, amount, color) {
	bar.c();
	if (amount <= 0) return;
	const length = 494 * amount;
	bar.f(color)
		.mt(edgeX, 28).lt(edgeX + direction * length, 28)
		.lt(edgeX + direction * (length + 12), 52).lt(edgeX, 52).cp();
}
function makeBar() {
	return new Shape().loc(0, 0, hud);
}

// a side's total: an empty bar, red for HP just lost, then yellow for the HP that is left
function makeTotal(edgeX, direction) {
	drawBar(makeBar(), edgeX, direction, 1, "#2a1216");
	return {
		edgeX:edgeX,
		direction:direction,
		redBar:makeBar(),
		yellowBar:makeBar().sha(YELLOW, 0, 0, 14),
		hp:0,
		maxHP:0,
		redAmount:1,         // how much red is showing
		redGoal:1,           // where it is shrinking to
		round:0              // goes up each time the bar is filled
	};
}

export function fillTotal(total, hp) {
	total.hp = hp;
	total.maxHP = hp;
	total.redAmount = 1;
	total.redGoal = 1;
	total.round += 1;
	drawBar(total.redBar, total.edgeX, total.direction, 1, "#ff3b3b");
	drawBar(total.yellowBar, total.edgeX, total.direction, 1, YELLOW);
}

// change is negative for damage and positive for healing
// the yellow bar moves at once. The red behind it only follows after LINGER_TIME
export function changeTotal(total, change) {
	const before = total.hp / total.maxHP;
	total.hp += change;
	const amount = total.hp / total.maxHP;
	drawBar(total.yellowBar, total.edgeX, total.direction, amount, YELLOW);
	if (change > 0) return;

	if (total.redAmount < before) {                          // after healing, the red starts from the new HP
		total.redAmount = before;
		total.redGoal = before;
	}
	const thisRound = total.round;
	later(LINGER_TIME, () => {
		if (total.round == thisRound) total.redGoal = amount;   // ignore hits from the stage before
	});
}

function shrinkRed(total) {
	if (total.redAmount - total.redGoal < .001) return;
	total.redAmount += (total.redGoal - total.redAmount) * .2;    // quick at first, then slower
	if (total.redAmount - total.redGoal < .002) total.redAmount = total.redGoal;
	drawBar(total.redBar, total.edgeX, total.direction, total.redAmount, "#ff3b3b");
}

export function showDepth(depthNumber) {
	depthLabel.text = placeName + " // DEPTH " + depthNumber;
}

// big text in the middle of the screen. time = 0 keeps it there
export function showMessage(text, time, color) {
	const message = new Label({text:text, size:64, font:"Courier New", bold:true, color:color, align:CENTER})
		.loc(W / 2, 190, hud).sha(color, 0, 0, 24).alp(0);
	message.animate({props:{alpha:1}, time:.3});
	if (time > 0) later(time, () => {
		message.animate({props:{alpha:0}, time:.3, call:() => {message.removeFrom();}});
	});
}

function showTime() {
	let timeText = String(timeLeft);
	if (timeLeft < 10) timeText = "0" + timeLeft;
	pinkNumber.text = timeText;
	blueNumber.text = timeText;
	brightNumber.text = timeText;
}

export function resetTime() {
	timeLeft = BATTLE_TIME;
	showTime();
}

// once a second, but only while fighting
function countDown() {
	if (!battleOn || timeLeft == 0) return;
	timeLeft -= 1;
	showTime();
	if (timeLeft == 0) lose("TIME UP");
}
