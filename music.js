// Arcadium Trip in the background. It is the SoundCloud player of the Music shop, asked to play from here.
const player = document.querySelector('#music iframe');
const sound = document.getElementById('sound');
const SOUNDCLOUD = 'https://w.soundcloud.com';
const music = { volume: 40 }; // moved by the board behind the finish line, in road.js
const FADE = 4; // seconds, so it never jumps at anyone
let fade = 0;
let heard = 0;
let playing = false;
let ready = false;
let wanted = false;
let asked = false;

const tell = (method, value) => player.contentWindow.postMessage(JSON.stringify({ method, value }), SOUNDCLOUD);

const setMusic = (on) => {
  asked = true;
  wanted = on;
  player.loading = 'eager'; // nothing comes from SoundCloud before this, or before the Music shop
  if (ready) tell(on ? 'play' : 'pause');
};

addEventListener('message', (e) => {
  if (e.origin !== SOUNDCLOUD || e.source !== player.contentWindow) return;
  const { method } = JSON.parse(e.data);
  if (method === 'ready') {
    ready = true;
    for (const name of ['play', 'pause', 'finish']) tell('addEventListener', name);
    tell('setVolume', 0);
    if (wanted) tell('play');
  }
  // the button in the header says what the player really does
  if (method === 'play') { asked = playing = true; sound.textContent = 'Stop music'; }
  if (method === 'pause') { playing = false; fade = 0; sound.textContent = 'Play music'; }
  // loop, without a new fade
  if (method === 'finish') { fade = 1; tell('seekTo', 0); tell('play'); }
});

setInterval(() => {
  if (!ready) return;
  if (playing) fade = Math.min(1, fade + 0.05 / FADE);
  const volume = Math.round(music.volume * fade * fade);
  if (volume !== heard) { heard = volume; tell('setVolume', volume); }
}, 50);

sound.onclick = () => setMusic(sound.textContent === 'Play music');

// the first step, the first jump or the first click on the road or a shop link starts it, once
const first = () => { if (!asked && !document.body.classList.contains('text')) setMusic(true); };
document.getElementById('road').addEventListener('pointerup', first);
addEventListener('keydown', (e) => {
  if (/^(Arrow.*|Key[WASD]|Space)$/.test(e.code) && !e.target.closest?.('button')) first();
});
for (const link of document.querySelectorAll('nav a')) link.addEventListener('click', first);
