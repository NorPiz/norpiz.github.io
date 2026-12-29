// Arcadium Trip in the background. It is the SoundCloud player of the Music shop, asked to play from here.
const player = document.querySelector('#music iframe');
const sound = document.getElementById('sound');
const SOUNDCLOUD = 'https://w.soundcloud.com';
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
    tell('setVolume', 40);
    if (wanted) tell('play');
  }
  // the button in the header says what the player really does
  if (method === 'play') { asked = true; sound.textContent = 'Stop music'; }
  if (method === 'pause') { sound.textContent = 'Play music'; }
  if (method === 'finish') { tell('seekTo', 0); tell('play'); }
});

sound.onclick = () => setMusic(sound.textContent === 'Play music');

// the first click on the road or on a shop link starts it, once
const first = () => { if (!asked && !document.body.classList.contains('text')) setMusic(true); };
document.getElementById('road').addEventListener('pointerup', first);
for (const link of document.querySelectorAll('nav a')) link.addEventListener('click', first);
