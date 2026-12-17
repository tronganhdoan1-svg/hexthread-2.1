// =========================================================
// HEXTHREAD - the battle stage (2.5D, ZIM)
// startStage(squad, stats, startDepth, onReady, onCheckpoint) builds the stage inside <div id="battle">
// squad   = array of operator ids, e.g. ["rubina", "sunday"]
// stats   = each operator's final stats, e.g. stats.rubina = {hp:160, atk:14, def:18, spd:8}
// startDepth = the depth this battle begins at (1, 6, 11...)
// onCheckpoint = called with the depth that was just cleared, every CHECKPOINT_EVERY depths
// onReady = called once everything is on screen (main.js opens the doors then)
// ZIM is imported in main.js, so all ZIM globals are available here.
//
// The parts are in the battle folder. Each one has a setup function that makes its drawings for a new stage.
//   settings = numbers to tune       scenery = city and beach     effects = shared drawings and particles
//   units    = placing and moving    attacks = who attacks when   damage  = losing and getting HP
//   enemies  = the enemies' turns    fight   = depths and waves   hud     = bars, timer, messages
//   one file for each operator's own attack: rubina, sunday, minami, mitsuzane, lorelei, orobas
// =========================================================
import {clearTimers, later} from "./battle/timers.js";
import {ATTACKS, ENEMIES, ENTRY, sfxFile} from "./battle/settings.js";
import {setupScenery} from "./battle/scenery.js";
import {setupEffects} from "./battle/effects.js";
import {setupUnits} from "./battle/units.js";
import {setupRubina} from "./battle/rubina.js";
import {setupSunday} from "./battle/sunday.js";
import {setupMinami} from "./battle/minami.js";
import {setupMitsuzane} from "./battle/mitsuzane.js";
import {setupLorelei} from "./battle/lorelei.js";
import {setupOrobas} from "./battle/orobas.js";
import {setupClicks} from "./battle/attacks.js";
import {setupEnemies} from "./battle/enemies.js";
import {setupFight, startFight, startWave} from "./battle/fight.js";
import {setupHud} from "./battle/hud.js";

export function startStage(squad, stats, startDepth, onReady, onCheckpoint) {

	const assets = [
		...squad.map(id => "sheets/" + id + ".png"),        // calibrated idle sheets: 4 x 4 equal cells
		...squad.filter(id => ENTRY[id]).map(id => "entry/" + id + ".png"),   // entrance poses
		...squad.filter(id => ATTACKS[id]).map(id => "sheets/" + id + "_attack.png"),   // attack sheets
		...squad.map(id => "hurt/" + id + ".png"),          // hurt poses
		...ENEMIES.map(id => "enemies/" + id + ".svg")
	];
	const sounds = [...new Set(squad.filter(id => ATTACKS[id]).flatMap(id => (ATTACKS[id].sfx || []).map(name => sfxFile(id, name))))];   // hit sounds, each file once

	// "battle" = fit the canvas inside that div instead of the whole page
	// two asset groups, each with its own path: sprites, then sounds
	const groups = [{assets:assets, path:"assets/sprites/"}];
	if (sounds.length) groups.push({assets:sounds, path:"assets/audio/attacks/"});
	const frame = new Frame("battle", 1280, 720, "#0b0c10", null, ready, groups);
	const dispose = frame.dispose;
	frame.dispose = () => {
		clearTimers();
		return dispose.call(frame);
	};
	return frame;

	// the order matters: later parts are drawn on top of earlier ones
	function ready() {
		setupScenery(startDepth);
		setupEffects();
		setupUnits(squad, stats);

		setupRubina();
		setupSunday();
		setupMinami();
		setupMitsuzane();
		setupLorelei();
		setupOrobas();
		setupEnemies();

		setupFight(startDepth, onCheckpoint);
		setupHud();
		setupClicks();

		startWave();
		later(2.6, startFight);                     // the doors are open and everyone has run in

		S.update();
		if (onReady) onReady();
	}
}
