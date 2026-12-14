// src/car-game.js - Forestline Infinite Drive: iPhone-first Three.js and Rapier driving game.
import * as THREE from "three";
import RAPIER from "@dimforge/rapier3d-compat";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import Stats from "three/addons/libs/stats.module.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { Sky } from "three/addons/objects/Sky.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const FIXED_DT = 1 / 60;
const CHUNK_LENGTH = 100;
const CHUNK_BACK = 1;
const CHUNK_AHEAD = 5;
const ROAD_WIDTH = 8.0;
const CAR_LENGTH = 4.5;
const CAR_WIDTH = 2.05;

const clamp = THREE.MathUtils.clamp;
function safeStorageGet(key, fallback) { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } }
function safeStorageSet(key, value) { try { localStorage.setItem(key, value); } catch {} }
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function roadCenter(z) {
  return Math.sin(z * 0.0032) * 16 + Math.sin(z * 0.0105 + 0.8) * 5.2 + Math.sin(z * 0.0011) * 12;
}
function roadSlope(z) {
  const e = 0.5;
  return (roadCenter(z + e) - roadCenter(z - e)) / (2 * e);
}
function terrainHeight(x, z) {
  const rolling = Math.sin(x * 0.032 + z * 0.004) * 1.1
    + Math.cos(z * 0.017 - x * 0.014) * 0.8
    + Math.sin(x * 0.008 + z * 0.008) * 2.15;
  const ridge = Math.pow(Math.max(0, Math.sin(x * 0.018 + z * 0.006)), 2) * 3.4;
  const valley = Math.cos(x * 0.012 - z * 0.003) * 1.1;
  return -0.65 + rolling + ridge + valley;
}
function roadHeight(z) {
  return terrainHeight(roadCenter(z), z) + 0.38;
}
function worldPosition(x, z, yOffset = 0) {
  return new THREE.Vector3(x, terrainHeight(x, z) + yOffset, z);
}
function disposeObject(root) {
  if (!root) return;
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  root.traverse((node) => {
    if (node.geometry) geometries.add(node.geometry);
    const mats = Array.isArray(node.material) ? node.material : node.material ? [node.material] : [];
    for (const mat of mats) {
      materials.add(mat);
      for (const value of Object.values(mat)) {
        if (value && value.isTexture) textures.add(value);
      }
    }
  });
  for (const tex of textures) tex.dispose();
  for (const mat of materials) mat.dispose();
  for (const geo of geometries) geo.dispose();
}

function makeTreeShadowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  gradient.addColorStop(0, "rgba(9, 16, 10, 0.46)");
  gradient.addColorStop(0.38, "rgba(12, 18, 11, 0.27)");
  gradient.addColorStop(0.72, "rgba(12, 18, 11, 0.08)");
  gradient.addColorStop(1, "rgba(12, 18, 11, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeDirtBumpTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#858585";
  ctx.fillRect(0, 0, 512, 512);
  const rng = seeded(38471);
  for (let i = 0; i < 26000; i++) {
    const value = Math.floor(70 + rng() * 150);
    ctx.fillStyle = "rgba(" + value + "," + value + "," + value + "," + (0.08 + rng() * 0.24) + ")";
    const radius = 0.3 + rng() * 2.1;
    ctx.beginPath();
    ctx.ellipse(rng() * 512, rng() * 512, radius * 1.8, radius, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 9);
  texture.anisotropy = 4;
  return texture;
}

function makeDirtTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#66503b";
  ctx.fillRect(0, 0, 512, 512);
  const rng = seeded(92731);
  for (let i = 0; i < 23000; i++) {
    const v = Math.floor(54 + rng() * 90);
    ctx.fillStyle = "rgba(" + v + "," + Math.floor(v * 0.79) + "," + Math.floor(v * 0.58) + "," + (0.04 + rng() * 0.16) + ")";
    const r = 0.3 + rng() * 2.8;
    ctx.beginPath();
    ctx.ellipse(rng() * 512, rng() * 512, r * 1.8, r, rng() * 3.14, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 55; i++) {
    ctx.strokeStyle = "rgba(30,24,18," + (0.025 + rng() * 0.055) + ")";
    ctx.lineWidth = 1 + rng() * 3;
    ctx.beginPath();
    const x = rng() * 512;
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + (rng() - 0.5) * 70, 150, x + (rng() - 0.5) * 80, 350, x + (rng() - 0.5) * 60, 512);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 9);
  texture.anisotropy = 4;
  return texture;
}

function makeGroundMaterial() {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide });
}

function makeWindMaterial(material, timeUniform) {
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader) => {
    if (previous) previous(shader);
    shader.uniforms.uForestWind = timeUniform;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      "#include <common>\nuniform float uForestWind;"
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nfloat windWeight = smoothstep(0.0, 0.9, position.y);\ntransformed.x += sin(uForestWind * 1.35 + position.x * 0.7 + position.z * 0.22) * 0.11 * windWeight;"
    );
  };
  material.customProgramCacheKey = () => "forestline-wind-v1";
  return material;
}

function makePineCrownGeometry() {
  const tiers = [
    { radius: 1.55, height: 2.65, y: 1.28, radial: 11 },
    { radius: 1.28, height: 2.45, y: 2.12, radial: 10 },
    { radius: 0.96, height: 2.18, y: 2.98, radial: 9 },
    { radius: 0.65, height: 1.86, y: 3.78, radial: 8 }
  ];
  const pieces = tiers.map(({ radius, height, y, radial }) => {
    const cone = new THREE.ConeGeometry(radius, height, radial, 2);
    cone.translate(0, y, 0);
    return cone;
  });
  const merged = mergeGeometries(pieces, false);
  pieces.forEach((geometry) => geometry.dispose());
  return merged;
}

function makeBroadleafGeometry() {
  const lobes = [
    [0, 2.55, 0, 1.28, 1.42, 1.2],
    [-0.78, 2.85, 0.05, 0.92, 1.05, 0.9],
    [0.74, 2.95, -0.12, 0.96, 1.0, 0.92],
    [0.08, 3.7, 0.18, 0.86, 1.05, 0.86],
    [-0.28, 2.15, 0.58, 0.8, 0.82, 0.76],
    [0.36, 2.28, -0.55, 0.78, 0.8, 0.82]
  ];
  const pieces = lobes.map(([x, y, z, sx, sy, sz]) => {
    const sphere = new THREE.IcosahedronGeometry(0.92, 1);
    sphere.scale(sx, sy, sz);
    sphere.translate(x, y, z);
    return sphere;
  });
  const merged = mergeGeometries(pieces, false);
  pieces.forEach((geometry) => geometry.dispose());
  return merged;
}

function makeGrassGeometry() {
  const positions = [];
  const indices = [];
  const bladeCount = 6;
  const levels = [
    { t: 0, width: 0.105, lean: 0 },
    { t: 0.34, width: 0.074, lean: 0.035 },
    { t: 0.72, width: 0.035, lean: 0.10 },
    { t: 1, width: 0.002, lean: 0.18 }
  ];
  for (let blade = 0; blade < bladeCount; blade++) {
    const angle = blade * (Math.PI * 2 / bladeCount) + (blade % 2) * 0.18;
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const px = -dz, pz = dx;
    const height = 0.42 + (blade % 3) * 0.12;
    const first = positions.length / 3;
    for (const level of levels) {
      const cx = dx * level.lean;
      const cz = dz * level.lean;
      positions.push(
        cx - px * level.width, level.t * height, cz - pz * level.width,
        cx + px * level.width, level.t * height, cz + pz * level.width
      );
    }
    for (let segment = 0; segment < levels.length - 1; segment++) {
      const a = first + segment * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function makeRoadShoulders(startZ, material) {
  const positions = [];
  const indices = [];
  const steps = 52;
  for (let side = -1; side <= 1; side += 2) {
    const base = positions.length / 3;
    for (let i = 0; i <= steps; i++) {
      const z = startZ + CHUNK_LENGTH * i / steps;
      const cx = roadCenter(z);
      const slope = roadSlope(z);
      const inv = 1 / Math.sqrt(slope * slope + 1);
      const sx = inv * side;
      const sz = -slope * inv * side;
      const y = roadHeight(z) + 0.012;
      for (const offset of [ROAD_WIDTH * 0.5 - 0.06, ROAD_WIDTH * 0.5 + 0.92]) {
        positions.push(cx + sx * offset, y, z + sz * offset);
      }
      if (i < steps) {
        const a = base + i * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

function makeRoadMesh(startZ, material) {
  const divisions = 52;
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= divisions; i++) {
    const z = startZ + CHUNK_LENGTH * i / divisions;
    const cx = roadCenter(z);
    const dx = roadSlope(z);
    const inv = 1 / Math.sqrt(dx * dx + 1);
    const sideX = inv;
    const sideZ = -dx * inv;
    const half = ROAD_WIDTH * 0.5;
    const y = roadHeight(z);
    positions.push(cx - sideX * half, y, z - sideZ * half);
    positions.push(cx + sideX * half, y, z + sideZ * half);
    uvs.push(0, i / divisions * 8, 1, i / divisions * 8);
    if (i < divisions) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}
function makeRutMesh(startZ, material) {
  const positions = [];
  const indices = [];
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const z = startZ + CHUNK_LENGTH * i / steps;
    const cx = roadCenter(z);
    const slope = roadSlope(z);
    const sideX = 1 / Math.sqrt(slope * slope + 1);
    const sideZ = -slope * sideX;
    const y = roadHeight(z) + 0.018;
    for (const offset of [-0.9, 0.9]) {
      positions.push(cx + sideX * offset - 0.1 * sideX, y, z + sideZ * offset - 0.1 * sideZ);
      positions.push(cx + sideX * offset + 0.1 * sideX, y, z + sideZ * offset + 0.1 * sideZ);
    }
    if (i < steps) {
      const a = i * 4;
      indices.push(a, a + 4, a + 1, a + 1, a + 4, a + 5);
      indices.push(a + 2, a + 6, a + 3, a + 3, a + 6, a + 7);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}

function makeTerrain(startZ, material) {
  const nx = 40, nz = 24;
  const positions = [], colors = [], indices = [];
  const color = new THREE.Color();
  for (let iz = 0; iz <= nz; iz++) {
    const z = startZ + CHUNK_LENGTH * iz / nz;
    for (let ix = 0; ix <= nx; ix++) {
      const x = -132 + 264 * ix / nx;
      const y = terrainHeight(x, z);
      positions.push(x, y, z);
      const d = Math.abs(x - roadCenter(z));
      if (d < 6.0) color.set(0x75634d);
      else if (y > 3.2) color.set(0x4b6848);
      else if (d > 54) color.set(0x2d4539);
      else color.set(0x3e5d43);
      const variation = 0.84 + ((ix * 13 + iz * 19) % 13) * 0.025;
      colors.push(color.r * variation, color.g * variation, color.b * variation);
      if (ix < nx && iz < nz) {
        const a = iz * (nx + 1) + ix;
        const b = a + 1;
        const c = a + nx + 1;
        const d0 = c + 1;
        indices.push(a, c, b, b, c, d0);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}

function createForestInstances(group, startZ, shared, chunkIndex) {
  const rng = seeded(48193 + chunkIndex * 7919);
  const dummy = new THREE.Object3D();
  const treeCount = 142;
  const grassCount = 260;
  const bushCount = 42;
  const rockCount = 24;
  const hillCount = 12;
  const postCount = 14;
  const trunks = new THREE.InstancedMesh(shared.trunkGeo, shared.trunkMat, treeCount);
  const pines = new THREE.InstancedMesh(shared.crownGeo, shared.crownMat, treeCount);
  const broadleaf = new THREE.InstancedMesh(shared.broadleafGeo, shared.broadleafMat, treeCount);
  const grass = new THREE.InstancedMesh(shared.grassGeo, shared.grassMat, grassCount);
  const bushes = new THREE.InstancedMesh(shared.bushGeo, shared.bushMat, bushCount);
  const rocks = new THREE.InstancedMesh(shared.rockGeo, shared.rockMat, rockCount);
  const treeShadows = new THREE.InstancedMesh(shared.shadowGeo, shared.shadowMat, treeCount);
  const hills = new THREE.InstancedMesh(shared.hillGeo, shared.hillMat, hillCount);
  const roadsidePosts = new THREE.InstancedMesh(shared.postGeo, shared.postMat, postCount);
  for (const mesh of [trunks, pines, broadleaf, grass, bushes, rocks, treeShadows, hills, roadsidePosts]) {
    mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    mesh.frustumCulled = true;
  }
  let pineIndex = 0;
  let broadIndex = 0;
  for (let i = 0; i < treeCount; i++) {
    const z = startZ + rng() * CHUNK_LENGTH;
    const side = rng() > 0.5 ? 1 : -1;
    const x = roadCenter(z) + side * (9.3 + rng() * 28);
    const y = terrainHeight(x, z);
    const scale = 0.72 + rng() * 0.92;
    const rotation = rng() * Math.PI * 2;
    const isBroadleaf = rng() < 0.30;
    const trunkHeight = (isBroadleaf ? 3.0 : 3.55) * scale;
    const trunkWidth = (0.78 + rng() * 0.36) * scale;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rotation, 0);
    dummy.scale.set(trunkWidth, trunkHeight, trunkWidth);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    trunks.setColorAt(i, new THREE.Color().setHSL(0.075 + rng() * 0.035, 0.28 + rng() * 0.15, 0.22 + rng() * 0.12));
    const crownScale = scale * (0.88 + rng() * 0.22);
    dummy.position.set(x, y + (isBroadleaf ? 0.35 : 3.58) * scale, z);
    dummy.rotation.set(0, rotation, 0);
    dummy.scale.set(crownScale, crownScale, crownScale);
    dummy.updateMatrix();
    const foliageColor = isBroadleaf
      ? new THREE.Color().setHSL(0.27 + rng() * 0.09, 0.30 + rng() * 0.19, 0.25 + rng() * 0.15)
      : new THREE.Color().setHSL(0.285 + rng() * 0.075, 0.32 + rng() * 0.15, 0.20 + rng() * 0.13);
    if (isBroadleaf) {
      broadleaf.setMatrixAt(broadIndex, dummy.matrix);
      broadleaf.setColorAt(broadIndex++, foliageColor);
    } else {
      pines.setMatrixAt(pineIndex, dummy.matrix);
      pines.setColorAt(pineIndex++, foliageColor);
    }
    dummy.position.set(x, y + 0.012, z);
    dummy.rotation.set(-Math.PI / 2, 0, rotation);
    const shadowScale = (isBroadleaf ? 2.65 : 2.05) * scale;
    dummy.scale.set(shadowScale, shadowScale * (0.72 + rng() * 0.2), 1);
    dummy.updateMatrix();
    treeShadows.setMatrixAt(i, dummy.matrix);
  }
  pines.count = pineIndex;
  broadleaf.count = broadIndex;
  for (let i = 0; i < grassCount; i++) {
    const z = startZ + rng() * CHUNK_LENGTH;
    const side = rng() > 0.5 ? 1 : -1;
    const x = roadCenter(z) + side * (5.4 + rng() * 13.5);
    const y = terrainHeight(x, z) - 0.015;
    const scale = 0.42 + rng() * 1.18;
    dummy.position.set(x, y, z);
    dummy.rotation.set((rng() - 0.5) * 0.18, rng() * Math.PI, (rng() - 0.5) * 0.18);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    grass.setMatrixAt(i, dummy.matrix);
    grass.setColorAt(i, new THREE.Color().setHSL(0.25 + rng() * 0.10, 0.30 + rng() * 0.22, 0.25 + rng() * 0.17));
  }
  for (let i = 0; i < bushCount; i++) {
    const z = startZ + rng() * CHUNK_LENGTH;
    const side = rng() > 0.5 ? 1 : -1;
    const x = roadCenter(z) + side * (5.5 + rng() * 19);
    const y = terrainHeight(x, z);
    const scale = 0.35 + rng() * 0.8;
    dummy.position.set(x, y + 0.48 * scale, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(scale * 1.35, scale * 0.85, scale);
    dummy.updateMatrix();
    bushes.setMatrixAt(i, dummy.matrix);
    bushes.setColorAt(i, new THREE.Color().setHSL(0.27 + rng() * 0.09, 0.3, 0.19 + rng() * 0.15));
  }
  for (let i = 0; i < rockCount; i++) {
    const z = startZ + rng() * CHUNK_LENGTH;
    const side = rng() > 0.5 ? 1 : -1;
    const x = roadCenter(z) + side * (4.8 + rng() * 10);
    dummy.position.set(x, terrainHeight(x, z) + 0.26, z);
    dummy.scale.set(0.28 + rng() * 0.95, 0.20 + rng() * 0.58, 0.32 + rng() * 0.9);
    dummy.rotation.set(rng() * 0.25, rng() * Math.PI, rng() * 0.25);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    rocks.setColorAt(i, new THREE.Color().setHSL(0.10 + rng() * 0.04, 0.09 + rng() * 0.1, 0.31 + rng() * 0.15));
  }
  for (let i = 0; i < hillCount; i++) {
    const z = startZ + rng() * CHUNK_LENGTH;
    const side = rng() > 0.5 ? 1 : -1;
    const x = roadCenter(z) + side * (50 + rng() * 72);
    const height = 7 + rng() * 12;
    dummy.position.set(x, terrainHeight(x, z) + height * 0.38, z);
    dummy.scale.set(14 + rng() * 26, height, 15 + rng() * 28);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.updateMatrix();
    hills.setMatrixAt(i, dummy.matrix);
    hills.setColorAt(i, new THREE.Color().setHSL(0.27 + rng() * 0.06, 0.24 + rng() * 0.12, 0.20 + rng() * 0.10));
  }
  for (let i = 0; i < postCount; i++) {
    const side = i < postCount / 2 ? -1 : 1;
    const index = i % (postCount / 2);
    const z = startZ + 7 + index * 14;
    const x = roadCenter(z) + side * (ROAD_WIDTH * 0.5 + 1.35);
    dummy.position.set(x, terrainHeight(x, z) + 0.42, z);
    dummy.rotation.set(0, -Math.atan(roadSlope(z)), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    roadsidePosts.setMatrixAt(i, dummy.matrix);
    roadsidePosts.setColorAt(i, new THREE.Color().setHSL(0.10, 0.16, 0.76));
  }
  for (const mesh of [trunks, pines, broadleaf, grass, bushes, rocks, treeShadows, hills, roadsidePosts]) {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  group.add(hills, treeShadows, trunks, pines, broadleaf, grass, bushes, rocks, roadsidePosts);
  return [hills, treeShadows, trunks, pines, broadleaf, grass, bushes, rocks, roadsidePosts];
}

function createWater(startZ, shared) {
  const geo = new THREE.PlaneGeometry(30, 68, 28, 44);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, shared.waterMat);
  mesh.position.set(roadCenter(startZ + 50) + 42, -0.32, startZ + 50);
  mesh.userData.water = true;
  return mesh;
}

function createCarFallback() {
  const car = new THREE.Group();
  car.name = "Porsche-style fallback";
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(2.02, 0.48, 4.2, 4, 2, 6),
    new THREE.MeshPhysicalMaterial({ color: 0x9f1b23, metalness: 0.7, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12 })
  );
  body.position.y = 0.38;
  car.add(body);
  const bonnet = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.22, 1.15),
    new THREE.MeshPhysicalMaterial({ color: 0xba3036, metalness: 0.62, roughness: 0.24, clearcoat: 1 })
  );
  bonnet.position.set(0, 0.62, -1.35);
  car.add(bonnet);
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.48, 0.68, 1.9),
    new THREE.MeshPhysicalMaterial({ color: 0x1a2a34, metalness: 0.52, roughness: 0.13, transmission: 0.08, clearcoat: 1 })
  );
  cabin.position.set(0, 0.9, 0.18);
  car.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.13, 1.22), new THREE.MeshPhysicalMaterial({ color: 0x8f151e, metalness: 0.65, roughness: 0.2, clearcoat: 1 }));
  roof.position.set(0, 1.29, 0.2);
  car.add(roof);
  const bumperMat = new THREE.MeshStandardMaterial({ color: 0x20272b, metalness: 0.65, roughness: 0.3 });
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.2, 0.22), bumperMat);
  bumper.position.set(0, 0.18, -2.07);
  car.add(bumper);
  const tireGeo = new THREE.CylinderGeometry(0.43, 0.43, 0.33, 24);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0c1012, roughness: 0.96 });
  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.35, 18);
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xb5b9b5, metalness: 0.85, roughness: 0.23 });
  const wheels = [];
  for (const x of [-1.02, 1.02]) {
    for (const z of [-1.38, 1.42]) {
      const wheel = new THREE.Group();
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.rotation.z = Math.PI / 2;
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.rotation.z = Math.PI / 2;
      wheel.add(tire, rim);
      wheel.position.set(x, 0.43, z);
      wheel.userData.front = z < 0;
      car.add(wheel);
      wheels.push(wheel);
    }
  }
  for (const x of [-0.68, 0.68]) {
    const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff1ca }));
    headlight.scale.set(1.2, 0.65, 0.25);
    headlight.position.set(x, 0.53, -2.12);
    car.add(headlight);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.07), new THREE.MeshBasicMaterial({ color: 0x9e0b13 }));
    tail.position.set(x, 0.51, 2.1);
    car.add(tail);
  }
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.1, 0.28), bumperMat);
  spoiler.position.set(0, 0.83, 1.95);
  car.add(spoiler);
  return { root: car, wheels };
}

function buildImportedWheelRig(root) {
  root.updateMatrixWorld(true);
  const candidates = [];
  root.traverse((node) => {
    if (!node.isMesh || !node.geometry) return;
    const bounds = new THREE.Box3().setFromObject(node);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    bounds.getSize(size);
    bounds.getCenter(center);
    // The Porsche model is +Z-forward. Its four wheels have a narrow axle axis (X)
    // and near-circular Y/Z bounds; reject body panels and mirrors.
    const wheelLike =
      size.x > 0.12 && size.x < 0.62 &&
      size.y > 0.42 && size.z > 0.42 &&
      Math.abs(center.x) > 0.56 &&
      center.y > 0.12 && center.y < 1.25 &&
      Math.abs(center.z) > 0.62;
    if (wheelLike) candidates.push({ node, center, radius: (size.y + size.z) * 0.25 });
  });

  const clusters = [];
  for (const candidate of candidates) {
    let cluster = clusters.find((item) => item.center.distanceTo(candidate.center) < 0.38);
    if (!cluster) {
      cluster = { center: candidate.center.clone(), members: [], radius: candidate.radius };
      clusters.push(cluster);
    }
    cluster.members.push(candidate.node);
    cluster.radius = Math.max(cluster.radius, candidate.radius);
  }

  const rigs = [];
  for (const cluster of clusters) {
    const localCenter = root.worldToLocal(cluster.center.clone());
    const steeringPivot = new THREE.Group();
    steeringPivot.name = "forestline-wheel-steer-pivot";
    root.add(steeringPivot);
    steeringPivot.position.copy(localCenter);
    const rollingPivot = new THREE.Group();
    rollingPivot.name = "forestline-wheel-roll-pivot";
    steeringPivot.add(rollingPivot);
    root.updateMatrixWorld(true);
    for (const mesh of cluster.members) rollingPivot.attach(mesh);
    rigs.push({
      steeringPivot,
      rollingPivot,
      front: cluster.center.z > 0,
      radius: THREE.MathUtils.clamp(cluster.radius, 0.25, 0.62),
      steerSign: 1
    });
  }
  if (rigs.length < 4) {
    for (const candidate of candidates) candidate.node.visible = false;
    return createReplacementWheelRig(root);
  }
  return rigs;
}

function createReplacementWheelRig(root) {
  const tireGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.27, 28, 1);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.235, 0.235, 0.285, 24, 1);
  rimGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.30, 16, 1);
  hubGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x101315, roughness: 0.94 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x9da7a6, metalness: 0.88, roughness: 0.22 });
  const hubMat = new THREE.MeshStandardMaterial({ color: 0x252b2e, metalness: 0.75, roughness: 0.25 });
  const rigs = [];
  for (const x of [-0.88, 0.88]) {
    for (const z of [-1.34, 1.34]) {
      const steeringPivot = new THREE.Group();
      steeringPivot.position.set(x, 0.39, z);
      root.add(steeringPivot);
      const rollingPivot = new THREE.Group();
      steeringPivot.add(rollingPivot);
      const tire = new THREE.Mesh(tireGeo, tireMat);
      const rim = new THREE.Mesh(rimGeo, rimMat);
      const hub = new THREE.Mesh(hubGeo, hubMat);
      rollingPivot.add(tire, rim, hub);
      rigs.push({
        steeringPivot, rollingPivot, front: z > 0,
        steerSign: 1, radius: 0.37
      });
    }
  }
  return rigs;
}

function loadCompressedGLB(file, loader) {
  return file.arrayBuffer().then(async (raw) => {
    let data = raw;
    if (file.name.toLowerCase().endsWith(".gz")) {
      if (typeof DecompressionStream !== "function") throw new Error("This Safari version cannot unpack .gz models. Choose the .glb version instead.");
      const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"));
      data = await new Response(stream).arrayBuffer();
    }
    return new Promise((resolve, reject) => loader.parse(data, "", resolve, reject));
  });
}

function makeSharedWorld(renderer) {
  const dirt = makeDirtTexture();
  const dirtBump = makeDirtBumpTexture();
  const groundMaterial = makeGroundMaterial();
  const roadMaterial = new THREE.MeshStandardMaterial({
    map: dirt, bumpMap: dirtBump, bumpScale: 0.11,
    color: 0xe0d0b7, roughness: 0.97, metalness: 0
  });
  const shoulderMaterial = new THREE.MeshStandardMaterial({ color: 0x71634f, roughness: 1, metalness: 0 });
  const rutMaterial = new THREE.MeshStandardMaterial({ color: 0x42342a, roughness: 1, metalness: 0, transparent: true, opacity: 0.72, depthWrite: true });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x514131, roughness: 1, flatShading: true });
  const wind = { value: 0 };
  const crownMat = makeWindMaterial(new THREE.MeshStandardMaterial({ color: 0x4e7650, roughness: 0.93, flatShading: true }), wind);
  const broadleafMat = makeWindMaterial(new THREE.MeshStandardMaterial({ color: 0x55784d, roughness: 0.96, flatShading: true }), wind);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x66864f, roughness: 1, side: THREE.DoubleSide });
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x4c7047, roughness: 1, flatShading: true });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x6a7162, roughness: 1, flatShading: true });
  const waterTime = { value: 0 };
  const waterMat = new THREE.MeshPhysicalMaterial({ color: 0x3b8f9a, roughness: 0.12, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.06, transparent: false });
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uForestlineWaterTime = waterTime;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nuniform float uForestlineWaterTime;");
    shader.vertexShader = shader.vertexShader.replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nfloat waterDx = 0.45 * cos(position.x * 0.45 + uForestlineWaterTime * 1.6) * 0.055;\nfloat waterDz = 0.24 * sin(position.z * 0.24 + uForestlineWaterTime * 1.2) * 0.045;\nobjectNormal = normalize(vec3(-waterDx, 1.0, -waterDz));");
    shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.y += sin(position.x * 0.45 + uForestlineWaterTime * 1.6) * 0.055 + cos(position.z * 0.24 + uForestlineWaterTime * 1.2) * 0.045;");
  };
  waterMat.customProgramCacheKey = () => "forestline-analytic-water-v1";
  const trunkGeo = new THREE.CylinderGeometry(0.15, 0.25, 1, 8, 2);
  trunkGeo.translate(0, 0.5, 0);
  const crownGeo = makePineCrownGeometry();
  const broadleafGeo = makeBroadleafGeometry();
  const grassGeo = makeGrassGeometry();
  const bushGeo = new THREE.IcosahedronGeometry(0.8, 1);
  const rockGeo = new THREE.DodecahedronGeometry(1, 1);
  const hillGeo = new THREE.IcosahedronGeometry(1, 2);
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x4d6248, roughness: 1, flatShading: true });
  const postGeo = new THREE.BoxGeometry(0.13, 0.84, 0.13);
  const postMat = new THREE.MeshStandardMaterial({ color: 0xe5dfcb, roughness: 0.7, metalness: 0.05 });
  const shadowGeo = new THREE.CircleGeometry(1, 16);
  const shadowTexture = makeTreeShadowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTexture,
    color: 0x52634b,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1
  });
  const trunkMaterial = trunkMat;
  const cloudMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1.3, 8, 5),
    new THREE.MeshBasicMaterial({ color: 0xf2eddf }),
    36
  );
  const cloudRng = seeded(77031);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 36; i++) {
    dummy.position.set((cloudRng() - 0.5) * 420, 48 + cloudRng() * 30, (cloudRng() - 0.5) * 1100);
    dummy.scale.set(2 + cloudRng() * 5, 0.5 + cloudRng() * 1.2, 1.3 + cloudRng() * 3);
    dummy.rotation.y = cloudRng() * Math.PI * 2;
    dummy.updateMatrix();
    cloudMesh.setMatrixAt(i, dummy.matrix);
  }
  return {
    dirt, dirtBump, groundMaterial, roadMaterial, shoulderMaterial, rutMaterial, trunkGeo, crownGeo, broadleafGeo, grassGeo, bushGeo, rockGeo, hillGeo, postGeo, shadowGeo, shadowTexture, shadowMat,
    trunkMat: trunkMaterial, crownMat, broadleafMat, grassMat, bushMat, rockMat, hillMat, postMat, waterMat, waterTime, wind, cloudMesh,
    sharedGeometries: new Set([trunkGeo, crownGeo, broadleafGeo, grassGeo, bushGeo, rockGeo, hillGeo, postGeo, shadowGeo, cloudMesh.geometry]),
    dispose() {
      dirt.dispose();
      dirtBump.dispose();
      for (const obj of [groundMaterial, roadMaterial, shoulderMaterial, rutMaterial, trunkMat, crownMat, broadleafMat, grassMat, bushMat, rockMat, hillMat, postMat, waterMat, shadowMat, cloudMesh.material]) obj.dispose();
      for (const geo of [trunkGeo, crownGeo, broadleafGeo, grassGeo, bushGeo, rockGeo, hillGeo, postGeo, shadowGeo, cloudMesh.geometry]) geo.dispose();
      shadowTexture.dispose();
    }
  };
}

function makePerformance(renderer) {
  const stats = new Stats();
  stats.showPanel(0);
  stats.dom.className = "stats-js";
  stats.dom.style.cssText = "position:fixed;left:12px;top:calc(12px + env(safe-area-inset-top));z-index:60;opacity:.82;pointer-events:none";
  document.body.appendChild(stats.dom);
  const panel = document.getElementById("perf-panel");
  const rows = {
    calls: document.getElementById("perf-calls"),
    tris: document.getElementById("perf-tris"),
    geo: document.getElementById("perf-geo"),
    tex: document.getElementById("perf-tex"),
    fps: document.getElementById("perf-fps")
  };
  let totalCalls = 0, totalTris = 0, frames = 0, peakCalls = 0, peakTris = 0;
  let last = performance.now();
  function afterRender() {
    const info = renderer.info;
    totalCalls += info.render.calls;
    totalTris += info.render.triangles;
    peakCalls = Math.max(peakCalls, info.render.calls);
    peakTris = Math.max(peakTris, info.render.triangles);
    frames++;
    const now = performance.now();
    if (now - last >= 1000) {
      const report = {
        fps: frames,
        callsAverage: frames ? Math.round(totalCalls / frames) : 0,
        callsPeak: peakCalls,
        trianglesAverage: frames ? Math.round(totalTris / frames) : 0,
        trianglesPeak: peakTris,
        geometries: info.memory.geometries,
        textures: info.memory.textures,
        timestamp: new Date().toISOString()
      };
      if (rows.calls) rows.calls.textContent = report.callsAverage + " avg / " + report.callsPeak + " peak";
      if (rows.tris) rows.tris.textContent = report.trianglesAverage.toLocaleString() + " avg";
      if (rows.geo) rows.geo.textContent = String(report.geometries);
      if (rows.tex) rows.tex.textContent = String(report.textures);
      if (rows.fps) rows.fps.textContent = String(report.fps);
      console.info("[FORESTLINE PERF]", report);
      totalCalls = totalTris = frames = peakCalls = peakTris = 0;
      last = now;
    }
  }
  return {
    stats,
    panel,
    update() { stats.begin(); },
    afterRender() { afterRender(); stats.end(); },
    toggle() {
      panel?.classList.toggle("is-hidden");
      stats.dom.classList.toggle("is-hidden");
      const button = document.getElementById("perf-toggle");
      button?.setAttribute("aria-expanded", String(!panel?.classList.contains("is-hidden")));
    },
    dispose() { stats.dom.remove(); }
  };
}

function createInfiniteWorld(scene, physicsWorld, shared) {
  const chunks = new Map();
  const waterMaterials = new Map();
  function createChunk(index) {
    const startZ = index * CHUNK_LENGTH;
    const group = new THREE.Group();
    group.name = "road-chunk-" + index;
    const terrain = makeTerrain(startZ, shared.groundMaterial);
    group.add(terrain);
    group.add(makeRoadShoulders(startZ, shared.shoulderMaterial));
    const road = makeRoadMesh(startZ, shared.roadMaterial);
    group.add(road);
    group.add(makeRutMesh(startZ, shared.rutMaterial));
    createForestInstances(group, startZ, shared, index);
    if (index % 4 === 2 || index % 5 === 4) {
      const water = createWater(startZ, shared);
      group.add(water);
      waterMaterials.set(index, water);
    }
    scene.add(group);
    const roadVertices = road.geometry.attributes.position.array;
    const roadIndices = road.geometry.index.array;
    const roadBody = physicsWorld.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    physicsWorld.createCollider(
      RAPIER.ColliderDesc.trimesh(roadVertices, new Uint32Array(roadIndices)).setFriction(1.15).setRestitution(0.0),
      roadBody
    );
    const terrainVertices = terrain.geometry.attributes.position.array;
    const terrainIndices = terrain.geometry.index.array;
    const terrainBody = physicsWorld.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    physicsWorld.createCollider(
      RAPIER.ColliderDesc.trimesh(terrainVertices, new Uint32Array(terrainIndices)).setFriction(1.0).setRestitution(0),
      terrainBody
    );
    chunks.set(index, { group, roadBody, terrainBody });
  }
  function ensure(z) {
    const current = Math.floor(z / CHUNK_LENGTH);
    for (let i = current - CHUNK_BACK; i <= current + CHUNK_AHEAD; i++) {
      if (!chunks.has(i)) createChunk(i);
    }
    for (const [index, chunk] of chunks) {
      if (index < current - CHUNK_BACK - 1 || index > current + CHUNK_AHEAD + 1) {
        if (chunk.roadBody) physicsWorld.removeRigidBody(chunk.roadBody);
        if (chunk.terrainBody) physicsWorld.removeRigidBody(chunk.terrainBody);
        waterMaterials.delete(index);
        scene.remove(chunk.group);
        chunk.group.traverse((node) => {
          if (node.geometry && !shared.sharedGeometries.has(node.geometry)) node.geometry.dispose();
        });
        chunks.delete(index);
      }
    }
  }
  function update(dt, z) {
    shared.wind.value += dt;
    shared.waterTime.value += dt;
    ensure(z);
    shared.cloudMesh.position.x += dt * 0.8;
    if (shared.cloudMesh.position.x > 180) shared.cloudMesh.position.x = -180;
  }
  function dispose() {
    for (const chunk of chunks.values()) {
      if (chunk.roadBody) physicsWorld.removeRigidBody(chunk.roadBody);
      if (chunk.terrainBody) physicsWorld.removeRigidBody(chunk.terrainBody);
      scene.remove(chunk.group);
      chunk.group.traverse((o) => { if (o.geometry && !shared.sharedGeometries.has(o.geometry)) o.geometry.dispose(); });
    }
    chunks.clear();
  }
  return { ensure, update, dispose, chunks };
}

function createAudio() {
  let context = null, oscillator = null, engineGain = null, output = null;
  let enabled = true, started = false;
  async function start() {
    if (started) {
      if (context.state === "suspended") await context.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    context = new Ctx();
    output = context.createGain();
    output.gain.value = enabled ? 0.42 : 0;
    output.connect(context.destination);
    oscillator = context.createOscillator();
    oscillator.type = "sawtooth";
    oscillator.frequency.value = 58;
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 370;
    engineGain = context.createGain();
    engineGain.gain.value = 0.035;
    oscillator.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(output);
    oscillator.start();
    started = true;
  }
  function update(speed, drifting, boosting) {
    if (!started || !enabled || !context) return;
    const now = context.currentTime;
    oscillator.frequency.setTargetAtTime(52 + Math.min(210, Math.abs(speed) * 3.8) + (boosting ? 34 : 0), now, 0.07);
    engineGain.gain.setTargetAtTime(0.02 + Math.min(0.07, Math.abs(speed) * 0.0013) + (drifting ? 0.018 : 0), now, 0.1);
  }
  function setEnabled(value) {
    enabled = Boolean(value);
    if (output && context) output.gain.setTargetAtTime(enabled ? 0.42 : 0, context.currentTime, 0.04);
  }
  function close() {
    try { oscillator?.stop(); } catch {}
    context?.close();
  }
  return { start, update, setEnabled, close, get enabled() { return enabled; } };
}

function createInput() {
  const state = { steer: 0, throttle: 0, brake: false, handbrake: false, boost: false };
  const pointers = new Map();
  const keys = new Set();
  let stickId = null;
  const stick = document.getElementById("steer-stick");
  const knob = document.getElementById("steer-knob");
  const touchButtons = document.querySelectorAll("[data-control]");
  const resetSteer = () => {
    state.steer = 0;
    if (knob) knob.style.transform = "translate(0,0)";
  };
  function moveStick(event) {
    if (event.pointerId !== stickId) return;
    const rect = stick.getBoundingClientRect();
    const max = rect.width * 0.33;
    state.steer = clamp((event.clientX - rect.left - rect.width / 2) / max, -1, 1);
    knob.style.transform = "translate(" + (state.steer * max) + "px,0)";
  }
  const onStickPointerDown = (event) => {
    event.preventDefault();
    stickId = event.pointerId;
    stick.setPointerCapture(event.pointerId);
    moveStick(event);
  };
  const releaseStick = (event) => {
    if (event.pointerId === stickId) { stickId = null; resetSteer(); }
  };
  stick.addEventListener("pointerdown", onStickPointerDown);
  stick.addEventListener("pointermove", moveStick);
  stick.addEventListener("pointerup", releaseStick);
  stick.addEventListener("pointercancel", releaseStick);
  stick.addEventListener("lostpointercapture", releaseStick);

  const touchBindings = [];
  touchButtons.forEach((button) => {
    const action = button.dataset.control;
    const onPointerDown = (event) => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, action);
      button.classList.add("active");
    };
    const release = (event) => {
      const key = pointers.get(event.pointerId);
      if (!key) return;
      pointers.delete(event.pointerId);
      if (![...pointers.values()].includes(key)) button.classList.remove("active");
    };
    button.addEventListener("pointerdown", onPointerDown);
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
    touchBindings.push({ button, onPointerDown, release });
  });
  const onKeyDown = (event) => {
    const key = event.key.toLowerCase();
    if (["arrowup","arrowdown","arrowleft","arrowright"," "].includes(key)) event.preventDefault();
    keys.add(key);
  };
  const onKeyUp = (event) => keys.delete(event.key.toLowerCase());
  const onWindowBlur = () => reset();
  const onDocumentVisibility = () => { if (document.hidden) reset(); };
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onWindowBlur);
  document.addEventListener("visibilitychange", onDocumentVisibility);
  function read() {
    state.throttle = (pointersHas("gas") || keys.has("w") || keys.has("arrowup")) ? 1 : 0;
    state.brake = pointersHas("brake") || keys.has("s") || keys.has("arrowdown");
    state.handbrake = pointersHas("drift") || keys.has(" ");
    state.boost = pointersHas("boost") || keys.has("shift");
    if (keys.has("a") || keys.has("arrowleft")) state.steer = -1;
    else if (keys.has("d") || keys.has("arrowright")) state.steer = 1;
    else if (stickId === null) {
      state.steer = pointersHas("left") ? -1 : pointersHas("right") ? 1 : 0;
    }
    return state;
  }
  function pointersHas(action) {
    for (const value of pointers.values()) if (value === action) return true;
    return false;
  }
  function reset() {
    pointers.clear();
    keys.clear();
    resetSteer();
    state.throttle = 0;
    state.brake = false;
    state.handbrake = false;
    state.boost = false;
    touchButtons.forEach((button) => button.classList.remove("active"));
  }
  function dispose() {
    reset();
    stick.removeEventListener("pointerdown", onStickPointerDown);
    stick.removeEventListener("pointermove", moveStick);
    stick.removeEventListener("pointerup", releaseStick);
    stick.removeEventListener("pointercancel", releaseStick);
    stick.removeEventListener("lostpointercapture", releaseStick);
    touchBindings.forEach(({ button, onPointerDown, release }) => {
      button.removeEventListener("pointerdown", onPointerDown);
      button.removeEventListener("pointerup", release);
      button.removeEventListener("pointercancel", release);
      button.removeEventListener("lostpointercapture", release);
    });
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("blur", onWindowBlur);
    document.removeEventListener("visibilitychange", onDocumentVisibility);
  }
  return { read, reset, dispose };
}

export async function startCarGame() {
  const byId = (id) => document.getElementById(id);
  const host = byId("scene-host");
  const status = byId("asset-status");
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = false;
  renderer.domElement.id = "drive-canvas";
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8caec0);
  scene.fog = new THREE.FogExp2(0xaabbb1, 0.00105);
  const sky = new Sky();
  sky.scale.setScalar(12000);
  const skyUniforms = sky.material.uniforms;
  skyUniforms.turbidity.value = 4.2;
  skyUniforms.rayleigh.value = 2.35;
  skyUniforms.mieCoefficient.value = 0.0022;
  skyUniforms.mieDirectionalG.value = 0.82;
  scene.add(sky);
  const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.1, 1700);
  camera.position.set(0, 5.2, -12.5);

  const hemi = new THREE.HemisphereLight(0xd9e8d3, 0x283528, 1.42);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe4bd, 3.1);
  sun.position.set(-45, 85, -32);
  skyUniforms.sunPosition.value.copy(sun.position).normalize();
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xa4c6dc, 0.7);
  fill.position.set(35, 30, 65);
  scene.add(fill);
  let environment = null;
  try {
    window.__FORESTLINE_BOOT_STAGE__ = "renderer-backend-initialization";
    await renderer.init();
    window.__FORESTLINE_BOOT_STAGE__ = "environment-prefilter";
    const pmrem = new THREE.PMREMGenerator(renderer);
    try {
      environment = pmrem.fromScene(new RoomEnvironment(), 0.035);
      scene.environment = environment.texture;
    } finally {
      pmrem.dispose();
    }
  } catch (error) {
    console.warn("[FORESTLINE] Optional environment prefilter skipped:", error);
    scene.environment = null;
  }

  const shared = makeSharedWorld(renderer);
  scene.add(shared.cloudMesh);
  const performanceUI = makePerformance(renderer);
  const loadingManager = new THREE.LoadingManager();
  loadingManager.onError = (url) => console.warn("[FORESTLINE] asset load error:", url);
  const draco = new DRACOLoader(loadingManager);
  draco.setDecoderPath("https://www.gstatic.com/draco/versioned/decoders/1.5.7/");
  const loader = new GLTFLoader(loadingManager);
  loader.setDRACOLoader(draco);
  loader.setMeshoptDecoder(MeshoptDecoder);

  let physicsWorld = null;
  let playerBody = null;
  let playerCollider = null;
  let world = null;
  let currentCar = null;
  let importedMap = null;
  let importedMapScale = 1;
  let started = false;
  let paused = false;
  let lastFrame = 0;
  let lastRender = 0;
  let accumulator = 0;
  let totalDistance = 0;
  let bestDistance = Number(safeStorageGet("forestline-best-distance", "0")) || 0;
  let yaw = 0;
  let speed = 0;
  let visualSteer = 0;
  let boostEnergy = 100;
  let driftTime = 0;
  let elapsed = 0;
  let hudAccumulator = 0;
  let nextBestSave = 25;
  let cameraMode = 0;
  let cameraOrbitYaw = 0;
  let cameraOrbitPitch = 0;
  let boostingActive = false;
  let offroadActive = false;
  let driftScore = Number(safeStorageGet("forestline-drift-score", "0")) || 0;
  let driftSaveAt = Math.floor(driftScore / 100) * 100 + 100;
  let quality = safeStorageGet("forestline-quality", "balanced") || "balanced";
  let timeOfDay = safeStorageGet("forestline-time", "DAY") || "DAY";
  const qualityHeights = { high: 1.5, balanced: 1.25, battery: 0.95 };
  let carWheels = [];
  let waterMeshes = [];
  const cameraTarget = new THREE.Vector3();
  const cameraDesired = new THREE.Vector3();
  const cameraLook = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const carRoot = new THREE.Group();
  carRoot.name = "player-car";
  const carContactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.65, 32),
    new THREE.MeshBasicMaterial({ color: 0x111912, transparent: true, opacity: 0.26, depthWrite: false })
  );
  carContactShadow.rotation.x = -Math.PI / 2;
  carContactShadow.position.set(0, 0.012, 0);
  carRoot.add(carContactShadow);
  const headlightRig = new THREE.Group();
  const headlights = [];
  for (const x of [-0.62, 0.62]) {
    const lamp = new THREE.SpotLight(0xd7eaff, 0, 48, Math.PI / 7, 0.72, 1.7);
    lamp.position.set(x, 0.72, 1.9);
    const target = new THREE.Object3D();
    target.position.set(x * 1.3, 0.2, 34);
    lamp.target = target;
    headlightRig.add(lamp, target);
    headlights.push(lamp);
  }
  carRoot.add(headlightRig);
  scene.add(carRoot);

  function setStatus(message) {
    if (status) status.textContent = message;
  }
  function applyTimeOfDay(mode) {
    const presets = {
      DAY: { elevation: 49, azimuth: 42, sun: 3.45, hemi: 1.5, fill: 0.82, sky: 0x89b4c9, fog: 0xaac0b8, fogDensity: 0.00085, turbidity: 3.4, rayleigh: 2.5, headlight: 0 },
      GOLDEN: { elevation: 13, azimuth: 55, sun: 4.0, hemi: 1.0, fill: 0.45, sky: 0xd49a70, fog: 0xd2a987, fogDensity: 0.00115, turbidity: 7.5, rayleigh: 1.45, headlight: 0 },
      DAWN: { elevation: 5, azimuth: 120, sun: 2.4, hemi: 0.92, fill: 0.7, sky: 0x9b9fb4, fog: 0xb4a2a0, fogDensity: 0.0014, turbidity: 9, rayleigh: 1.2, headlight: 0.8 },
      NIGHT: { elevation: -7, azimuth: 40, sun: 0.12, hemi: 0.42, fill: 0.28, sky: 0x101c32, fog: 0x172238, fogDensity: 0.00125, turbidity: 15, rayleigh: 0.45, headlight: 24 }
    };
    const preset = presets[mode] || presets.DAY;
    const phi = THREE.MathUtils.degToRad(90 - preset.elevation);
    const theta = THREE.MathUtils.degToRad(preset.azimuth);
    const direction = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
    sun.position.copy(direction).multiplyScalar(100);
    skyUniforms.sunPosition.value.copy(direction);
    skyUniforms.turbidity.value = preset.turbidity;
    skyUniforms.rayleigh.value = preset.rayleigh;
    scene.background.set(preset.sky);
    scene.fog.color.set(preset.fog);
    scene.fog.density = preset.fogDensity;
    hemi.intensity = preset.hemi;
    fill.intensity = preset.fill;
    sun.intensity = preset.sun;
    headlights.forEach((lamp) => { lamp.intensity = preset.headlight; });
    timeOfDay = mode;
    safeStorageSet("forestline-time", mode);
  }
  function addFallbackCar() {
    if (currentCar) {
      carRoot.remove(currentCar.root);
      disposeObject(currentCar.root);
    }
    const fallback = createCarFallback();
    currentCar = { ...fallback, headingOffset: Math.PI };
    carRoot.add(fallback.root);
    carWheels = fallback.wheels.map((wheel) => ({
      steeringPivot: wheel,
      rollingPivot: wheel,
      front: Boolean(wheel.userData.front),
      steerSign: -1,
      radius: 0.43
    }));
  }
  addFallbackCar();

  async function loadModelFile(file, kind) {
    setStatus("OPTIMIZING / LOADING " + (kind === "car" ? "PORSCHE" : "FOREST MAP") + "…");
    const gltf = await loadCompressedGLB(file, loader);
    const root = gltf.scene;
    root.updateMatrixWorld(true);
    if (kind === "car") {
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const scale = 4.55 / Math.max(size.x, size.z);
      root.scale.setScalar(scale);
      root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
      root.rotation.y = 0;
      carWheels = [];
      root.updateMatrixWorld(true);
      root.traverse((node) => {
        if (node.isMesh) {
          node.castShadow = true;
          node.receiveShadow = false;
        }
      });
      carWheels = buildImportedWheelRig(root);
      if (currentCar) {
        carRoot.remove(currentCar.root);
        disposeObject(currentCar.root);
      }
      currentCar = { root, gltf, imported: true, headingOffset: 0 };
      carRoot.add(root);
      setStatus("PORSCHE 911 READY · " + file.name);
      byId("car-chip").textContent = "PORSCHE LOADED";
      byId("car-chip").classList.add("loaded");
    } else {
      if (importedMap) {
        scene.remove(importedMap);
        disposeObject(importedMap);
      }
      // This supplied Sketchfab scene is Z-up (its road plane has near-constant Z).
      // Convert it to Three.js Y-up before calculating world bounds and scaling.
      root.rotation.x = -Math.PI / 2;
      root.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      bounds.getSize(size);
      bounds.getCenter(center);
      importedMapScale = Math.min(220 / Math.max(size.x, size.z), 0.55);
      root.scale.setScalar(importedMapScale);
      root.position.set(190 - center.x * importedMapScale, -bounds.min.y * importedMapScale - 0.22, 600 - center.z * importedMapScale);
      root.updateMatrixWorld(true);
      root.traverse((node) => {
        if (node.isMesh) {
          node.castShadow = true;
          node.receiveShadow = true;
        }
      });
      importedMap = root;
      importedMap.name = "uploaded-forest-environment";
      scene.add(importedMap);
      setStatus("FOREST MAP READY · " + file.name);
      byId("map-chip").textContent = "FOREST MAP LOADED";
      byId("map-chip").classList.add("loaded");
    }
    setStatus("COMPILING " + (kind === "car" ? "PORSCHE" : "FOREST") + " MATERIALS…");
    try {
      await renderer.compileAsync(scene, camera);
    } catch (error) {
      console.warn("[FORESTLINE] Imported model shader warm-up skipped:", error);
    }
    if (started) renderHud();
    return true;
  }

  byId("car-file").addEventListener("change", async (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    try { await loadModelFile(file, "car"); }
    catch (error) { console.error(error); setStatus("PORSCHE LOAD FAILED · " + (error.message || "Unknown error")); }
    event.target.value = "";
  });
  byId("map-file").addEventListener("change", async (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    try { await loadModelFile(file, "map"); }
    catch (error) { console.error(error); setStatus("FOREST MAP LOAD FAILED · " + (error.message || "Unknown error")); }
    event.target.value = "";
  });
  byId("import-car").addEventListener("click", () => byId("car-file").click());
  byId("import-map").addEventListener("click", () => byId("map-file").click());

  window.__FORESTLINE_BOOT_STAGE__ = "rapier-initialization";
  await RAPIER.init();
  window.__FORESTLINE_BOOT_STAGE__ = "road-stream-and-colliders";
  physicsWorld = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  physicsWorld.timestep = FIXED_DT;
  world = createInfiniteWorld(scene, physicsWorld, shared);
  world.ensure(0);
  const spawnY = roadHeight(0) + 0.43;
  playerBody = physicsWorld.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(roadCenter(0), spawnY, 0)
      .setLinearDamping(0.22)
      .setAngularDamping(5.5)
      .setCanSleep(false)
      .setCcdEnabled(true)
      .enabledRotations(false, true, false)
  );
  playerCollider = physicsWorld.createCollider(
    RAPIER.ColliderDesc.cuboid(CAR_WIDTH * 0.48, 0.42, CAR_LENGTH * 0.46)
      .setFriction(0.86)
      .setRestitution(0.025)
      .setDensity(1.15),
    playerBody
  );

  window.__FORESTLINE_BOOT_STAGE__ = "controls-and-game-systems";
  const input = createInput();
  const audio = createAudio();
  const startScreen = byId("start-screen");
  const pauseScreen = byId("pause-screen");
  const settingsScreen = byId("settings-screen");
  const hud = byId("drive-hud");
  const controls = byId("drive-controls");

  function resetCar() {
    const y = roadHeight(0) + 0.43;
    playerBody.setTranslation({ x: roadCenter(0), y, z: 0 }, true);
    playerBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
    playerBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
    yaw = Math.atan(roadSlope(0));
    playerBody.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true);
    speed = 0;
    cameraOrbitYaw = 0;
    cameraOrbitPitch = 0;
    totalDistance = 0;
    nextBestSave = 25;
    accumulator = 0;
    input.reset();
  }
  function renderHud() {
    const kmh = Math.round(Math.abs(speed) * 3.6);
    byId("speed-value").textContent = String(kmh).padStart(3, "0");
    byId("gear-value").textContent = speed < -0.7 ? "R" : kmh < 3 ? "N" : String(Math.min(6, Math.max(1, Math.ceil(kmh / 42))));
    byId("distance-value").textContent = (totalDistance / 1000).toFixed(2) + " KM";
    byId("best-value").textContent = (bestDistance / 1000).toFixed(2) + " KM";
    byId("drift-value").textContent = Math.floor(driftScore).toLocaleString();
    byId("boost-fill").style.width = boostEnergy + "%";
    byId("status-value").textContent = Math.abs((playerBody.translation().x - roadCenter(playerBody.translation().z)) * Math.cos(Math.atan(roadSlope(playerBody.translation().z)))) > ROAD_WIDTH * 0.51 ? "OFF ROAD" : "GRAVEL RUN";
    byId("weather-value").textContent = byId("weather-select").value;
  }
  function setDriving(active) {
    hud.classList.toggle("is-hidden", !active);
    controls.classList.toggle("is-hidden", !active);
    byId("pause-drive").classList.toggle("is-hidden", !active);
    byId("bottom-tools").classList.toggle("is-hidden", !active);
    startScreen.classList.toggle("is-hidden", active);
    if (active) {
      started = true;
      paused = false;
      lastFrame = 0;
      audio.start().catch(() => {});
      audio.setEnabled(byId("sound-toggle").checked);
      setStatus("ENGINE READY · FORESTLINE INFINITE DRIVE");
    }
  }
  byId("start-drive").addEventListener("click", () => setDriving(true));
  byId("pause-drive").addEventListener("click", () => {
    if (!started) return;
    paused = true;
    input.reset();
    pauseScreen.classList.remove("is-hidden");
    controls.classList.add("is-hidden");
    byId("bottom-tools").classList.add("is-hidden");
  });
  byId("resume-drive").addEventListener("click", () => {
    paused = false;
    pauseScreen.classList.add("is-hidden");
    controls.classList.remove("is-hidden");
    byId("bottom-tools").classList.remove("is-hidden");
    lastFrame = 0;
  });
  byId("restart-drive").addEventListener("click", () => {
    resetCar();
    pauseScreen.classList.add("is-hidden");
    controls.classList.remove("is-hidden");
    byId("bottom-tools").classList.remove("is-hidden");
    paused = false;
  });
  byId("open-settings").addEventListener("click", () => {
    paused = true;
    input.reset();
    settingsScreen.classList.remove("is-hidden");
  });
  byId("settings-done").addEventListener("click", () => {
    settingsScreen.classList.add("is-hidden");
    if (!pauseScreen.classList.contains("is-hidden")) return;
    paused = false;
    controls.classList.remove("is-hidden");
    byId("bottom-tools").classList.remove("is-hidden");
  });
  byId("camera-toggle").addEventListener("click", () => {
    cameraMode = (cameraMode + 1) % 3;
    byId("camera-toggle").textContent = ["CHASE", "CINEMA", "HOOD"][cameraMode];
  });
  byId("reset-car").addEventListener("click", () => {
    const p = playerBody.translation();
    const z = p.z;
    playerBody.setTranslation({ x: roadCenter(z), y: roadHeight(z) + 0.43, z }, true);
    playerBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
    playerBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
    yaw = Math.atan(roadSlope(z));
    cameraOrbitYaw = 0;
    cameraOrbitPitch = 0;
    playerBody.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true);
    speed = 0;
    input.reset();
  });
  byId("quality-select").value = quality;
  byId("time-select").value = timeOfDay;
  applyTimeOfDay(timeOfDay);
  byId("time-select").addEventListener("change", (event) => applyTimeOfDay(event.target.value));
  byId("quality-select").addEventListener("change", (event) => {
    quality = event.target.value;
    safeStorageSet("forestline-quality", quality);
    resize();
  });
  byId("sound-toggle").addEventListener("change", (event) => audio.setEnabled(event.target.checked));
  byId("weather-select").addEventListener("change", (event) => {
    const v = event.target.value;
    const night = timeOfDay === "NIGHT";
    scene.fog.density = v === "MIST" ? 0.0028 : v === "RAIN" ? 0.00205 : night ? 0.00125 : timeOfDay === "GOLDEN" ? 0.00115 : 0.00085;
    skyUniforms.turbidity.value = v === "MIST" ? 11 : v === "RAIN" ? 16 : night ? 15 : timeOfDay === "GOLDEN" ? 7.5 : 3.4;
    skyUniforms.rayleigh.value = v === "RAIN" ? 0.7 : v === "MIST" ? 1.15 : night ? 0.45 : timeOfDay === "GOLDEN" ? 1.45 : 2.5;
    skyUniforms.mieCoefficient.value = v === "RAIN" ? 0.012 : v === "MIST" ? 0.008 : 0.0045;
    scene.background.set(v === "MIST" ? 0x9ca99e : v === "RAIN" ? 0x52636b : night ? 0x101c32 : timeOfDay === "GOLDEN" ? 0xd49a70 : 0x89b4c9);
    hemi.intensity = night ? 0.42 : v === "RAIN" ? 1.0 : v === "MIST" ? 1.25 : timeOfDay === "GOLDEN" ? 1.0 : 1.5;
    sun.intensity = night ? 0.12 : v === "RAIN" ? 1.45 : v === "MIST" ? 2.1 : timeOfDay === "GOLDEN" ? 4.0 : 3.45;
    rainGroup.visible = v === "RAIN";
    byId("weather-value").textContent = v + " · " + timeOfDay;
  });

  const rainPositions = new Float32Array(280 * 3);
  const rainGeo = new THREE.BufferGeometry();
  for (let i = 0; i < 280; i++) {
    rainPositions[i * 3] = (Math.random() - 0.5) * 70;
    rainPositions[i * 3 + 1] = Math.random() * 25;
    rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 85;
  }
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPositions, 3));
  const rainGroup = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: 0xd2e5eb, size: 0.085, transparent: true, opacity: 0.56 }));
  rainGroup.visible = false;
  scene.add(rainGroup);

  // Preallocated boost / drift dust particles: no per-frame mesh or geometry creation.
  const trailCount = 112;
  const trailPositions = new Float32Array(trailCount * 3);
  const trailColors = new Float32Array(trailCount * 3);
  const trailVelocity = new Float32Array(trailCount * 3);
  const trailLife = new Float32Array(trailCount);
  const trailGeo = new THREE.BufferGeometry();
  const trailPositionAttr = new THREE.BufferAttribute(trailPositions, 3).setUsage(THREE.DynamicDrawUsage);
  const trailColorAttr = new THREE.BufferAttribute(trailColors, 3).setUsage(THREE.DynamicDrawUsage);
  trailGeo.setAttribute("position", trailPositionAttr);
  trailGeo.setAttribute("color", trailColorAttr);
  const trailMat = new THREE.PointsMaterial({
    color: 0xffffff, size: 0.25, vertexColors: true,
    transparent: true, opacity: 0.76, depthWrite: false,
    blending: THREE.AdditiveBlending, sizeAttenuation: true
  });
  const trailPoints = new THREE.Points(trailGeo, trailMat);
  trailPoints.frustumCulled = false;
  scene.add(trailPoints);
  const trailRng = seeded(78129);
  let trailCursor = 0;

  function updateCarEffects(dt) {
    const p = playerBody.translation();
    const emitting = boostingActive || driftTime > 0.08 || (offroadActive && Math.abs(speed) > 9);
    const spawnCount = boostingActive ? 4 : driftTime > 0.08 ? 2 : offroadActive && Math.abs(speed) > 9 ? 1 : 0;
    if (emitting) {
      for (let n = 0; n < spawnCount; n++) {
        const i = trailCursor++ % trailCount;
        const sideOffset = (trailRng() - 0.5) * 1.45;
        const backOffset = 2.05 + trailRng() * 0.7;
        trailPositions[i * 3] = p.x - forward.x * backOffset + side.x * sideOffset;
        trailPositions[i * 3 + 1] = p.y + 0.18 + trailRng() * 0.48;
        trailPositions[i * 3 + 2] = p.z - forward.z * backOffset + side.z * sideOffset;
        const thrust = boostingActive ? 1.8 : 0.8;
        trailVelocity[i * 3] = -forward.x * (thrust + trailRng() * 1.5) + side.x * (trailRng() - 0.5) * 2.8;
        trailVelocity[i * 3 + 1] = 0.5 + trailRng() * 1.5;
        trailVelocity[i * 3 + 2] = -forward.z * (thrust + trailRng() * 1.5) + side.z * (trailRng() - 0.5) * 2.8;
        trailLife[i] = 0.55 + trailRng() * 0.5;
      }
    }
    for (let i = 0; i < trailCount; i++) {
      if (trailLife[i] <= 0) {
        trailColors[i * 3] = trailColors[i * 3 + 1] = trailColors[i * 3 + 2] = 0;
        continue;
      }
      trailLife[i] -= dt;
      const fade = Math.max(0, trailLife[i] / 1.05);
      trailPositions[i * 3] += trailVelocity[i * 3] * dt;
      trailPositions[i * 3 + 1] += trailVelocity[i * 3 + 1] * dt;
      trailPositions[i * 3 + 2] += trailVelocity[i * 3 + 2] * dt;
      trailVelocity[i * 3 + 1] -= 2.6 * dt;
      const boostColor = boostingActive;
      trailColors[i * 3] = fade * (boostColor ? 0.42 : 0.58);
      trailColors[i * 3 + 1] = fade * (boostColor ? 0.70 : 0.40);
      trailColors[i * 3 + 2] = fade * (boostColor ? 1.0 : 0.22);
    }
    trailPositionAttr.needsUpdate = true;
    trailColorAttr.needsUpdate = true;
  }

  function updatePhysics(dt) {
    const control = input.read();
    const p = playerBody.translation();
    const current = playerBody.linvel();
    const roadX = roadCenter(p.z);
    const pathYaw = Math.atan(roadSlope(p.z));
    const normalX = Math.cos(pathYaw);
    const normalZ = -Math.sin(pathYaw);
    const roadOffset = (p.x - roadX) * normalX;
    const offroad = Math.abs(roadOffset) > ROAD_WIDTH * 0.51;
    offroadActive = offroad;
    const lateralVelocity = current.x * normalX + current.z * normalZ;

    if (control.throttle) {
      if (speed < -0.5) speed = Math.min(0, speed + 18 * dt);
      else speed += (offroad ? 4.8 : 10.2) * dt;
    } else if (control.brake) {
      if (speed > 1.1) speed = Math.max(0, speed - 29 * dt);
      else speed -= 8.2 * dt;
    } else {
      const rollingDrag = offroad ? 2.4 : 0.72;
      speed *= Math.max(0, 1 - rollingDrag * dt);
    }

    const boosting = control.boost && boostEnergy > 0 && speed > 6 && !offroad;
    boostingActive = boosting;
    if (boosting) {
      speed += 11 * dt;
      boostEnergy = Math.max(0, boostEnergy - 24 * dt);
    } else {
      boostEnergy = Math.min(100, boostEnergy + 8 * dt);
    }

    if (control.handbrake && Math.abs(speed) > 4) {
      speed *= Math.max(0, 1 - 0.9 * dt);
      driftTime = Math.min(3, driftTime + dt);
      driftScore += Math.abs(speed) * dt * (offroad ? 4 : 8);
      if (driftScore >= driftSaveAt) {
        safeStorageSet("forestline-drift-score", String(Math.floor(driftScore)));
        driftSaveAt = Math.floor(driftScore / 100) * 100 + 100;
      }
    } else {
      driftTime = Math.max(0, driftTime - 2.8 * dt);
    }
    speed = clamp(speed, -9, 58);

    const reverseSign = speed < -0.5 ? -1 : 1;
    const speedSteerAuthority = 0.18 + 0.82 * clamp(Math.abs(speed) / 23, 0, 1);
    const steerRate = (control.handbrake ? 1.28 : 0.88) * speedSteerAuthority;
    // Steering input changes the vehicle heading continuously, rather than
    // merely adding a fixed heading offset that fades away on the next frame.
    yaw += control.steer * steerRate * reverseSign * dt;
    const yawError = THREE.MathUtils.euclideanModulo(pathYaw - yaw + Math.PI, Math.PI * 2) - Math.PI;
    const pathAssist = offroad
      ? (Math.abs(control.steer) > 0.08 ? 0.9 : 3.2)
      : (Math.abs(control.steer) > 0.08 ? 0.24 : 1.55);
    yaw += yawError * (1 - Math.exp(-pathAssist * dt));

    forward.set(Math.sin(yaw), 0, Math.cos(yaw));
    side.set(Math.cos(yaw), 0, -Math.sin(yaw));

    // Lane assistance damps unintended drift, but deliberately yields to
    // player steering so the road doesn't cancel the joystick.
    const correctionGain = offroad ? 1.75 : (Math.abs(control.steer) > 0.08 ? 0.18 : 0.62);
    const dampingGain = offroad ? 1.45 : 0.62;
    const lateralCorrection = clamp(
      -roadOffset * correctionGain - lateralVelocity * dampingGain,
      -13,
      13
    );
    const grip = offroad ? 0.58 : 1;
    const slip = (control.handbrake
      ? control.steer * Math.abs(speed) * 0.22
      : control.steer * Math.abs(speed) * 0.018) * grip;

    const vx = forward.x * speed + normalX * lateralCorrection + side.x * slip;
    const vz = forward.z * speed + normalZ * lateralCorrection + side.z * slip;
    playerBody.setLinvel({ x: vx, y: current.y, z: vz }, true);
    playerBody.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true);

    physicsWorld.step();
    const now = playerBody.translation();
    totalDistance += Math.abs(speed) * dt;
    const afterOffset = (now.x - roadCenter(now.z)) * Math.cos(Math.atan(roadSlope(now.z)));
    if (Math.abs(afterOffset) > 58 || now.y < -2.5) {
      playerBody.setTranslation({ x: roadCenter(now.z), y: roadHeight(now.z) + 0.43, z: now.z }, true);
      playerBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
      playerBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
      speed = 0;
      yaw = Math.atan(roadSlope(now.z));
    }
    if (totalDistance > bestDistance) {
      bestDistance = totalDistance;
      if (bestDistance >= nextBestSave) {
        safeStorageSet("forestline-best-distance", String(bestDistance));
        nextBestSave = Math.floor(bestDistance / 25 + 1) * 25;
      }
    }
    audio.update(speed, driftTime > 0.06, boosting);
  }

  function updateCarVisual(dt) {
    const p = playerBody.translation();
    const rot = playerBody.rotation();
    carRoot.position.set(p.x, p.y - 0.43, p.z);
    carRoot.rotation.y = yaw + (currentCar?.headingOffset ?? Math.PI);
    const steerInput = input.read().steer;
    const targetWheelAngle = steerInput * (driftTime > 0.02 ? 0.50 : 0.34);
    visualSteer += (targetWheelAngle - visualSteer) * (1 - Math.exp(-13 * dt));
    carRoot.rotation.z = driftTime > 0.02 ? -steerInput * 0.028 : 0;
    for (const wheel of carWheels) {
      if (!wheel?.steeringPivot || !wheel?.rollingPivot) continue;
      wheel.steeringPivot.rotation.y = wheel.front ? visualSteer * (wheel.steerSign || 1) : 0;
      wheel.rollingPivot.rotation.x += speed * dt / (wheel.radius || 0.43);
    }
  }
  function updateCamera(dt) {
    const p = playerBody.translation();
    const forwardX = Math.sin(yaw);
    const forwardZ = Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    const lookAhead = 8.5 + Math.min(5.5, Math.abs(speed) * 0.075);
    if (cameraMode === 2) {
      cameraDesired.set(p.x + forwardX * 0.92, p.y + 1.48, p.z + forwardZ * 0.92);
      cameraLook.set(p.x + forwardX * 28, p.y + 1.2, p.z + forwardZ * 28);
    } else {
      const dist = cameraMode === 1 ? 14.2 : 8.9;
      const height = cameraMode === 1 ? 4.9 : 3.35;
      const sideOffset = cameraMode === 1 ? -1.85 : 0;
      const orbitHeading = yaw + cameraOrbitYaw;
      const backX = Math.sin(orbitHeading);
      const backZ = Math.cos(orbitHeading);
      cameraDesired.set(
        p.x - backX * dist + Math.cos(orbitHeading) * sideOffset,
        p.y + height + cameraOrbitPitch * dist,
        p.z - backZ * dist - Math.sin(orbitHeading) * sideOffset
      );
      const groundAhead = terrainHeight(cameraDesired.x, cameraDesired.z);
      cameraDesired.y = Math.max(cameraDesired.y, groundAhead + (cameraMode === 1 ? 3.2 : 2.1));
      cameraLook.set(p.x + forwardX * lookAhead, p.y + 1.08, p.z + forwardZ * lookAhead);
    }
    camera.position.lerp(cameraDesired, 1 - Math.exp(-(cameraMode === 2 ? 11 : 7.8) * dt));
    camera.lookAt(cameraLook);
    camera.up.copy(up);
    const targetFov = cameraMode === 2 ? 72 : 58 + Math.min(10, Math.abs(speed) * 0.16);
    if (Math.abs(camera.fov - targetFov) > 0.08) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 3.4);
      camera.updateProjectionMatrix();
    }
  }
  function updateRain(dt) {
    if (!rainGroup.visible) return;
    const p = playerBody.translation();
    rainGroup.position.set(p.x, p.y + 7, p.z);
    const attr = rainGeo.attributes.position;
    for (let i = 0; i < 280; i++) {
      const y = attr.getY(i) - dt * 27;
      attr.setY(i, y < -6 ? 25 : y);
    }
    attr.needsUpdate = true;
  }
  let cameraDragPointer = null;
  let cameraDragX = 0;
  let cameraDragY = 0;
  const onCameraPointerDown = (event) => {
    if (!started || paused || cameraMode === 2) return;
    if (event.clientY < 100 || event.clientY > window.innerHeight - 170) return;
    if (event.clientX < window.innerWidth * 0.22 || event.clientX > window.innerWidth * 0.78) return;
    cameraDragPointer = event.pointerId;
    cameraDragX = event.clientX;
    cameraDragY = event.clientY;
    renderer.domElement.setPointerCapture(event.pointerId);
  };
  const onCameraPointerMove = (event) => {
    if (event.pointerId !== cameraDragPointer) return;
    const dx = event.clientX - cameraDragX;
    const dy = event.clientY - cameraDragY;
    cameraDragX = event.clientX;
    cameraDragY = event.clientY;
    cameraOrbitYaw = clamp(cameraOrbitYaw - dx * 0.004, -0.82, 0.82);
    cameraOrbitPitch = clamp(cameraOrbitPitch + dy * 0.0025, -0.18, 0.25);
  };
  const onCameraPointerRelease = (event) => {
    if (event.pointerId === cameraDragPointer) cameraDragPointer = null;
  };
  renderer.domElement.addEventListener("pointerdown", onCameraPointerDown);
  renderer.domElement.addEventListener("pointermove", onCameraPointerMove);
  renderer.domElement.addEventListener("pointerup", onCameraPointerRelease);
  renderer.domElement.addEventListener("pointercancel", onCameraPointerRelease);
  renderer.domElement.addEventListener("lostpointercapture", onCameraPointerRelease);

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, qualityHeights[quality] || 1.25);
    renderer.setPixelRatio(Math.min(dpr, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("orientationchange", () => setTimeout(resize, 180), { passive: true });
  document.addEventListener("visibilitychange", () => {
    lastFrame = 0;
    accumulator = 0;
    if (document.hidden) audio.setEnabled(false);
    else audio.setEnabled(byId("sound-toggle").checked);
  });

  const fpsToggle = byId("perf-toggle");
  fpsToggle.addEventListener("click", () => performanceUI.toggle());
  if (new URLSearchParams(location.search).get("debug") === "1") performanceUI.panel?.classList.remove("is-hidden");

  let frameCount = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (!lastFrame) lastFrame = now;
    const delta = Math.min(0.06, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    if (document.hidden) return;
    if (now - lastRender < 1000 / 60 - 0.25) return;
    lastRender = now;
    performanceUI.update();
    if (started && !paused) {
      accumulator = Math.min(0.14, accumulator + delta);
      let steps = 0;
      while (accumulator >= FIXED_DT && steps < 4) {
        updatePhysics(FIXED_DT);
        accumulator -= FIXED_DT;
        steps++;
      }
      elapsed += delta;
      hudAccumulator += delta;
      if (hudAccumulator >= 0.1) {
        renderHud();
        hudAccumulator %= 0.1;
      }
      world.update(delta, playerBody.translation().z);
      updateCarVisual(delta);
      updateCarEffects(delta);
      updateRain(delta);
      updateCamera(delta || 0.016);
    } else {
      updateCamera(delta || 0.016);
    }
    renderer.render(scene, camera);
    performanceUI.afterRender();
    frameCount++;
  }
  window.__FORESTLINE_BOOT_STAGE__ = "shader-warmup";
  try {
    await renderer.compileAsync(scene, camera);
  } catch (error) {
    console.warn("[FORESTLINE] Initial shader warm-up skipped:", error);
  }
  requestAnimationFrame(frame);
  resize();

  window.__FORESTLINE_BOOT_STAGE__ = "ready";
  byId("loading-screen").classList.add("is-hidden");
  setStatus("READY · IMPORT YOUR MODELS OR START THE DRIVE");
  return {
    renderer, scene, camera, physicsWorld, playerBody,
    destroy() {
      input.dispose();
      audio.close();
      world.dispose();
      shared.dispose();
      performanceUI.dispose();
      rainGeo.dispose();
      rainGroup.material.dispose();
      trailGeo.dispose();
      trailMat.dispose();
      disposeObject(carRoot);
      carContactShadow.geometry.dispose();
      carContactShadow.material.dispose();
      headlightRig.traverse((node) => {
        if (node.isSpotLight) node.dispose?.();
      });
      if (importedMap) disposeObject(importedMap);
      environment?.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      draco.dispose();
      physicsWorld.free();
      renderer.domElement.removeEventListener("pointerdown", onCameraPointerDown);
      renderer.domElement.removeEventListener("pointermove", onCameraPointerMove);
      renderer.domElement.removeEventListener("pointerup", onCameraPointerRelease);
      renderer.domElement.removeEventListener("pointercancel", onCameraPointerRelease);
      renderer.domElement.removeEventListener("lostpointercapture", onCameraPointerRelease);
      window.removeEventListener("resize", resize);
    }
  };
}
