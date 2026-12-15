import "https://zimjs.org/cdn/020/zim";
import {startStage} from "./stage.js";
import {getSquadPoints} from "./points.js";
import {createSquad} from "./portraits.js";

let synth = new Synth();
if (!synth) synth = new Synth()

// Boot beep + music
document.querySelector(".begin").addEventListener("click", () => {
  synth.play(0,...[0.3,,9,.02,.47,.12,2,.3,64,,28,.69,,,,,.02,.61,.24]);
  document.getElementById("bgm").play();
});

// Card blip
const cards = document.querySelectorAll(".card");
const popularBuildOutput = document.getElementById("popular-build-output");
const popularBuildSquad = document.getElementById("popular-build-squad");
const buildStatus = document.getElementById("build-status");

async function loadPopularBuild() {
  const response = await fetch("/api/builds/popular");
  const build = await response.json();
  if (response.status === 404) {
    popularBuildOutput.textContent = "No saved builds yet. Try this squad:";
    popularBuildSquad.textContent = "";
    popularBuildSquad.appendChild(createSquad(["rubina", "lorelei", "mitsuzane", "sunday"], {}));
    return;
  }
  if (!response.ok) {
    if (build.error) {
      popularBuildOutput.textContent = build.error;
      console.error(build.error);
    } else {
      popularBuildOutput.textContent = "Could not load the popular build.";
      console.error("Could not load the popular build.");
    }
    return;
  }

  let likeLabel = " likes)";
  if (build.like_count === 1) likeLabel = " like)";
  popularBuildOutput.textContent =
    build.creator + "'s squad (" + build.like_count + likeLabel;
  popularBuildSquad.textContent = "";      // remove the old portraits first
  popularBuildSquad.appendChild(createSquad(build.operators, build.points));
}

// the chosen squad, in card order, e.g. ["rubina", "sunday"]
function getSquad() {
  const selectedOperators = document.querySelectorAll(".op:checked");
  const squad = [];
  for (let i = 0; i < selectedOperators.length; i++) {
    squad.push(selectedOperators[i].value);
  }
  return squad;
}

async function saveBuild(squad) {
  const userID = document.getElementById("user-id").value;
  if (!userID) {
    buildStatus.textContent = "Sign in to save this build.";
    return;
  }
  if (squad.length === 0) {
    buildStatus.textContent = "Pick at least one operator first.";
    return;
  }

  let name = "Squad: ";
  for (let i = 0; i < squad.length; i++) {
    if (i > 0) name += ", ";
    name += squad[i];
  }

  buildStatus.textContent = "Saving build...";
  const response = await fetch("/api/builds", {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify({name: name, operators: squad, points: getSquadPoints(squad)})
  });
  const result = await response.json();
  if (!response.ok) {
    if (result.error) {
      buildStatus.textContent = result.error;
      console.error(result.error);
    } else {
      buildStatus.textContent = "Could not save the build.";
      console.error("Could not save the build.");
    }
    return;
  }

  buildStatus.textContent = "Build saved.";
  await loadPopularBuild();
}

loadPopularBuild();

// builds are saved only when the player asks, not on every Deploy
document.getElementById("save-build").addEventListener("click", () => {
  saveBuild(getSquad());
});

loop(cards, card => {
  card.addEventListener("click", event => {
    const operator = document.getElementById(card.getAttribute("for"));
    const selectedOperators = document.querySelectorAll(".op:checked");
    if (!operator.checked && selectedOperators.length >= 4) {
      event.preventDefault();
      return;
    }

    synth.play(0, ...[.4,,1400,,.01,.06]);
    zog("Card clicked: " + card.innerText);
  });
});

// ===== Music: fade helpers =====
const menuMusic = document.getElementById("bgm");
const battleMusic = document.getElementById("battle-bgm");
const MUSIC_VOLUME = 1;
const BATTLE_MUSIC_VOLUME = 0.6;
const MENU_MUSIC_TIME_KEY = "hexthreadMenuMusicTime";
battleMusic.volume = BATTLE_MUSIC_VOLUME;

const savedMenuMusicTime = sessionStorage.getItem(MENU_MUSIC_TIME_KEY);
if (savedMenuMusicTime !== null) {
  const resumeMenuMusic = () => {
    menuMusic.currentTime = Number(savedMenuMusicTime);
    sessionStorage.removeItem(MENU_MUSIC_TIME_KEY);
    menuMusic.play();
  };
  if (menuMusic.readyState >= 1) resumeMenuMusic();
  else menuMusic.addEventListener("loadedmetadata", resumeMenuMusic);
}

window.addEventListener("pagehide", () => {
  if (!menuMusic.paused) {
    sessionStorage.setItem(MENU_MUSIC_TIME_KEY, menuMusic.currentTime);
  }
});

// fade a track down to silence, then stop it and rewind it
function fadeOut(audio, time = 1) {
  const start = audio.volume;
  let targetVolume = MUSIC_VOLUME;
  if (audio === battleMusic) targetVolume = BATTLE_MUSIC_VOLUME;
  const steps = 20;
  interval(time / steps, obj => {
    audio.volume = Math.max(0, start * (1 - obj.count / steps));
    if (obj.count >= steps) {
      audio.pause();
      audio.currentTime = 0;
      audio.volume = targetVolume;         // reset, so the next play() isn't silent
      obj.clear();
    }
  }, steps);
}

// start a track from the beginning and fade it up
function fadeIn(audio, time = 1) {
  let targetVolume = MUSIC_VOLUME;
  if (audio === battleMusic) targetVolume = BATTLE_MUSIC_VOLUME;
  const steps = 20;
  audio.currentTime = 0;
  audio.volume = 0;
  audio.play();
  interval(time / steps, obj => {
    audio.volume = Math.min(targetVolume, targetVolume * obj.count / steps);
  }, steps);
}

// ===== Deploy -> doors slam -> build the ZIM stage behind them -> doors open =====
const form = document.querySelector(".frame");
let stageFrame = null;

document.querySelector(".deploy").addEventListener("click", () => {
  synth.play(0, ...[0.5,,183,.23,,,,1.9,,,,,,1,,,.01,.75,.32,.01]);
  fadeOut(menuMusic, 1.2);                 // menu music dies down as the doors slam

  const squad = getSquad();

  // wait until the doors are shut and locked (the CSS slam takes about 1.5s)
  timeout(1.6, () => {
    stageFrame = startStage(squad, () => {
      form.classList.add("in-battle");   // CSS opens the doors on the stage
      fadeIn(battleMusic, .8);           // battle music kicks in as they open
    });
  });
});

// ===== Restart: back to the start screen, remove the stage =====
document.querySelector(".restart").addEventListener("click", () => {
  form.classList.remove("in-battle");
  fadeOut(battleMusic, .8);              // Begin Simulation starts the menu music again
  if (stageFrame) {
    const old = stageFrame;
    stageFrame = null;
    timeout(.1, () => {old.dispose();});   // wait for ZIM to finish handling this click first
  }
});
