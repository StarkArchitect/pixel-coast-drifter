// src/world/props.js - Instanced palms, pines, flowers and drifting clouds.
import * as THREE from "three";
function random(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}
function nearRoad(x, z, curve, sample, limit) {
  for (let i = 0; i < sample.length; i++) {
    const dx = x - sample[i].x;
    const dz = z - sample[i].z;
    if (dx * dx + dz * dz < limit * limit) return true;
  }
  return false;
}
export function createProps(scene, island) {
  const rng = random(918273);
  const roadSamples = [];
  for (let i = 0; i < 120; i++) roadSamples.push(island.roadCurve.getPointAt(i / 120));
  const dummy = new THREE.Object3D();
  const trunks = [], crowns = [], flowers = [], rocks = [];
  for (let i = 0; i < 420; i++) {
    const angle = rng() * Math.PI * 2;
    const radius = 8 + Math.sqrt(rng()) * 43;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (Math.abs(x - 36) < 7 || nearRoad(x, z, island.roadCurve, roadSamples, 5.4)) continue;
    const y = island.terrainHeight(x, z);
    if (y < 0.25) continue;
    const scale = 0.7 + rng() * 0.65;
    const treeType = rng();
    trunks.push({ x, y, z, scale, rot: rng() * 6.28 });
    crowns.push({ x, y, z, scale, rot: rng() * 6.28, type: treeType });
    if (rng() > 0.58) flowers.push({ x: x + rng() * 2 - 1, y, z: z + rng() * 2 - 1, scale: 0.4 + rng() * 0.5 });
  }
  const trunkMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.16, 0.26, 1.3, 5),
    new THREE.MeshStandardMaterial({ color: 0x765d42, roughness: 1, flatShading: true }),
    trunks.length
  );
  const crownMesh = new THREE.InstancedMesh(
    new THREE.ConeGeometry(1.55, 3.6, 5),
    new THREE.MeshStandardMaterial({ color: 0x39775f, roughness: 1, flatShading: true }),
    crowns.length
  );
  trunks.forEach((tree, i) => {
    dummy.position.set(tree.x, tree.y + 0.65 * tree.scale, tree.z);
    dummy.rotation.set(0, tree.rot, 0);
    dummy.scale.set(tree.scale, tree.scale, tree.scale);
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(i, dummy.matrix);
  });
  crowns.forEach((tree, i) => {
    dummy.position.set(tree.x, tree.y + 2.45 * tree.scale, tree.z);
    dummy.rotation.set(0, tree.rot, 0);
    dummy.scale.set(tree.scale, tree.scale, tree.scale);
    dummy.updateMatrix();
    crownMesh.setMatrixAt(i, dummy.matrix);
    if (tree.type > 0.86) crownMesh.setColorAt(i, new THREE.Color(0x759b78));
    else if (tree.type < 0.18) crownMesh.setColorAt(i, new THREE.Color(0x2f6657));
  });
  trunkMesh.instanceMatrix.needsUpdate = true;
  crownMesh.instanceMatrix.needsUpdate = true;
  scene.add(trunkMesh, crownMesh);

  const flowerMesh = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.23, 0),
    new THREE.MeshStandardMaterial({ color: 0xe2c58b, roughness: 1, flatShading: true }),
    flowers.length
  );
  flowers.forEach((flower, i) => {
    dummy.position.set(flower.x, flower.y + 0.18, flower.z);
    dummy.scale.setScalar(flower.scale);
    dummy.rotation.set(0, rng() * 6.28, 0);
    dummy.updateMatrix();
    flowerMesh.setMatrixAt(i, dummy.matrix);
  });
  scene.add(flowerMesh);

  const cloudGeometry = new THREE.SphereGeometry(1.2, 6, 4);
  const cloudMesh = new THREE.InstancedMesh(
    cloudGeometry,
    new THREE.MeshBasicMaterial({ color: 0xf4ead4 }),
    76
  );
  for (let i = 0; i < 76; i++) {
    dummy.position.set((rng() - 0.5) * 115, 12 + rng() * 8, (rng() - 0.5) * 105);
    dummy.scale.set(1.4 + rng() * 2.4, 0.45 + rng() * 0.45, 1.0 + rng() * 1.8);
    dummy.rotation.set(0, rng() * 6.28, 0);
    dummy.updateMatrix();
    cloudMesh.setMatrixAt(i, dummy.matrix);
  }
  scene.add(cloudMesh);

  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(5.2, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xf5ca8b })
  );
  sun.position.set(-35, 24, -62);
  scene.add(sun);

  const rockMesh = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ color: 0x8a9480, roughness: 1, flatShading: true }),
    38
  );
  for (let i = 0; i < 38; i++) {
    const a = rng() * Math.PI * 2;
    const r = 42 + rng() * 8;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    dummy.position.set(x, island.terrainHeight(x,z) + 0.45, z);
    dummy.scale.set(0.45 + rng() * 1.0, 0.5 + rng() * 1.1, 0.4 + rng() * 0.8);
    dummy.rotation.set(rng(), rng(), rng());
    dummy.updateMatrix();
    rockMesh.setMatrixAt(i, dummy.matrix);
  }
  scene.add(rockMesh);

  return {
    update(dt) {
      cloudMesh.position.x += dt * 0.38;
      if (cloudMesh.position.x > 70) cloudMesh.position.x = -70;
    }
  };
}