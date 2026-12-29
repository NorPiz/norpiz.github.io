// The shops, in the order you meet them. Add a line here and a <section> in index.html to add one.
const SHOPS = [
  { id: 'arcadium', sign: 'Arcadium Trip', color: '#52dc86', height: 3.8, clip: 'video/arcadium.mp4' },
  { id: 'reorbit', sign: 'Re-Orbit', color: '#fff200', height: 3.4, poster: 'reorbit.jpg', clip: 'video/reorbit.mp4' },
  { id: 'darts', sign: 'Darts VR', color: '#f5533f', height: 4.2, poster: 'saloon.jpg', clip: 'video/darts.mp4' },
  { id: 'haunts', sign: 'What Haunts Us', color: '#4b86f5', height: 3.6, poster: 'haunts.jpg', clip: 'video/haunts.mp4' },
  { id: 'ragdoll', sign: 'Ragdoll', color: '#52dc86', height: 3.2, clip: 'video/ragdoll.mp4' },
  { id: 'music', sign: 'Music', color: '#fff200', height: 4 },
  { id: 'email', sign: 'Email', color: '#f5533f', height: 3 },
];
const GAP = 15;
const ROAD = 9;
SHOPS.forEach((shop, i) => { shop.side = i % 2 ? 1 : -1; shop.z = -14 - i * GAP; });

const canvas = document.getElementById('road');
const mode = document.getElementById('mode');
const textMode = (on) => {
  document.body.classList.toggle('text', on);
  mode.textContent = on ? 'Walk the road' : 'Text version';
};
mode.onclick = () => textMode(!document.body.classList.contains('text'));

function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#fff');
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 600);

  const texture = (source) => {
    const t = typeof source === 'string' ? new THREE.TextureLoader().load(source) : new THREE.CanvasTexture(source);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 16;
    return t;
  };
  const draw = (w, h, fn) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    fn(c.getContext('2d'));
    return texture(c);
  };

  // wobbly stripes like in my astronaut drawing
  const stripeEdge = (w, h, count, margin) => (i, y) => {
    const width = (w - margin * 2) / count;
    return margin + i * width + (Math.sin(y / h * 6.283 + i * 2) + Math.sin(y / h * 12.566 + i * 5) * 0.6) * width * 0.1;
  };
  const drawStripes = (w, h, colors, margin, line) => draw(w, h, (c) => {
    const edge = stripeEdge(w, h, colors.length, margin);
    c.lineWidth = line;
    for (let i = 0; i <= colors.length; i++) {
      c.beginPath();
      for (let y = 0; y <= h; y += 8) c.lineTo(edge(i, y), y);
      if (colors[i]) {
        c.save();
        for (let y = h; y >= 0; y -= 8) c.lineTo(edge(i + 1, y), y);
        c.fillStyle = colors[i]; c.fill(); c.restore();
      }
    }
    for (let i = 0; i <= colors.length; i++) {
      c.beginPath();
      for (let y = 0; y <= h; y += 8) c.lineTo(edge(i, y), y);
      c.strokeStyle = '#111'; c.stroke();
    }
  });

  // road and horizon
  const roadColors = ['#fff200', '#f5533f', '#4b86f5', '#fff200', '#52dc86', '#f5533f'];
  const stripes = drawStripes(1024, 2048, roadColors, 40, 13);
  stripes.wrapT = THREE.RepeatWrapping;
  stripes.repeat.y = 20;
  const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD, 500, 6, 250), new THREE.MeshBasicMaterial({ map: stripes, transparent: true }));
  road.rotation.x = -Math.PI / 2;
  road.position.z = -230;
  road.frustumCulled = false;
  scene.add(road);

  // the stripes sway slowly from side to side
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const flatRoad = road.geometry.attributes.position.clone();
  let time = 0;
  const sway = (x, z) => (calm ? 0 : Math.sin(z * 0.4 + time * 1.6 + x * 0.7) * 0.22);
  const swayRoad = () => {
    const p = road.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = flatRoad.getX(i);
      p.setX(i, x + sway(x, road.position.z - flatRoad.getY(i)));
    }
    p.needsUpdate = true;
  };

  // which stripe is under this point
  const edgeOfRoad = stripeEdge(1024, 2048, roadColors.length, 40);
  const colorAt = (x, z) => {
    const across = ((x - sway(x, z)) / ROAD + 0.5) * 1024;
    const along = (250 + road.position.z - z) / 25;
    const y = (1 - (along - Math.floor(along))) * 2048;
    let i = 0;
    while (i < roadColors.length - 1 && across > edgeOfRoad(i + 1, y)) i++;
    return roadColors[i];
  };

  // drops of paint kicked up by the feet, in the colour of the stripe
  const drops = Array.from({ length: 24 }, () => {
    const drop = round(new THREE.SphereGeometry(0.14, 12, 10), '#fff', 0.03);
    drop.life = 0;
    drop.speed = new THREE.Vector3();
    scene.add(drop);
    return drop;
  });
  let nextDrop = 0;
  const splash = (x, z, count) => {
    for (let i = 0; i < count && !calm && !room; i++) {
      const drop = drops[nextDrop++ % drops.length];
      drop.material.color.set(colorAt(x, z));
      drop.position.set(x + (Math.random() - 0.5) * 0.5, 0.1, z + (Math.random() - 0.5) * 0.3);
      drop.speed.set((Math.random() - 0.5) * 3, 2 + Math.random() * 1.5, (Math.random() - 0.5) * 3);
      drop.life = 1;
    }
  };
  const moveDrops = (dt) => {
    for (const drop of drops) {
      drop.life = Math.max(0, drop.life - dt * 1.6);
      drop.visible = drop.life > 0;
      drop.scale.setScalar(Math.max(0.01, drop.life));
      drop.speed.y -= 9 * dt;
      drop.position.addScaledVector(drop.speed, dt);
      drop.position.y = Math.max(0.05, drop.position.y);
    }
  };
  const horizon = new THREE.Mesh(new THREE.BoxGeometry(2000, 0.9, 0.1), flat('#111'));
  horizon.position.z = -480;
  scene.add(horizon);

  // shops: only a front, held up by two planks
  const white = flat('#fff');
  const lettering = (text) => {
    const map = draw(1080, 180, (c) => {
      c.font = "800 130px 'Shantell Sans', Arial";
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#111';
      c.fillText(text, 540, 98, 1040);
    });
    return new THREE.Mesh(new THREE.PlaneGeometry(5.4, 0.9), new THREE.MeshBasicMaterial({ map, transparent: true }));
  };
  // Music: a record, it turns when the music plays
  const makeRecord = () => {
    const record = new THREE.Group();
    const disc = record.disc = new THREE.Group();
    const side = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.1, 48), flat('#111'));
    side.rotation.x = Math.PI / 2;
    const map = draw(512, 512, (c) => {
      const ring = (r, from = 0, to = 7) => { c.beginPath(); c.arc(256, 256, r, from, to); };
      c.fillStyle = '#111'; c.fillRect(0, 0, 512, 512);
      c.lineWidth = 5; c.strokeStyle = '#555';
      for (const r of [130, 160, 190, 220]) { ring(r); c.stroke(); }
      c.strokeStyle = '#fff';
      for (const r of [145, 175, 205]) for (const a of [0.5, 0.5 + Math.PI]) { ring(r, a, a + 0.5); c.stroke(); }
      c.save(); ring(100); c.clip();
      ['#fff200', '#f5533f', '#4b86f5', '#52dc86'].forEach((color, i) => { c.fillStyle = color; c.fillRect(156 + i * 50, 156, 50, 200); });
      c.restore();
      ring(16); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 8; c.strokeStyle = '#111'; c.stroke();
    });
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.98, 48), new THREE.MeshBasicMaterial({ map }));
    face.position.z = 0.06;
    disc.add(side, face);
    record.add(disc);
    return record;
  };

  // Email: an envelope, the flap opens and the letter comes out
  const makeEnvelope = (color) => {
    const envelope = new THREE.Group();
    const folds = draw(460, 240, (c) => {
      c.fillStyle = '#fff'; c.fillRect(0, 0, 460, 240);
      c.lineWidth = 9; c.strokeStyle = '#111';
      c.beginPath(); c.moveTo(0, 240); c.lineTo(230, 90); c.lineTo(460, 240); c.stroke();
    });
    const lines = draw(400, 220, (c) => {
      c.fillStyle = '#fff200'; c.fillRect(0, 0, 400, 220);
      c.lineWidth = 10; c.strokeStyle = '#111';
      for (const [y, end] of [[45, 340], [85, 360], [125, 250]]) { c.beginPath(); c.moveTo(45, y); c.lineTo(end, y); c.stroke(); }
    });
    const triangle = draw(460, 150, (c) => {
      c.beginPath(); c.moveTo(5, 5); c.lineTo(230, 140); c.lineTo(455, 5); c.closePath();
      c.fillStyle = color; c.fill(); c.lineWidth = 10; c.lineJoin = 'round'; c.strokeStyle = '#111'; c.stroke();
    });
    const letter = envelope.letter = box(2, 1.1, 0.02, new THREE.MeshBasicMaterial({ map: lines }));
    letter.position.z = -0.1;
    // the flap turns around the top edge, from the front of the letter to behind it
    const flap = envelope.flap = new THREE.Group();
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.78), new THREE.MeshBasicMaterial({ map: triangle, transparent: true, side: THREE.DoubleSide }));
    paper.position.set(0, -0.39, 0.2);
    flap.position.y = 0.62;
    flap.add(paper);
    envelope.add(box(2.3, 1.2, 0.06, new THREE.MeshBasicMaterial({ map: folds })), letter, flap);
    return envelope;
  };

  for (const shop of SHOPS) {
    const g = new THREE.Group();
    const h = shop.height;
    const put = (mesh, x, y, z) => { mesh.position.set(x, y, z); g.add(mesh); return mesh; };
    put(box(5, h, 0.15, white), 0, h / 2, 0);
    put(box(5.4, 0.9, 0.2, flat(shop.color)), 0, h + 0.3, 0.05);
    put(lettering(shop.sign), 0, h + 0.3, 0.17);
    put(box(1, 2, 0.06, flat(shop.color)), 1.6, 1, 0.17);
    put(box(0.08, 0.08, 0.08, white, 0.03), 1.28, 1, 0.26);
    let glass;
    if (shop.id === 'music') shop.panel = makeRecord();
    else if (shop.id === 'email') shop.panel = makeEnvelope(shop.color);
    else shop.panel = glass = box(2.7, 1.52, 0.06, shop.poster ? new THREE.MeshBasicMaterial({ map: texture(shop.poster) }) : flat('#d5dadb'));
    g.add(shop.panel);
    Object.assign(shop.panel, { tall: 1, open: 0, speed: 0, unfold: 0 }); // moved by movePanels
    if (shop.clip && !calm) {
      const video = shop.video = document.createElement('video');
      video.muted = video.loop = video.playsInline = true;
      video.preload = 'none';
      video.src = shop.clip;
      // the poster stays until the clip really plays, then the window takes the shape of the clip
      video.addEventListener('playing', () => {
        const map = new THREE.VideoTexture(video);
        map.colorSpace = THREE.SRGBColorSpace;
        map.needsUpdate = true;
        glass.material = new THREE.MeshBasicMaterial({ map });
        glass.tall = 2.7 * video.videoHeight / video.videoWidth / 1.52;
      }, { once: true });
    }
    for (const x of [-1.8, 1.8]) put(box(0.14, h * 1.1, 0.14, white, 0.03), x, h * 0.45, -h * 0.22 - 0.25).rotation.x = 0.4;
    g.position.set(shop.side * 7.4, 0, shop.z);
    g.rotation.y = -shop.side * 0.6;
    scene.add(g);
  }

  // from far away the fronts are empty. The window, record or envelope pops out when you come close, then floats a little
  const movePanels = (dt, near) => {
    for (const shop of SHOPS) {
      const panel = shop.panel;
      const goal = calm || shop === near ? 1 : 0;
      // a spring: it opens a bit too much and comes back
      panel.speed += ((goal - panel.open) * 90 - panel.speed * 11) * dt;
      panel.open = calm ? 1 : panel.open + panel.speed * dt;
      panel.visible = panel.open > 0.02;
      const open = Math.max(0.02, panel.open);
      const float = calm ? 0 : open;
      panel.scale.set(open * 1.15, open * 1.15 * panel.tall, open * 1.15);
      panel.position.set(-0.75, (shop.id === 'email' ? 1.2 : 1.7) + Math.sin(time * 1.8 + shop.z) * float * 0.05, 0.17 + open * 0.4);
      panel.rotation.z = Math.cos(time * 1.3 + shop.z) * float * 0.02;

      if (panel.disc && playing && !calm) panel.disc.rotation.z -= dt * 2; // playing comes from music.js
      if (panel.flap) {
        panel.unfold = calm ? 1 : panel.unfold + (goal - panel.unfold) * Math.min(1, dt * 4);
        panel.flap.rotation.x = -Math.PI * panel.unfold;
        panel.letter.position.y = panel.unfold * 0.5;
      }
    }
  };

  const backpack = drawStripes(256, 256, ['#fff200', '#f5533f', '#4b86f5', '#52dc86'], 0, 8);
  const astronaut = makeAstronaut(texture('visor.jpg'), backpack);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24), new THREE.MeshBasicMaterial({ color: '#111', transparent: true, opacity: 0.25 }));
  shadow.rotation.x = -Math.PI / 2;
  scene.add(astronaut, shadow);

  // ---- walking
  const me = { x: 0, y: 0, z: 0, fall: 0, turn: Math.PI, step: 0, target: null };

  // you start in front of the painting (gallery.js), then fall from the sky
  let room = makeGallery(calm);
  let falling = false;
  let high = 0; // how far up the camera is during the fall
  const leaveRoom = (fromSky) => {
    me.target = room.next; // the shop of the link, if there was one
    room.quiet();
    room = null;
    music.waits = false;
    first(); // the music, in music.js
    falling = fromSky && !calm;
    high = falling ? 16 : 0;
    Object.assign(me, { x: 0, y: high, z: 0, fall: 0, turn: 0 });
  };
  const END = SHOPS[SHOPS.length - 1].z - 8;

  // the finish line, and far behind it the volume of the music: the knob follows the astronaut
  const checks = draw(1024, 128, (c) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, 1024, 128);
    c.fillStyle = '#111';
    for (let i = 0; i < 32; i++) if ((i + (i >> 4)) % 2) c.fillRect(i % 16 * 64, (i >> 4) * 64, 64, 64);
    c.lineWidth = 12; c.strokeStyle = '#111'; c.strokeRect(0, 0, 1024, 128);
  });
  const finish = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 1.1), new THREE.MeshBasicMaterial({ map: checks }));
  finish.rotation.x = -Math.PI / 2;
  finish.position.set(0, 0.01, END + 0.3);
  const board = new THREE.Group();
  const hang = (mesh, x, y, z) => { mesh.position.set(x, y, z); board.add(mesh); return mesh; };
  for (const x of [-4, 4]) hang(box(0.25, 4, 0.2, white), x, 2, -0.2);
  hang(box(9.4, 2.4, 0.2, white), 0, 4, 0);
  hang(box(9.4, 1.1, 0.25, flat('#4b86f5')), 0, 5.7, 0);
  hang(lettering('Volume'), 0, 5.7, 0.2);
  hang(new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.14, 0.05), flat('#111')), 0, 4, 0.15);
  const knob = hang(box(0.6, 1.3, 0.2, flat('#fff200')), 0, 4, 0.35);
  board.position.z = END - 18;
  scene.add(finish, board);
  const held = new Set();
  const finger = { down: false, x: 0, z: 0, time: 0 };
  let look = 0;
  let started = false;
  let clipOn;
  let onLine = false;

  const bubble = document.getElementById('bubble');
  let bubbleTimer;
  const say = (text) => {
    bubble.textContent = text;
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => { bubble.textContent = ''; }, 4000);
  };
  let spam = 0;
  let lastPress = 0;

  const jump = () => {
    const now = performance.now();
    if (now - lastPress > 1000) spam = 0;
    lastPress = now;
    const isGrounded = me.y === 0;
    if (isGrounded) { me.fall = 7; me.y = 0.01; return; }
    spam++;
    if (spam === 3) say('yeah... isGrounded = false');
  };

  let tabbed = false;
  addEventListener('keydown', (e) => {
    tabbed = e.code === 'Tab';
    if (document.body.classList.contains('text') || e.target.closest?.('select') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Space' && !e.target.closest?.('a, button')) { e.preventDefault(); if (!e.repeat) jump(); }
    if (e.code.startsWith('Arrow') || /^Key[WASD]$/.test(e.code)) { e.preventDefault(); held.add(e.code); }
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => {
    held.clear(); finger.down = false;
    // a click on the music player takes the keyboard, so take it back to keep walking (not after Tab)
    if (document.activeElement.tagName === 'IFRAME' && !tabbed) setTimeout(() => canvas.focus());
  });

  const point = (e) => {
    const p = (room ? room.visitor : astronaut).position.clone().setY(1).project(camera);
    const dx = e.clientX - (p.x + 1) / 2 * innerWidth;
    const dy = e.clientY - (1 - p.y) / 2 * innerHeight;
    const far = Math.hypot(dx, dy);
    finger.x = far > 25 ? dx / far : 0;
    finger.z = far > 25 ? dy / far : 0;
  };
  // the volume can be dragged from anywhere on the road, even from very far
  const aim = new THREE.Raycaster();
  const aimAt = (e) => aim.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera);
  const front = new THREE.Plane(new THREE.Vector3(0, 0, 1), -board.position.z);
  const slide = (e) => {
    aimAt(e);
    const hit = aim.ray.intersectPlane(front, new THREE.Vector3());
    if (hit) music.volume = Math.max(0, Math.min(100, (hit.x / 6.8 + 0.5) * 100));
  };
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    aimAt(e);
    finger.slides = !room && aim.intersectObject(board).length > 0;
    if (finger.slides) { slide(e); return; }
    finger.down = true; finger.time = performance.now(); point(e);
  };
  canvas.onpointermove = (e) => { if (finger.slides) slide(e); else if (finger.down) point(e); };
  canvas.onpointercancel = () => { finger.down = finger.slides = false; };
  canvas.onpointerup = () => {
    if (finger.down && performance.now() - finger.time < 180) jump();
    finger.down = finger.slides = false;
  };

  for (const link of document.querySelectorAll('nav a')) {
    link.onclick = (e) => {
      if (document.body.classList.contains('text')) return;
      e.preventDefault();
      const shop = SHOPS.find((s) => '#' + s.id === link.getAttribute('href'));
      const target = { x: shop.side * 1.2, z: shop.z + (camera.aspect < 0.8 ? 7.5 : 5) };
      // from the room, a link jumps into the painting first
      if (room && !calm) { room.next = target; room.leap(me); return; }
      if (room) leaveRoom(false);
      me.target = target;
      if (calm) { me.x = me.target.x; me.z = me.target.z; }
    };
  }

  function show(id) {
    if (document.getElementById(id)?.classList.contains('here')) return;
    document.querySelector('section.here')?.classList.remove('here');
    if (id) document.getElementById(id).classList.add('here');
    for (const a of document.querySelectorAll('nav a')) {
      if (a.getAttribute('href') === '#' + id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    }
  }

  function placeBubble() {
    if (!bubble.textContent) return;
    camera.updateMatrixWorld();
    const head = new THREE.Vector3(me.x, me.y + 2.4, me.z).project(camera);
    const half = bubble.offsetWidth / 2 + 12;
    bubble.style.left = Math.max(half, Math.min(innerWidth - half, (head.x + 1) / 2 * innerWidth)) + 'px';
    bubble.style.top = (1 - head.y) / 2 * innerHeight + 'px';
  }

  function update(dt) {
    const oldX = me.x;
    const key = (a, b) => (held.has(a) || held.has(b) ? 1 : 0);
    let dx = key('ArrowRight', 'KeyD') - key('ArrowLeft', 'KeyA');
    let dz = key('ArrowDown', 'KeyS') - key('ArrowUp', 'KeyW');
    let speed = 6;
    // a short press is a jump, so wait a little before walking
    if (finger.down && performance.now() - finger.time > 180) { dx = finger.x; dz = finger.z; }
    if (room?.dive) dx = dz = 0;
    if (dx || dz) me.target = null;
    if (me.target) {
      dx = me.target.x - me.x; dz = me.target.z - me.z;
      const left = Math.hypot(dx, dz);
      speed = Math.min(16, 4 + left);
      if (left < 0.2) { me.target = null; dx = dz = 0; }
    }
    const length = Math.hypot(dx, dz);
    if (length) {
      const move = Math.min(speed * dt, me.target ? length : Infinity);
      me.x += dx / length * move;
      me.z += dz / length * move;
      const side = room ? 1.8 : 3.7;
      me.x = Math.max(-side, Math.min(side, me.x));
      me.z = Math.max(room ? room.wall : END, Math.min(3, me.z));
      const angle = Math.atan2(dx, dz) - me.turn;
      me.turn += Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, dt * 12);
      const before = me.step;
      me.step += dt * (6 + speed);
      // each time a foot lands: a splash on the road, a sound in the room
      if (me.y === 0 && Math.floor(before / Math.PI) !== Math.floor(me.step / Math.PI)) { if (room) room.step(); else splash(me.x, me.z, 3); }
      started = true;
    } else {
      me.step = 0;
    }
    if (me.y > 0) {
      me.fall -= 18 * dt; me.y = Math.max(0, me.y + me.fall * dt);
      if (me.y === 0) { splash(me.x, me.z, falling ? 24 : 10); falling = false; }
    }

    if (room) {
      show(room.dive ? null : 'hello');
      const through = room.update(dt, me, camera);
      placeBubble();
      if (!through) return;
      leaveRoom(true);
    }
    high += ((falling ? me.y : 0) - high) * Math.min(1, dt * 9);

    time += dt;
    swayRoad();
    moveDrops(dt);

    astronaut.position.set(me.x, me.y, me.z);
    astronaut.rotation.y = me.turn;
    astronaut.pose(me.step, me.y > 0);
    shadow.position.set(me.x, 0.02, me.z);

    // walking on the finish line pushes the volume, left is quiet and right is loud
    const wasOnLine = onLine;
    onLine = me.z < END + 1.2;
    if (onLine && !wasOnLine) say('why are you trying to touch the volume slider?');
    if (onLine) music.volume = Math.max(0, Math.min(100, music.volume + (me.x - oldX) / 5.2 * 100));
    knob.position.x = (music.volume / 100 - 0.5) * 6.8;

    const shop = SHOPS.find((s) => me.z < s.z + 8 && me.z > s.z - 3);
    show(shop ? shop.id : started ? null : 'hello');
    movePanels(dt, shop);

    // only the clip of the shop you stand at, not the ones a link runs past
    const clip = me.target || document.body.classList.contains('text') ? undefined : shop?.video;
    if (clip !== clipOn) { clipOn?.pause(); clip?.play().catch(() => {}); clipOn = clip; }

    const phone = camera.aspect < 0.8;
    const back = phone ? 9.5 : 7.5;
    look += ((shop ? shop.side : 0) - look) * Math.min(1, dt * 3);
    camera.position.set(me.x * 0.5 - look * 1.2, 3.1 + high, me.z + back);
    camera.lookAt(me.x * 0.5 + look * (phone ? 3.1 : 1.8), (phone ? 0.9 : 1.5) + high * 0.75, me.z - 4);

    placeBubble();
  }

  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();

  let last = 0;
  renderer.setAnimationLoop((now) => {
    update(Math.min(0.05, (now - last) / 1000));
    last = now;
    renderer.render(room ? room.scene : scene, camera);
  });
}

// wait for the sign lettering, but not forever
Promise.race([document.fonts.load("800 130px 'Shantell Sans'"), new Promise((ok) => setTimeout(ok, 1500))])
  .catch(() => {})
  .then(() => { try { start(); } catch (error) { console.error(error); textMode(true); mode.hidden = true; } });
