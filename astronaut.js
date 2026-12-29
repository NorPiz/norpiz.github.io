// Flat colour + a slightly bigger black copy behind it = the pen line.
const flat = (color) => new THREE.MeshBasicMaterial({ color });
const black = new THREE.MeshBasicMaterial({ color: '#111', side: THREE.BackSide });

function box(w, h, d, material, line = 0.05) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.add(new THREE.Mesh(new THREE.BoxGeometry(w + line * 2, h + line * 2, d + line * 2), black));
  return mesh;
}

function round(geometry, color, line = 0.03) {
  const mesh = new THREE.Mesh(geometry, flat(color));
  const outline = geometry.clone();
  const p = outline.attributes.position;
  const n = outline.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    p.setXYZ(i, p.getX(i) + n.getX(i) * line, p.getY(i) + n.getY(i) * line, p.getZ(i) + n.getZ(i) * line);
  }
  mesh.add(new THREE.Mesh(outline, black));
  return mesh;
}

function makeAstronaut(visorDrawing, stripes) {
  const astronaut = new THREE.Group();
  const add = (mesh, x, y, z, parent = astronaut) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };

  add(round(new THREE.CapsuleGeometry(0.33, 0.35, 6, 16), '#b2bcbe'), 0, 0.85, 0);
  add(box(0.55, 0.62, 0.24, new THREE.MeshBasicMaterial({ map: stripes }), 0.03), 0, 0.92, -0.4);
  add(round(new THREE.SphereGeometry(0.52, 28, 20), '#b2bcbe'), 0, 1.68, 0);

  // the visor is my drawing, wrapped on the front of the helmet
  const visor = new THREE.SphereGeometry(0.535, 28, 16, Math.PI / 2 - 0.98, 1.96, 0.98, 1.16);
  add(new THREE.Mesh(visor, new THREE.MeshBasicMaterial({ map: visorDrawing })), 0, 1.68, 0);

  const limb = (x, y, radius, length, tip) => {
    const group = add(new THREE.Group(), x, y, 0);
    add(round(new THREE.CapsuleGeometry(radius, length, 4, 10), '#b2bcbe'), 0, -length / 2, 0, group);
    add(round(new THREE.SphereGeometry(radius * 1.2, 12, 10), tip), 0, -length - radius * 0.6, 0.03, group);
    return group;
  };
  const armL = limb(0.42, 1.08, 0.11, 0.26, '#fff200');
  const armR = limb(-0.42, 1.08, 0.11, 0.26, '#4b86f5');
  const legL = limb(0.17, 0.48, 0.13, 0.2, '#f5533f');
  const legR = limb(-0.17, 0.48, 0.13, 0.2, '#52dc86');
  armL.rotation.z = 0.3;
  armR.rotation.z = -0.3;

  astronaut.pose = (step, jumping) => {
    const swing = Math.sin(step) * 0.8;
    legL.rotation.x = jumping ? 0.5 : swing;
    legR.rotation.x = jumping ? -0.4 : -swing;
    armL.rotation.x = jumping ? -2.6 : -swing;
    armR.rotation.x = jumping ? -2.6 : swing;
  };
  return astronaut;
}
