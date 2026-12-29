// The music in the background. It is the SoundCloud player of the Music shop, asked to play from here.
const player = document.querySelector('#music iframe');
const sound = document.getElementById('sound');
const track = document.getElementById('track');
const SOUNDCLOUD = 'https://w.soundcloud.com';
const FIRST_TRACK = 2314601576; // Neon Frenzy Battle
const music = { volume: 40, waits: true }; // road.js moves the volume, and stops the wait once you are through the painting
const FADE = 4; // seconds, so it never jumps at anyone
let fade = 0;
let heard = 0;
let playing = false;
let loopedAt = 0;
let ready = false;
let wanted = false;
let asked = false;

const tell = (method, value) => player.contentWindow.postMessage(JSON.stringify({ method, value }), SOUNDCLOUD);
const playTrack = () => tell('skip', track.selectedIndex);

let begun = false;
const setMusic = (on) => {
  asked = true;
  wanted = on;
  player.loading = 'eager'; // nothing comes from SoundCloud before this, or before the Music shop
  if (!ready) return;
  if (on && !begun) playTrack(); else tell(on ? 'play' : 'pause');
};

addEventListener('message', (e) => {
  if (e.origin !== SOUNDCLOUD || e.source !== player.contentWindow) return;
  const { method, value } = JSON.parse(e.data);
  if (method === 'ready') {
    for (const name of ['play', 'pause', 'finish']) tell('addEventListener', name);
    tell('setVolume', 0);
    tell('getSounds');
  }
  // the list is whatever is on my SoundCloud
  if (method === 'getSounds') {
    track.replaceChildren(...value.map((s) => new Option(s.title, s.id, false, s.id === FIRST_TRACK)));
    ready = true;
    if (wanted) playTrack();
  }
  if (method === 'getCurrentSoundIndex') track.selectedIndex = value;
  // the button in the header says what the player really does
  if (method === 'play') {
    asked = playing = begun = true;
    sound.textContent = 'Stop music';
    tell('getCurrentSoundIndex');
  }
  if (method === 'pause') {
    playing = false;
    if (Date.now() - loopedAt > 2000) fade = 0;
    sound.textContent = 'Play music';
  }
  // the same track again, without a new fade (the player pauses a few times on the way)
  if (method === 'finish') { loopedAt = Date.now(); fade = 1; playTrack(); }
});

setInterval(() => {
  if (!ready) return;
  if (playing) fade = Math.min(1, fade + 0.05 / FADE);
  const volume = Math.round(music.volume * fade * fade);
  if (volume !== heard) { heard = volume; tell('setVolume', volume); }
}, 50);

sound.onclick = () => setMusic(sound.textContent === 'Play music');
track.onchange = () => {
  asked = wanted = true;
  fade = 0;
  if (ready) playTrack();
  // after the mouse, the arrow keys go back to walking
  if (!track.matches(':focus-visible')) track.blur();
};

// it starts once, when you go through the painting. The first step only loads the player, so it is ready.
// A browser wants a key, a click or a lifted finger before any sound, so these still count on the road.
const first = () => {
  if (asked || document.body.classList.contains('text')) return;
  player.loading = 'eager';
  if (!music.waits && navigator.userActivation?.hasBeenActive !== false) setMusic(true);
};
document.getElementById('road').addEventListener('pointerup', first);
addEventListener('keydown', (e) => {
  if (/^(Arrow.*|Key[WASD]|Space)$/.test(e.code) && !e.target.closest?.('button, select')) first();
});
for (const link of document.querySelectorAll('nav a')) link.addEventListener('click', first);
