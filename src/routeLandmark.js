import * as THREE from 'three';

// A reusable overhead gate and road marking, placed in the sampled road frame.
export function addRouteLandmark(world, distance, kind = 'start', theme = 'meridian') {
  const group = new THREE.Group();
  world.getPositionAtDistance(distance, group.position);
  const tangent = world.getTangentAtDistance(distance);
  group.rotation.y = Math.atan2(tangent.x, tangent.z);
  const accent = theme === 'neon' ? 0xb574ff : theme === 'ember' ? 0xffa052 : 0x55d9df;
  const frame = new THREE.MeshStandardMaterial({ color: 0x263849, roughness: .7 });
  const light = new THREE.MeshBasicMaterial({ color: accent });
  const white = new THREE.MeshBasicMaterial({ color: 0xeaf3f5 });
  const black = new THREE.MeshBasicMaterial({ color: 0x18212a });
  const add = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  for (const x of [-10, 10]) {
    add(new THREE.BoxGeometry(1.2, 8, 1.5), frame, x, 4, 0);
    add(new THREE.BoxGeometry(.24, 6.8, 1.6), light, x, 4, 0);
  }
  add(new THREE.BoxGeometry(21, 2.2, 1.6), frame, 0, 8, 0);
  add(new THREE.BoxGeometry(21.3, .16, 1.7), light, 0, 9.1, 0);
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#172432'; ctx.fillRect(0, 0, 512, 96);
      ctx.fillStyle = '#edf8ff'; ctx.font = 'bold 56px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(kind === 'start' ? 'START' : 'FINISH', 256, 49);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      const sign = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
      for (const z of [-.82, .82]) {
        const panel = add(new THREE.PlaneGeometry(7, 1.65), sign, 0, 8, z);
        if (z < 0) panel.rotation.y = Math.PI;
      }
    }
  }
  for (const [parity, material] of [[0, black], [1, white]]) {
    const tiles = new THREE.InstancedMesh(new THREE.PlaneGeometry(.5, .5).rotateX(-Math.PI / 2), material, 28);
    const matrix = new THREE.Matrix4();
    let i = 0;
    for (let x = 0; x < 28; x++) for (let z = 0; z < 2; z++) {
      if ((x + z) % 2 !== parity) continue;
      tiles.setMatrixAt(i++, matrix.makeTranslation((x - 13.5) * .5, .055, (z - .5) * .5));
    }
    group.add(tiles);
  }
  world.root.add(group);
  return group;
}

export function removeRouteLandmark(group) {
  if (!group) return;
  const materials = new Set();
  group.traverse(node => {
    if (node.geometry) node.geometry.dispose();
    if (node.material) materials.add(node.material);
  });
  for (const material of materials) {
    material.map?.dispose();
    material.dispose();
  }
  group.removeFromParent();
}
