// src/game/vehicle.js - Procedural car model and arcade drift driving controller.
import * as THREE from "three";
function material(color, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness, flatShading: true });
}
export function createVehicle(scene, physics, island, spawn, audio) {
  const group = new THREE.Group();
  group.name = "coastline-coupe";
  const bodyMat = material(0xe4a35d);
  const darkMat = material(0x193944);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x8fc7c1, roughness: 0.2, metalness: 0.25, flatShading: true });
  const trimMat = material(0xe7d2a6);
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.62, 3.35), bodyMat);
  chassis.position.y = 0.1;
  group.add(chassis);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.22, 1.08), trimMat);
  hood.position.set(0, 0.48, -1.0);
  group.add(hood);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.73, 1.55), glassMat);
  cabin.position.set(0, 0.67, 0.35);
  group.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.12, 1.15), bodyMat);
  roof.position.set(0, 1.06, 0.36);
  group.add(roof);
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.18, 0.18), darkMat);
  frontBumper.position.set(0, -0.08, -1.72);
  group.add(frontBumper);
  for (const x of [-0.62, 0.62]) {
    const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.08), material(0xffedba, 0.1));
    headlight.position.set(x, 0.25, -1.7);
    group.add(headlight);
    const rearLight = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.15, 0.08), material(0xd85b4e));
    rearLight.position.set(x, 0.22, 1.7);
    group.add(rearLight);
  }
  const wheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.32, 10);
  const wheelMat = material(0x17242a);
  const hubMat = material(0xc9c5a8, 0.15);
  const wheels = [];
  for (const x of [-0.98, 0.98]) {
    for (const z of [-1.08, 1.12]) {
      const wheel = new THREE.Group();
      const tire = new THREE.Mesh(wheelGeo, wheelMat);
      tire.rotation.z = Math.PI / 2;
      wheel.add(tire);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.34, 8), hubMat);
      hub.rotation.z = Math.PI / 2;
      wheel.add(hub);
      wheel.position.set(x, -0.02, z);
      group.add(wheel);
      wheels.push(wheel);
    }
  }
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.1, 0.24), darkMat);
  spoiler.position.set(0, 0.55, 1.55);
  group.add(spoiler);
  scene.add(group);

  const state = {
    position: new THREE.Vector3(spawn.x, spawn.y, spawn.z),
    yaw: -Math.PI / 2,
    speed: 0,
    drift: false,
    driftScore: 0,
    bestDrift: 0,
    boostEnergy: 100,
    boosting: false,
    offroad: false
  };
  const forward = new THREE.Vector3();
  const side = new THREE.Vector3();

  function reset() {
    state.speed = 0;
    state.yaw = -Math.PI / 2;
    state.boostEnergy = 100;
    state.position.set(spawn.x, spawn.y, spawn.z);
    physics.reset(state.position, state.yaw);
    group.position.copy(state.position);
    group.rotation.set(0, state.yaw, 0);
  }

  function update(dt, input) {
    const roadDistance = island.distanceToRoad(state.position);
    state.offroad = roadDistance > 4.8;
    const grip = state.offroad ? 0.45 : 1;
    if (input.gas) state.speed += 11.5 * grip * dt;
    if (input.brake) {
      if (state.speed > 1.2) state.speed -= 22 * dt;
      else state.speed -= 7 * dt;
    }
    const drag = state.offroad ? 2.6 : 0.75;
    state.speed -= Math.sign(state.speed) * drag * Math.abs(state.speed) * dt * 0.1;
    if (!input.gas && !input.brake) state.speed *= Math.max(0, 1 - 0.10 * dt);
    state.boosting = Boolean(input.boost && state.boostEnergy > 1 && state.speed > 1);
    if (state.boosting) {
      state.speed += 18 * dt;
      state.boostEnergy = Math.max(0, state.boostEnergy - 25 * dt);
    } else state.boostEnergy = Math.min(100, state.boostEnergy + 8 * dt);
    state.speed = THREE.MathUtils.clamp(state.speed, -9, 43);

    const steerFactor = THREE.MathUtils.clamp(Math.abs(state.speed) / 8, 0.2, 1.15);
    const turnRate = input.drift ? 2.35 : 1.55;
    state.yaw -= input.steer * turnRate * steerFactor * dt * Math.sign(state.speed || 1);
    forward.set(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
    side.set(Math.cos(state.yaw), 0, -Math.sin(state.yaw));
    state.drift = Boolean(input.drift && Math.abs(state.speed) > 5 && Math.abs(input.steer) > 0.08);
    const slip = state.drift ? input.steer * Math.abs(state.speed) * 0.22 : input.steer * Math.abs(state.speed) * 0.025;
    const vx = forward.x * state.speed + side.x * slip;
    const vz = forward.z * state.speed + side.z * slip;
    const oldVelocity = physics.body.linvel();
    physics.body.setLinvel({ x: vx, y: oldVelocity.y, z: vz }, true);
    physics.body.setRotation({ x: 0, y: Math.sin(state.yaw / 2), z: 0, w: Math.cos(state.yaw / 2) }, true);
    physics.step();

    const p = physics.body.translation();
    state.position.set(p.x, p.y, p.z);
    if (Math.hypot(p.x, p.z) > 55 || p.y < -1.7) {
      const angle = Math.atan2(p.z, p.x);
      const x = Math.cos(angle) * 52;
      const z = Math.sin(angle) * 52;
      state.position.set(x, island.terrainHeight(x,z) + 1.4, z);
      state.speed *= 0.45;
      physics.reset(state.position, state.yaw);
    }
    group.position.copy(state.position);
    group.rotation.set(0, state.yaw, state.drift ? input.steer * -0.07 : 0);
    for (const wheel of wheels) wheel.rotation.x += state.speed * dt / 0.48;
    if (state.drift) {
      state.driftScore += Math.abs(input.steer) * Math.abs(state.speed) * dt * 1.6;
      state.bestDrift = Math.max(state.bestDrift, state.driftScore);
    } else if (state.driftScore > 0) state.driftScore = Math.max(0, state.driftScore - 22 * dt);
    audio?.update(state.speed, state.drift, state.boosting);
    return state;
  }

  return { group, state, update, reset, dispose() { scene.remove(group); } };
}