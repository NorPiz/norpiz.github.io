// The room at the start: my Astro drawing on a wall. You walk into it and fall on the road, like in Mario 64.
function makeGallery(calm) {
  const WALL = -7;
  const SIZE = 5;
  const STEPS = 0.7; // volume of the footsteps
  const MIDDLE = 3.4; // height of the middle of the painting
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#fff');
  const put = (mesh, x, y, z) => { mesh.position.set(x, y, z); scene.add(mesh); return mesh; };

  const floorLine = new THREE.Mesh(new THREE.BoxGeometry(200, 0.07, 0.1), flat('#111'));
  put(floorLine, 0, 0, WALL - 1.5);

  // the frame is drawn by hand: a square with wavy sides, and a wavy hole
  const wavy = (path, size) => {
    const points = [];
    for (let turn = 0; turn < 4; turn++) {
      for (let i = 0; i < 60; i++) {
        const along = i / 60;
        const wave = Math.sin(along * 6.283 * 3) + Math.sin(along * 6.283 * 5) * 0.5;
        const p = new THREE.Vector2((along - 0.5) * size, -size / 2 - wave * 0.09);
        points.push(p.rotateAround(new THREE.Vector2(), turn * Math.PI / 2));
      }
    }
    return path.setFromPoints(points);
  };
  const frame = (size, hole, depth, color) => {
    const shape = wavy(new THREE.Shape(), size);
    shape.holes.push(wavy(new THREE.Path(), hole));
    return new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), flat(color));
  };
  put(frame(SIZE + 1.2, SIZE - 0.3, 0.4, '#fff200'), 0, MIDDLE, WALL);
  // the pen lines: around it, and one in the middle of the wood
  put(frame(SIZE + 1.32, SIZE - 0.4, 0.38, '#111'), 0, MIDDLE, WALL);
  put(frame(SIZE + 0.4, SIZE + 0.32, 0.41, '#111'), 0, MIDDLE, WALL);

  const painting = put(new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE, 50, 50), flat('#fff')), 0, MIDDLE, WALL);
  const drawing = new THREE.TextureLoader().load('astro.jpg', () => { painting.material.map = drawing; painting.material.needsUpdate = true; });
  drawing.colorSpace = THREE.SRGBColorSpace;
  drawing.anisotropy = 16;

  // rings that start where he touches the painting. The edges stay in the frame.
  const still = painting.geometry.attributes.position.clone();
  const ring = { x: 0, y: 0, time: 0, force: 0.12 };
  const wobble = (dt) => {
    ring.time += dt;
    const p = painting.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = still.getX(i);
      const y = still.getY(i);
      const far = Math.hypot(x - ring.x, y - ring.y) || 1;
      const edge = Math.min(1, SIZE / 2 - Math.abs(x), SIZE / 2 - Math.abs(y));
      const wave = Math.sin(far * 7 - ring.time * 11) * ring.force * edge / (1 + far * 0.4);
      p.setXYZ(i, x + (x - ring.x) / far * wave * 0.15, y + (y - ring.y) / far * wave * 0.15, wave * 0.4);
    }
    p.needsUpdate = true;
  };

  const visitor = makeVisitor();
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.45, 24), new THREE.MeshBasicMaterial({ color: '#111', transparent: true, opacity: 0.25 }));
  shadow.rotation.x = -Math.PI / 2;
  scene.add(visitor, shadow);

  const visor = new THREE.Vector3(-0.2, MIDDLE + 0.33, WALL); // the star in the middle of the helmet
  const room = { scene, visitor, wall: WALL, dive: 0 };

  // footsteps in an empty room: a short knock of filtered noise, no sound file
  let ears;
  let left = false;
  const knock = () => {
    const now = ears.currentTime;
    const noise = ears.createBuffer(1, ears.sampleRate * 0.09, ears.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length) ** 4;
    const step = new AudioBufferSourceNode(ears, { buffer: noise });
    left = !left; // the two feet do not sound the same
    const filter = new BiquadFilterNode(ears, { type: 'lowpass', frequency: (left ? 650 : 520) + Math.random() * 80, Q: 4 });
    step.connect(filter).connect(new GainNode(ears, { gain: STEPS })).connect(ears.destination);
    step.start(now);
  };
  room.step = () => {
    ears ??= new AudioContext();
    if (ears.state === 'running') { knock(); return; }
    // the browser may keep the sound off until a finger is lifted, so forget the steps that are too old
    const asked = performance.now();
    ears.resume().then(() => { if (performance.now() - asked < 100) knock(); }).catch(() => {});
  };
  room.quiet = () => ears?.close();

  // the jump into the painting, from anywhere in the room
  room.leap = (me) => {
    if (room.dive) return;
    room.dive = 0.001;
    room.from = me.y;
    room.speed = Math.max(4, (me.z - WALL) / 0.6);
  };

  // moves everything, and says true once he is through the painting
  room.update = (dt, me, camera) => {
    if (me.z < WALL + 1.7) {
      if (calm) return true;
      room.leap(me);
    }
    if (room.dive) {
      room.dive += dt;
      const before = me.z;
      me.z -= dt * room.speed;
      me.y = room.from + (1.2 - room.from) * Math.min(1, Math.sin(Math.min(room.dive * 3, Math.PI / 2)));
      me.turn = Math.PI;
      if (before > WALL && me.z <= WALL) Object.assign(ring, { x: me.x, y: me.y + 1 - MIDDLE, time: 0, force: 0.9 });
    }
    if (!calm) wobble(dt);

    visitor.position.set(me.x, me.y, me.z);
    visitor.rotation.y = me.turn;
    visitor.pose(me.step, me.y > 0);
    shadow.position.set(me.x, 0.02, me.z);
    visitor.visible = shadow.visible = me.z > WALL - 1;

    // the camera follows him, then dives into the helmet
    const zoom = Math.max(0, Math.min(1, (room.dive - 0.6) / 1.4)) ** 2;
    const z = Math.max(me.z, WALL + 1.7);
    const phone = camera.aspect < 0.8;
    camera.position.set(me.x * 0.4, 3, z * 0.7 + (phone ? 10.5 : 7.5));
    camera.position.lerp(visor.clone().setZ(WALL + 1), zoom);
    camera.lookAt(new THREE.Vector3(me.x * 0.2, phone ? 1.9 : 2.4, WALL).lerp(visor, Math.min(1, zoom * 3)));
    return room.dive > 2;
  };
  return room;
}
