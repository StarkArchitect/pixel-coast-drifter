// src/world/island.js - Seeded coastal island, ribbon road, river and bridge.
import * as THREE from "three";

export function terrainHeight(x, z) {
  const radius = Math.hypot(x, z);
  const mound = Math.max(0, 1 - radius / 58);
  const rolling = Math.sin(x * 0.17) * Math.cos(z * 0.13) * 0.27 + Math.sin((x + z) * 0.08) * 0.22;
  let height = -0.62 + mound * 4.35 + rolling * Math.min(1, mound * 2.4);
  if (Math.abs(x - 36) < 4.6) height = Math.min(height, -1.5);
  return Math.max(-2.8, height);
}

function pixelMaterial(material) {
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = shader => {
    if (previous) previous(shader);
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      "#include <color_fragment>\n" +
      "vec2 pc = mod(floor(gl_FragCoord.xy), 4.0);\n" +
      "float bayer = mod(pc.x * 2.0 + pc.y * 3.0 + pc.x * pc.y, 16.0) / 16.0 - 0.5;\n" +
      "diffuseColor.rgb = floor(diffuseColor.rgb * 7.0 + bayer) / 7.0;"
    );
  };
  material.customProgramCacheKey = () => "pc-palette-dither-v1";
  return material;
}

function makeRoad(curve, scene) {
  const segments = 260, halfWidth = 3.35;
  const positions = [], colors = [], indices = [];
  const lanePositions = [];
  const point = new THREE.Vector3(), tangent = new THREE.Vector3(), side = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPointAt(t, point);
    curve.getTangentAt(t, tangent);
    side.set(-tangent.z, 0, tangent.x).normalize();
    let y = terrainHeight(point.x, point.z) + 0.28;
    if (Math.abs(point.x - 36) < 6 && Math.abs(point.z) < 11) y = 1.78;
    const left = new THREE.Vector3(point.x - side.x * halfWidth, y, point.z - side.z * halfWidth);
    const right = new THREE.Vector3(point.x + side.x * halfWidth, y, point.z + side.z * halfWidth);
    positions.push(left.x,left.y,left.z,right.x,right.y,right.z);
    colors.push(1,1,1,1,1,1);
    if (i < segments) {
      const a = i * 2;
      indices.push(a,a+2,a+1,a+1,a+2,a+3);
    }
    if (i % 4 === 0 && i < segments) {
      const c = new THREE.Vector3(point.x, y + 0.035, point.z);
      const w = 0.12;
      const d = 0.75;
      lanePositions.push(
        c.x - side.x*w, c.y, c.z - side.z*w,
        c.x + side.x*w, c.y, c.z + side.z*w,
        c.x + tangent.x*d + side.x*w, c.y, c.z + tangent.z*d + side.z*w,
        c.x - tangent.x*d - side.x*w, c.y, c.z - tangent.z*d - side.z*w
      );
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const road = new THREE.Mesh(geometry, pixelMaterial(new THREE.MeshStandardMaterial({ color: 0x40515a, roughness: 1, flatShading: true })));
  road.receiveShadow = false;
  scene.add(road);

  const markGeometry = new THREE.BufferGeometry();
  const markIndices = [];
  for (let i = 0; i < lanePositions.length / 12; i++) {
    const b = i * 4;
    markIndices.push(b,b+1,b+2,b,b+2,b+3);
  }
  markGeometry.setAttribute("position", new THREE.Float32BufferAttribute(lanePositions, 3));
  markGeometry.setIndex(markIndices);
  markGeometry.computeVertexNormals();
  scene.add(new THREE.Mesh(markGeometry, new THREE.MeshBasicMaterial({ color: 0xd8d6b8, side: THREE.DoubleSide })));
  return road;
}

export function createIsland(scene) {
  const divisions = 112;
  const size = 58;
  const positions = [];
  const colors = [];
  const indices = [];
  const color = new THREE.Color();
  for (let z = 0; z <= divisions; z++) {
    for (let x = 0; x <= divisions; x++) {
      const px = -size + (x / divisions) * size * 2;
      const pz = -size + (z / divisions) * size * 2;
      const r = Math.hypot(px, pz);
      const y = terrainHeight(px, pz);
      positions.push(px, y, pz);
      if (y < -0.05 || r > 50) color.set(0xc6ad83);
      else if (y > 2.8) color.set(0x60796a);
      else if (y > 1.6) color.set(0x67946d);
      else color.set(0x81a978);
      const variation = 0.94 + ((x * 17 + z * 31) % 9) * 0.012;
      colors.push(color.r * variation, color.g * variation, color.b * variation);
      if (x < divisions && z < divisions) {
        const a = z * (divisions + 1) + x;
        const b = a + 1;
        const c = a + divisions + 1;
        const d = c + 1;
        indices.push(a,c,b,b,c,d);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const terrain = new THREE.Mesh(geometry, pixelMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true })));
  terrain.name = "procedural-island";
  scene.add(terrain);

  const ocean = new THREE.Mesh(
    new THREE.PlaneGeometry(260, 260, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x287f88, roughness: 0.28, metalness: 0.05 })
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -0.66;
  scene.add(ocean);

  const river = new THREE.Mesh(
    new THREE.PlaneGeometry(8.7, 125, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x4bb9ba, roughness: 0.18, metalness: 0.08, emissive: 0x0d4649, emissiveIntensity: 0.25 })
  );
  river.rotation.x = -Math.PI / 2;
  river.position.set(36, -0.48, 0);
  scene.add(river);

  const roadPoints = [
    [0,-37], [21,-32], [35,-16], [37,8], [28,30],
    [4,38], [-22,32], [-38,12], [-37,-12], [-22,-32]
  ].map(([x,z]) => new THREE.Vector3(x, 0, z));
  const roadCurve = new THREE.CatmullRomCurve3(roadPoints, true, "catmullrom", 0.25);
  makeRoad(roadCurve, scene);

  const bridge = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.62, 19), pixelMaterial(new THREE.MeshStandardMaterial({ color: 0x846e53, roughness: 1, flatShading: true })));
  deck.position.set(36, 1.33, 0);
  bridge.add(deck);
  const railMaterial = new THREE.MeshStandardMaterial({ color: 0xd7c49a, roughness: 1 });
  for (const x of [31.9, 40.1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.85, 18.5), railMaterial);
    rail.position.set(x, 1.95, 0);
    bridge.add(rail);
  }
  for (let z = -8; z <= 8; z += 2) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(8.15, 0.045, 0.12), new THREE.MeshBasicMaterial({ color: 0x5c503f }));
    plank.position.set(36, 1.66, z);
    bridge.add(plank);
  }
  scene.add(bridge);

  return {
    terrain,
    roadCurve,
    terrainHeight,
    physicsVertices: new Float32Array(positions),
    physicsIndices: new Uint32Array(indices),
    islandRadius: 58
  };
}

export function distanceToRoad(position, curve) {
  const sample = new THREE.Vector3();
  let best = Infinity;
  for (let i = 0; i < 110; i++) {
    curve.getPointAt(i / 110, sample);
    const dx = position.x - sample.x;
    const dz = position.z - sample.z;
    const d = dx * dx + dz * dz;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}