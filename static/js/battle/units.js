// everyone on the battlefield: placing, entering and moving them
import {later} from "./timers.js";
import {
	ATTACKS, CRIT_DAMAGE, CRIT_PER_ATK, CRIT_PER_SPD, DASH_SPEED, ENTRY, EYES, EYE_TO_FEET,
	HEIGHTS, HURT, NORMAL_SPEED, SHEETS
} from "./settings.js";
import {battlefield, floorPoint} from "./scenery.js";
import {dust} from "./effects.js";

export let units = [];          // everyone who is alive, both sides
export let enemies = [];        // only the living enemies, filled by startWave()

// units only stand in this band of the floor's depth: the strip behind D_MIN stays empty,
// so they look like they're standing IN the scene, not on its back edge
const D_MIN = .3;
const D_MAX = .9;

// slots fill in this order: front row first, then back row
const allySlots = [
	{u:.47, d:.05}, {u:.43, d:.45}, {u:.47, d:.88},   // front row (zigzag)
	{u:.35, d:.22}, {u:.30, d:.62}, {u:.36, d:1}     // back row: zigzag between the front row, so nobody hides
];
export const enemySlots = [{u:.58, d:.15}, {u:.67, d:.55}, {u:.58, d:.95}];

export function setupUnits(squad, stats) {
	units = [];
	enemies = [];
	loop(squad, (id, i) => {
		const s = SHEETS[id];
		const art = new Sprite({
			image:"sheets/" + id + ".png",
			cols:s.cols,
			rows:s.rows,
			animations:s.frames ? {idle:{frames:s.frames}} : null
		});
		art.reg(art.width / 2, art.height - 8);                     // bottom-centre of a cell = feet
		if (s.frames) art.run({time:s.time, label:"idle", loop:true});
		else art.run({time:s.time, rewind:s.rewind, loop:true});

		// scale so eyes-to-feet matches their real height
		const eyeToFeet = art.height - 8 - EYES[id] * art.height;   // in the sheet, in pixels
		const scale = EYE_TO_FEET * (HEIGHTS[id] / 178) / eyeToFeet;
		const unit = placeUnit(art, scale, allySlots[i].u, allySlots[i].d);
		unit.id = id;
		unit.isOperator = true;                                   // enemies don't have this
		unit.atkStat = NORMAL_SPEED;                              // used if the stats could not be loaded
		unit.speed = 1;
		unit.defStat = 10;
		unit.maxHP = 100;
		if (stats[id]) {
			unit.maxHP = stats[id].hp;
			unit.defStat = stats[id].def;
			unit.atkStat = stats[id].atk;
			unit.speed = stats[id].spd / NORMAL_SPEED;
		}
		unit.critChance = unit.speed * NORMAL_SPEED * CRIT_PER_SPD;       // SPD 10 = 20%
		unit.critDamage = CRIT_DAMAGE + unit.atkStat * CRIT_PER_ATK;      // ATK 20 = 1.7 times the damage
		unit.hp = unit.maxHP;
		unit.hits = 0;                                            // how many times they have been hit
		unit.hurt = makePose(id, "hurt", HURT[id]).loc(0, 0, unit).vis(false);
		addHealthBar(unit, 12);
		if (ATTACKS[id]) addAttack(unit, id);
		if (ENTRY[id]) enterStage(unit, id, i);
		else unit.ready = true;
	});
	sortDepth();
}

// art = a display object with its reg at the feet; scale = how big to draw it
// units keep the same size wherever they stand (the floor still has perspective, the people don't)
export function placeUnit(art, scale, u, d) {
	const unit = new Container(1, 1);
	art.sca(scale);
	new Circle(art.width * scale * .3, black).alp(.4).sca(1, .26).loc(0, 0, unit);   // floor shadow
	art.loc(0, 0, unit);
	const spot = floorPoint(u, D_MIN + d * (D_MAX - D_MIN));   // d 0-1 = back to front of the usable band
	unit.loc(spot.x, spot.y, battlefield);
	unit.art = art;
	units.push(unit);
	return unit;
}

// depth sorting: closer units draw on top
export function sortDepth() {
	units.sort((a, b) => a.y - b.y);
	loop(units, unit => {unit.top();});
}

// green bar, with red behind it for the missing HP (above enemies, under operators)
export function addHealthBar(enemy, y) {
	new Rectangle(84, 12, "#0d1115").loc(-42, y - 2, enemy);      // dark border
	new Rectangle(80, 8, "#d92d2d").loc(-40, y, enemy);
	enemy.healthFill = new Rectangle(80, 8, "#34d058").loc(-40, y, enemy);
}

// slide in from off-screen left in the forward pose, skid, then switch to the idle sheet
// the still forward pose, reg at the feet, scaled to match the idle (also reused for dashing to attack)
// folder = "entry" or "hurt", e = its line in ENTRY or HURT
function makePose(id, folder, e) {
	const pose = new Pic(folder + "/" + id + ".png");
	pose.reg(pose.width * e.feetX, pose.height);
	return pose.sca(EYE_TO_FEET * (HEIGHTS[id] / 178) / (pose.height * (1 - e.eye)) * (e.size || 1));
}

function enterStage(unit, id, i) {
	const e = ENTRY[id];
	const pose = makePose(id, "entry", e).loc(0, 0, unit);
	unit.art.vis(false);

	const endX = unit.x;
	unit.x = -300;
	if (e.float) {
		pose.y = -e.float;                                                              // hovering above the floor
		pose.animate({props:{y:-e.float - 10}, time:.3, ease:"sineInOut", rewind:true, loop:true});   // slow, floaty bob
	} else {
		pose.animate({props:{y:-12}, time:.11, ease:"quadOut", rewind:true, loop:true});   // little hops while dashing
	}

	unit.animate({
		props:{x:endX},
		time:.55,
		wait:1.2 + i * .12,                     // doors are almost fully open by now; each one a beat after the last
		ease:"quadOut",                         // fast start, skids to a stop
		call:() => {
			pose.stopAnimate();
			const land = () => {
				pose.removeFrom();
				unit.art.vis(true);
				unit.ready = true;                   // can be clicked now
				dust.loc(unit.x - 20, unit.y - 6).spurt(e.float ? 3 : 6);
				const sy = unit.art.scaleY;
				unit.art.animate({props:{scaleY:sy * .9}, time:.07, rewind:true});   // tiny squash on landing
			};
			if (e.float) pose.animate({props:{y:0}, time:.25, ease:"quadIn", call:land});   // touch down, then switch
			else land();
		}
	});
}

// the attack sheet sits in the unit next to the idle sheet, hidden until it plays
function addAttack(unit, id) {
	const a = ATTACKS[id];
	const atk = new Sprite({
		image:"sheets/" + id + "_attack.png",
		cols:a.grid,
		rows:a.grid,
		animations:{attack:{frames:a.frames}}
	});
	atk.reg(atk.width / 2, atk.height - 8);
	atk.sca(EYE_TO_FEET * (HEIGHTS[id] / 178) / (atk.height - 8 - a.eye * atk.height))
		.loc(0, 0, unit).vis(false);
	unit.atk = atk;
	unit.home = {x:unit.x, y:unit.y};
	unit.attackTime = a.time / unit.speed;                 // faster operators play the attack faster

	// thin bar under the feet: fills up until the next attack
	unit.waitBar = new Container(1, 1).loc(-25, 26, unit).vis(false);
	new Rectangle(50, 4, "#0d1115").loc(0, 0, unit.waitBar);
	unit.waitFill = new Rectangle(50, 4, "#22d3ee").loc(0, 0, unit.waitBar);

	if (ENTRY[id]) unit.dash = makePose(id, "entry", ENTRY[id]).loc(0, 0, unit).vis(false);   // same still pose as the entrance
}

// dash to x, y in the entrance pose (facing the way she goes, with little hops),
// or glide in the attack's first frame if there's no entrance pose
export function moveTo(unit, x, y, done) {
	const dist = Math.sqrt((x - unit.x) ** 2 + (y - unit.y) ** 2);
	const dash = unit.dash;
	unit.art.vis(false);
	unit.atk.vis(false);
	let hop = null;
	if (dash) {
		dash.scaleX = Math.abs(dash.scaleX) * (x < unit.x ? -1 : 1);   // turn around to go back
		dash.y = 0;
		dash.vis(true);
		// little hops, drawn from the move's own "animation" ticks rather than a second looping tween:
		// stopping a looping tween from inside another tween's call can drop every running tween
		// (she'd freeze mid-dash with busy stuck on)
		const start = Date.now();
		hop = unit.on("animation", () => {
			dash.y = -12 * Math.abs(Math.sin((Date.now() - start) / 1000 * Math.PI / .22));
		});
	} else {
		unit.atk.gotoAndStop(ATTACKS[unit.id].frames[0]);
		unit.atk.vis(true);
	}
	unit.animate({
		props:{x:x, y:y},
		time:(dash ? Math.max(.25, dist / DASH_SPEED) : .35) / unit.speed,
		ease:dash ? "quadOut" : "quadInOut",     // fast start, skids to a stop, like the entrance
		events:!!dash,
		call:() => {
			if (dash) {
				unit.off("animation", hop);
				dash.y = 0;
				dash.vis(false);
				dust.loc(unit.x - 20, unit.y - 6).spurt(4);
			}
			// carry on next frame, outside the tween tick: Sprite.run() pauses and restarts its previous run,
			// and doing that mid-tick corrupts CreateJS's tween list (every tween stops; she freezes, busy forever)
			later(0, done);
		}
	});
}
