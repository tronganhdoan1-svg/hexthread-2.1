// Draws a build's squad as small portraits, with skill point tags underneath.
// Used by main.js (most popular build) and builds.js (community builds).

const STAT_NAMES = ["hp", "atk", "def", "spd"];

// a squad shows as "tester's squad" until its owner gives it a name
export function getTitle(build) {
  if (build.name.startsWith("Squad: ")) return build.creator + "'s squad";
  return build.name + " by " + build.creator;
}

// points looks like {"rubina-atk": 3, "rubina-spd": 1}
export function createSquad(operators, points) {
  const squad = document.createElement("div");
  squad.className = "squad";

  for (let i = 0; i < operators.length; i++) {
    const operator = operators[i];

    const member = document.createElement("div");
    member.className = "squad-member";

    const picture = document.createElement("img");
    picture.src = "/assets/portraits/" + operator + ".png";
    picture.alt = operator;
    picture.title = operator;      // the name still shows on hover
    member.appendChild(picture);

    for (let j = 0; j < STAT_NAMES.length; j++) {
      const amount = points[operator + "-" + STAT_NAMES[j]];
      if (amount > 0) {
        const tag = document.createElement("span");
        tag.className = "point-tag";
        tag.textContent = STAT_NAMES[j].toUpperCase() + "+" + amount;
        member.appendChild(tag);
      }
    }

    squad.appendChild(member);
  }

  return squad;
}
