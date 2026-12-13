// src/game/physics.js - Rapier terrain collision and car rigid body.
import RAPIER from "@dimforge/rapier3d-compat";
export async function createPhysics(island, spawn) {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = 1 / 60;
  const groundBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  const terrainCollider = RAPIER.ColliderDesc.trimesh(island.physicsVertices, island.physicsIndices).setFriction(1).setRestitution(0);
  world.createCollider(terrainCollider, groundBody);
  const bridgeBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(36, 1.35, 0));
  world.createCollider(RAPIER.ColliderDesc.cuboid(4.3, 0.38, 9.5).setFriction(1), bridgeBody);
  const carDesc = RAPIER.RigidBodyDesc.dynamic().setTranslation(spawn.x, spawn.y, spawn.z).setLinearDamping(0.28).setAngularDamping(7).setCanSleep(false).setEnabledRotations(false, true, false);
  const body = world.createRigidBody(carDesc);
  world.createCollider(RAPIER.ColliderDesc.cuboid(0.86, 0.42, 1.45).setFriction(0.9).setRestitution(0.03).setDensity(1.1), body);
  function step() { world.step(); }
  function reset(position, yaw) {
    body.setTranslation(position, true);
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true);
  }
  return { world, body, step, reset, dispose() { world.free(); } };
}