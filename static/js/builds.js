const buildList = document.getElementById("build-list");
const buildsStatus = document.getElementById("builds-status");

function createBuildCard(build) {
  const card = document.createElement("article");
  card.className = "build-card";

  const title = document.createElement("h2");
  title.textContent = build.name;
  card.appendChild(title);

  const creator = document.createElement("p");
  creator.className = "build-creator";
  creator.textContent = "Created by " + build.creator;
  card.appendChild(creator);

  const operators = document.createElement("p");
  operators.className = "build-operators";
  operators.textContent = build.operators.join(", ");
  card.appendChild(operators);

  const footer = document.createElement("div");
  footer.className = "build-footer";

  const likes = document.createElement("span");
  let likeLabel = " likes";
  if (build.like_count === 1) {
    likeLabel = " like";
  }
  likes.textContent = build.like_count + likeLabel;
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
    likeButton.disabled = true;
    fetch("/api/builds/" + build.id + "/like", {
      method: "POST"
    }).then(response => response.json().then(result => {
      if (!response.ok) {
        if (result.error) {
          buildsStatus.textContent = result.error;
        } else {
          buildsStatus.textContent = "Could not like this build.";
        }
        likeButton.disabled = false;
        return;
      }

      build.like_count += 1;
      likeLabel = " likes";
      if (build.like_count === 1) {
        likeLabel = " like";
      }
      likes.textContent = build.like_count + likeLabel;
      likeButton.textContent = "LIKED";
    }));
  });
  footer.appendChild(likeButton);
  card.appendChild(footer);

  return card;
}

function loadBuilds() {
  fetch("/api/builds").then(response => response.json().then(result => {
    if (!response.ok) {
      if (result.error) {
        buildsStatus.textContent = result.error;
      } else {
        buildsStatus.textContent = "Could not load community builds.";
      }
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
  }));
}

loadBuilds();
