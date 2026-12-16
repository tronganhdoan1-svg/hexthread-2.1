// This is just for saving the time for menu BGM so the flow isn't interrupted.


const menuMusic = document.getElementById("bgm");
const menuMusicTimeKey = "hexthreadMenuMusicTime";
const savedMenuMusicTime = sessionStorage.getItem(menuMusicTimeKey);

function startMenuMusic() {
  if (savedMenuMusicTime !== null) {
    menuMusic.currentTime = Number(savedMenuMusicTime);
    sessionStorage.removeItem(menuMusicTimeKey);
  }

  menuMusic.play();
}

if (menuMusic.readyState >= 1) startMenuMusic();
else menuMusic.addEventListener("loadedmetadata", startMenuMusic);

window.addEventListener("pagehide", () => {
  if (!menuMusic.paused) {
    sessionStorage.setItem(menuMusicTimeKey, menuMusic.currentTime);
  }
});
