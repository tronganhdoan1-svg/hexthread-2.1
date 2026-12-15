const menuMusic = document.getElementById("bgm");
const menuMusicTimeKey = "hexthreadMenuMusicTime";
const savedMenuMusicTime = sessionStorage.getItem(menuMusicTimeKey);

function startMenuMusic() {
  if (savedMenuMusicTime !== null) {
    menuMusic.currentTime = Number(savedMenuMusicTime);
    sessionStorage.removeItem(menuMusicTimeKey);
  }

  menuMusic.play().catch(error => {
    console.warn("Couldn't play menu music:", error);
  });
}

if (menuMusic.readyState >= 1) startMenuMusic();
else menuMusic.addEventListener("loadedmetadata", startMenuMusic);

window.addEventListener("pagehide", () => {
  if (!menuMusic.paused) {
    sessionStorage.setItem(menuMusicTimeKey, menuMusic.currentTime);
  }
});
