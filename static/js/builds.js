import {createSquad, getTitle} from "./portraits.js";

const buildList = document.getElementById("build-list");
const buildsStatus = document.getElementById("builds-status");

function showLikes(likes, build) {
  if (build.like_count === 1) {
    likes.textContent = "1 like";
  } else {
    likes.textContent = build.like_count + " likes";
  }
}

async function likeBuild(build, likes, likeButton) {
  likeButton.disabled = true;
  const response = await fetch("/api/builds/" + build.id + "/like", {method: "POST"});
  const result = await response.json();
  if (!response.ok) {
    buildsStatus.textContent = result.error;
    likeButton.disabled = false;
    return;
  }
  build.like_count += 1;
  showLikes(likes, build);
  likeButton.textContent = "LIKED";
}

function addLink(row, text, url) {
  const link = document.createElement("a");
  link.className = "build-manage";
  link.textContent = text;
  link.href = url;
  row.appendChild(link);
}

function createBuildCard(build) {
  const card = document.createElement("article");
  card.className = "build-card";

  const title = document.createElement("h2");
  title.textContent = getTitle(build);
  card.appendChild(title);

  card.appendChild(createSquad(build.operators, build.points));

  const footer = document.createElement("div");
  footer.className = "build-footer";

  const likes = document.createElement("span");
  showLikes(likes, build);
  footer.appendChild(likes);

  const likeButton = document.createElement("button");
  likeButton.className = "build-like";
  if (build.liked) {
    likeButton.textContent = "LIKED";
    likeButton.disabled = true;
  } else {
    likeButton.textContent = "LIKE BUILD";
  }
  likeButton.addEventListener("click", () => {
    likeBuild(build, likes, likeButton);
  });
  footer.appendChild(likeButton);
  card.appendChild(footer);

  // players can only change their own builds
  if (build.mine) {
    const row = document.createElement("div");
    row.className = "build-owner";
    addLink(row, "RENAME", "/edit/" + build.id);
    addLink(row, "DELETE", "/delete/" + build.id);
    card.appendChild(row);
  }

  return card;
}

async function loadBuilds() {
  const response = await fetch("/api/builds");
  const result = await response.json();
  if (!response.ok) {
    buildsStatus.textContent = result.error;
    return;
  }

  if (result.builds.length === 0) {
    buildsStatus.textContent = "No community builds have been saved yet.";
    return;
  }

  buildsStatus.textContent = "";
  for (let i = 0; i < result.builds.length; i++) {
    buildList.appendChild(createBuildCard(result.builds[i]));
  }
}

loadBuilds();
