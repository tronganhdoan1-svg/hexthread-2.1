// =========================================================
// SKILL POINTS
// 10 points shared by every operator, and 10 more at every checkpoint.
// Press and hold an operator's
// picture to open their details, with - and + for each stat.
// =========================================================

const STAT_NAMES = ["hp", "atk", "def", "spd"];
const POINTS_KEY = "hexthreadPoints";
const HOLD_TIME = 700;   // milliseconds, the ring's delay + transition in main.css
const pointsLeftText = document.getElementById("points-left");
const cards = document.querySelectorAll(".card");

let startPoints = 0;   // how many points a new run begins with
let skillPoints = 0;   // how many points there are now (more after each checkpoint)
let gains = {};        // what one point adds, e.g. gains.hp = 10
let baseStats = {};    // from the database, e.g. baseStats.rubina.hp = 160
let spent = {};        // points given out, e.g. spent["rubina-atk"] = 3

// keep the points when the player visits the sign in or builds page
const savedPoints = sessionStorage.getItem(POINTS_KEY);
if (savedPoints !== null) spent = JSON.parse(savedPoints);

// "op-rubina" -> "rubina"
function getOperator(card) {
  return card.getAttribute("for").replace("op-", "");
}

function getPointsLeft() {
  let left = skillPoints;
  for (const key in spent) {
    left -= spent[key];
  }
  return left;
}

// redraw every number and button
function showPoints() {
  const left = getPointsLeft();
  pointsLeftText.textContent = "SKILL POINTS: " + left + " / " + skillPoints;

  for (let i = 0; i < cards.length; i++) {
    const operator = getOperator(cards[i]);
    for (let j = 0; j < STAT_NAMES.length; j++) {
      const stat = STAT_NAMES[j];
      const key = operator + "-" + stat;
      const value = document.getElementById(key + "-value");
      value.textContent = baseStats[operator][stat] + spent[key] * gains[stat];
      value.classList.toggle("boosted", spent[key] > 0);
      document.getElementById(key + "-minus").disabled = spent[key] === 0;
      document.getElementById(key + "-plus").disabled = left === 0;
    }
  }
}

function changePoints(key, amount) {
  spent[key] += amount;
  sessionStorage.setItem(POINTS_KEY, JSON.stringify(spent));
  showPoints();
}

function addText(row, className, text) {
  const span = document.createElement("span");
  span.className = className;
  span.textContent = text;
  row.appendChild(span);
  return span;
}

function addButton(row, key, text, amount) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "stat-button";
  button.textContent = text;
  button.addEventListener("click", () => {
    changePoints(key, amount);
  });
  row.appendChild(button);
  return button;
}

// one line of the details: HP 160 [-] [+]
function addStatRow(details, operator, stat) {
  const key = operator + "-" + stat;
  if (!spent[key]) spent[key] = 0;

  const row = addText(details, "stat-row", "");
  addText(row, "stat-name", stat.toUpperCase());
  addText(row, "stat-value", "").id = key + "-value";
  addButton(row, key, "-", -1).id = key + "-minus";
  addButton(row, key, "+", 1).id = key + "-plus";
}

function addDetails(card) {
  const operator = getOperator(card);

  const details = addText(card, "details", "");
  for (let i = 0; i < STAT_NAMES.length; i++) {
    addStatRow(details, operator, STAT_NAMES[i]);
  }
  // the card is a label, so stop clicks in here from also picking the operator
  details.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();
  });

  const close = document.createElement("button");
  close.type = "button";
  close.className = "details-close";
  close.textContent = "x";
  close.setAttribute("aria-label", "Close " + operator + " stats");
  close.addEventListener("click", () => {
    card.classList.remove("open");
  });
  details.appendChild(close);

  addHold(card);
}

// hold the picture: it dims, a ring fills up, then the details open
function addHold(card) {
  const portrait = card.querySelector(".portrait");
  const ring = addText(card, "stats-ring", "");
  ring.innerHTML =
    '<svg viewBox="0 0 36 36">' +
    '<circle class="ring-empty" cx="18" cy="18" r="15"></circle>' +
    '<circle class="ring-fill" cx="18" cy="18" r="15"></circle>' +
    '</svg>';

  let holdTimer = null;
  let justOpened = false;

  function stopHolding() {
    clearTimeout(holdTimer);
    card.classList.remove("holding");
  }

  portrait.addEventListener("pointerdown", event => {
    justOpened = false;
    if (event.button !== 0) return;      // left button or finger only
    card.classList.add("holding");
    holdTimer = setTimeout(() => {
      justOpened = true;
      stopHolding();
      card.classList.add("open");
    }, HOLD_TIME);
  });
  portrait.addEventListener("pointerup", stopHolding);
  portrait.addEventListener("pointerleave", stopHolding);
  portrait.addEventListener("pointercancel", stopHolding);

  // letting go after a hold also counts as a click: don't pick the operator.
  // true = runs before the card's other click code in main.js
  card.addEventListener("click", event => {
    if (justOpened) {
      justOpened = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);

  // no pop-up menu when holding on a phone
  portrait.addEventListener("contextmenu", event => {
    event.preventDefault();
  });
}

async function loadStats() {
  const response = await fetch("/api/stats");
  if (!response.ok) {
    pointsLeftText.textContent = "STATS UNAVAILABLE";
    return;
  }
  const result = await response.json();
  startPoints = result.skill_points;
  skillPoints = startPoints;
  gains = result.gains;
  baseStats = result.base_stats;

  for (let i = 0; i < cards.length; i++) {
    addDetails(cards[i]);
  }
  if (getPointsLeft() < 0) clearPoints();    // left over from a run with more points
  showPoints();
}

// take every point back
function clearPoints() {
  for (const key in spent) {
    spent[key] = 0;
  }
  sessionStorage.setItem(POINTS_KEY, JSON.stringify(spent));
}

document.getElementById("reset-points").addEventListener("click", () => {
  if (skillPoints === 0) return;             // the stats could not be loaded
  clearPoints();
  showPoints();
});

// a checkpoint was reached
export function addSkillPoints(amount) {
  if (skillPoints === 0) return;
  skillPoints += amount;
  showPoints();
}

// back to a new run: the extra points are gone
export function startOverPoints() {
  if (skillPoints === 0) return;
  skillPoints = startPoints;
  if (getPointsLeft() < 0) clearPoints();
  showPoints();
}

// the points to save with a build: only operators in the squad
export function getSquadPoints(squad) {
  const points = {};
  for (let i = 0; i < squad.length; i++) {
    for (let j = 0; j < STAT_NAMES.length; j++) {
      const key = squad[i] + "-" + STAT_NAMES[j];
      if (spent[key] > 0) points[key] = spent[key];
    }
  }
  return points;
}

// the squad's final stats for the battle, e.g. stats.rubina.atk = 14 + spent points
export function getBattleStats(squad) {
  const stats = {};
  for (let i = 0; i < squad.length; i++) {
    const operator = squad[i];
    if (!baseStats[operator]) continue;      // the stats could not be loaded
    stats[operator] = {};
    for (let j = 0; j < STAT_NAMES.length; j++) {
      const stat = STAT_NAMES[j];
      stats[operator][stat] = baseStats[operator][stat] + spent[operator + "-" + stat] * gains[stat];
    }
  }
  return stats;
}

loadStats();
