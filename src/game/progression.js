// src/game/progression.js - Relics, checkpoints, time trial and local bests.
import * as THREE from "three";
import { saveGame, loadSave } from "../core/storage.js";
export function createProgression(scene, island, onEvent) {
  const relics = [], checkpoints = [];
  const ringMaterial = new THREE.MeshStandardMaterial({ color: 0x9cf3d4, emissive: 0x36b995, emissiveIntensity: 1.3, roughness: 0.25, metalness: 0.35 });
  const gemMaterial = new THREE.MeshStandardMaterial({ color: 0xf4d89b, emissive: 0x9a6434, emissiveIntensity: 0.5, roughness: 0.2, flatShading: true });
  for (let i = 0; i < 12; i++) {
    const p = island.roadCurve.getPointAt((i + 0.5) / 12);
    let y = island.terrainHeight(p.x, p.z) + 1.25;
    if (Math.abs(p.x - 36) < 6 && Math.abs(p.z) < 11) y = 3.05;
    const relic = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.075, 5, 12), ringMaterial);
    ring.rotation.x = Math.PI / 2;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), gemMaterial);
    gem.rotation.y = 0.6;
    relic.add(ring, gem);
    relic.position.set(p.x, y, p.z);
    scene.add(relic);
    relics.push({ group: relic, collected: false, phase: i * 0.71, baseY: y });
  }
  const checkpointMaterial = new THREE.MeshStandardMaterial({ color: 0xe8c38a, emissive: 0x9a633b, emissiveIntensity: 0.55, roughness: 0.4 });
  for (let i = 0; i < 4; i++) {
    const p = island.roadCurve.getPointAt((i + 0.25) / 4);
    const gate = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.16, 6, 20), checkpointMaterial);
    gate.position.set(p.x, island.terrainHeight(p.x, p.z) + 2.8, p.z);
    scene.add(gate);
    checkpoints.push({ mesh: gate, position: p.clone(), hit: false });
  }
  const prior = loadSave();
  const state = { relics: 0, checkpoints: 0, elapsed: 0, mode: "FREE ROAM", bestTime: prior.bestTime, completed: false };
  function update(dt, position, vehicleState) {
    state.elapsed += dt;
    for (const relic of relics) {
      if (relic.collected) continue;
      relic.phase += dt * 1.5;
      relic.group.rotation.y += dt * 0.8;
      relic.group.position.y = relic.baseY + Math.sin(relic.phase) * 0.19;
      const dx = position.x - relic.group.position.x;
      const dz = position.z - relic.group.position.z;
      const dy = position.y - relic.group.position.y;
      if (dx*dx + dz*dz + dy*dy < 5.2) {
        relic.collected = true;
        relic.group.visible = false;
        state.relics++;
        saveGame({ relics: state.relics });
        onEvent?.("RELIC FOUND  +1");
        if (state.relics === relics.length) {
          state.completed = true;
          onEvent?.("COASTAL COLLECTION COMPLETE");
        }
      }
    }
    if (state.mode === "TIME TRIAL" && !state.completed) {
      const target = checkpoints[state.checkpoints];
      if (target) {
        target.mesh.rotation.y += dt * 0.6;
        const dx = position.x - target.position.x;
        const dz = position.z - target.position.z;
        if (dx*dx + dz*dz < 20) {
          target.hit = true;
          target.mesh.visible = false;
          state.checkpoints++;
          onEvent?.("CHECKPOINT " + String(state.checkpoints).padStart(2, "0"));
          if (state.checkpoints === 4) {
            state.completed = true;
            if (state.bestTime === null || state.elapsed < state.bestTime) {
              state.bestTime = state.elapsed;
              saveGame({ bestTime: state.bestTime });
            }
            onEvent?.("TIME TRIAL COMPLETE");
          }
        }
      }
    }
    if (vehicleState && vehicleState.bestDrift > (prior.bestDrift || 0)) saveGame({ bestDrift: Math.floor(vehicleState.bestDrift) });
    return state;
  }
  function startTrial() {
    state.mode = "TIME TRIAL";
    state.elapsed = 0;
    state.checkpoints = 0;
    state.completed = false;
    checkpoints.forEach(item => { item.hit = false; item.mesh.visible = true; });
  }
  function reset() {
    state.relics = 0;
    state.checkpoints = 0;
    state.elapsed = 0;
    state.mode = "FREE ROAM";
    state.completed = false;
    relics.forEach(item => { item.collected = false; item.group.visible = true; });
    checkpoints.forEach(item => { item.hit = false; item.mesh.visible = true; });
    saveGame({ relics: 0 });
  }
  return { state, update, reset, startTrial, dispose() {
    relics.forEach(item => scene.remove(item.group));
    checkpoints.forEach(item => scene.remove(item.mesh));
  } };
}