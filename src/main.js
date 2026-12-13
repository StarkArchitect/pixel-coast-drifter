// src/main.js - Full Pixel Coast Drifter game entry point.
import * as THREE from "three";
import "./style.css";
import { createPixelRenderer } from "./core/pixelRenderer.js";
import { createDebugOverlay } from "./core/debugOverlay.js";
import { loadSave, saveGame } from "./core/storage.js";
import { createIsland, distanceToRoad } from "./world/island.js";
import { createProps } from "./world/props.js";
import { createPhysics } from "./game/physics.js";
import { createVehicle } from "./game/vehicle.js";
import { createInput } from "./game/input.js";
import { createProgression } from "./game/progression.js";
import { createAudio } from "./game/audio.js";
import { createWeather } from "./game/weather.js";
import { createHud } from "./game/hud.js";

const byId = id => document.getElementById(id);

async function boot() {
  const host = byId("game-canvas-host");
  const pixelRig = createPixelRenderer(host);
  const renderer = pixelRig.renderer;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x79b9bf);
  scene.fog = new THREE.Fog(0x9bc8c1, 65, 135);

  const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 240);
  camera.position.set(-10, 8, -41);
  const hemisphere = new THREE.HemisphereLight(0xd6f0df, 0x31483e, 1.65);
  scene.add(hemisphere);
  const keyLight = new THREE.DirectionalLight(0xffd9a1, 2.35);
  keyLight.position.set(-28, 35, -24);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0x9bd7d4, 0.45);
  fillLight.position.set(26, 15, 30);
  scene.add(fillLight);

  const island = createIsland(scene);
  island.distanceToRoad = position => distanceToRoad(position, island.roadCurve);
  const props = createProps(scene, island);
  const weather = createWeather(scene, renderer, keyLight);
  const audio = createAudio();
  const hud = createHud();
  const input = createInput();
  const save = loadSave();

  const spawn = {
    x: 0,
    y: island.terrainHeight(0, -37) + 0.74,
    z: -37
  };
  hud.setBoot("LOADING RAPIER PHYSICS…");
  const physics = await createPhysics(island, spawn);
  const vehicle = createVehicle(scene, physics, island, spawn, audio);
  const progression = createProgression(scene, island, message => {
    hud.toast(message);
    audio.play(message.indexOf("RELIC") >= 0 ? "collect" : "checkpoint");
  });
  const debug = createDebugOverlay(renderer, pixelRig);

  let started = false;
  let paused = false;
  let lastTime = 0;
  let lastRender = 0;
  let accumulator = 0;
  let elapsedRender = 0;
  let slowFrames = 0;
  let currentQuality = save.quality || "balanced";
  let targetFps = Number(save.fps) || 60;
  let frameNumber = 0;
  pixelRig.setQuality(currentQuality);
  byId("quality-select").value = currentQuality;
  byId("fps-select").value = String(targetFps);
  byId("sound-button").querySelector("small").textContent = save.sound ? "SOUND ON" : "SOUND OFF";
  audio.setEnabled(save.sound !== false);

  const follow = new THREE.Vector3();
  const look = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  function resize() {
    camera.aspect = Math.max(0.1, innerWidth / Math.max(1, innerHeight));
    camera.updateProjectionMatrix();
    pixelRig.renderer.setSize(pixelRig.getResolution().width, pixelRig.getResolution().height, false);
  }
  addEventListener("resize", resize, { passive: true });

  function updateCamera(dt) {
    const state = vehicle.state;
    forward.set(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
    follow.set(
      state.position.x - forward.x * 10.5,
      state.position.y + 6.2,
      state.position.z - forward.z * 10.5
    );
    camera.position.lerp(follow, 1 - Math.exp(-3.8 * dt));
    look.set(
      state.position.x + forward.x * 3.4,
      state.position.y + 1.1,
      state.position.z + forward.z * 3.4
    );
    camera.lookAt(look);
    camera.up.copy(up);
  }

  const canvas = renderer.domElement;
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    debug.setContextLost(true);
    hud.setBoot("GRAPHICS PAUSED / WEBGL CONTEXT LOST");
  });
  canvas.addEventListener("webglcontextrestored", () => {
    debug.setContextLost(false);
    hud.setBoot("WEBGL RESTORED");
  });

  byId("start-button").addEventListener("click", async () => {
    try {
      await audio.start();
      started = true;
      paused = false;
      byId("start-screen").classList.add("is-hidden");
      hud.setRunning(true);
      hud.setBoot("ISLAND ENGINE / RUNNING");
      audio.play("checkpoint");
    } catch (error) {
      hud.toast("AUDIO UNAVAILABLE — DRIVE READY");
      started = true;
      byId("start-screen").classList.add("is-hidden");
      hud.setRunning(true);
    }
  });

  function pauseGame() {
    if (!started || paused) return;
    paused = true;
    hud.toggleModal("pause-screen", true);
    hud.setRunning(false);
  }
  function resumeGame() {
    paused = false;
    hud.toggleModal("pause-screen", false);
    hud.toggleModal("settings-screen", false);
    hud.setRunning(started);
    lastTime = 0;
  }
  byId("pause-button").addEventListener("click", pauseGame);
  byId("resume-button").addEventListener("click", resumeGame);
  byId("restart-button").addEventListener("click", () => {
    vehicle.reset();
    progression.reset();
    input.reset();
    resumeGame();
    hud.toast("BACK TO THE COAST");
  });
  byId("settings-button").addEventListener("click", () => {
    paused = true;
    hud.toggleModal("settings-screen", true);
    hud.setRunning(false);
  });
  byId("settings-close").addEventListener("click", resumeGame);
  byId("quality-select").addEventListener("change", event => {
    currentQuality = event.target.value;
    pixelRig.setQuality(currentQuality);
    saveGame({ quality: currentQuality });
    hud.toast("GRAPHICS: " + currentQuality.toUpperCase());
  });
  byId("fps-select").addEventListener("change", event => {
    targetFps = Number(event.target.value);
    saveGame({ fps: targetFps });
    hud.toast("FRAME LIMIT: " + targetFps + " FPS");
  });
  byId("steer-select").addEventListener("change", event => {
    input.setSteeringMode(event.target.value);
  });
  byId("sound-button").addEventListener("click", () => {
    audio.setEnabled(!audio.enabled);
    byId("sound-button").querySelector("small").textContent = audio.enabled ? "SOUND ON" : "SOUND OFF";
    saveGame({ sound: audio.enabled });
  });
  byId("weather-button").addEventListener("click", () => {
    const name = weather.cycle();
    byId("weather-button").querySelector("small").textContent = name;
    byId("weather-button").querySelector("span").textContent = name === "STORM" ? "☂" : name === "OVERCAST" ? "☁" : "☀";
    hud.toast("WEATHER: " + name);
  });

  const trialButton = document.createElement("button");
  trialButton.className = "tool-button";
  trialButton.innerHTML = "<span>◷</span><small>TIME TRIAL</small>";
  byId("quick-tools").insertBefore(trialButton, byId("weather-button"));
  trialButton.addEventListener("click", () => {
    progression.startTrial();
    vehicle.reset();
    hud.toast("TIME TRIAL STARTED");
  });

  input.setSteeringMode(byId("steer-select").value);
  hud.setBoot("READY / TAP TO DRIVE");
  updateCamera(0.016);
  renderer.render(scene, camera);

  function frame(now) {
    requestAnimationFrame(frame);
    if (!lastTime) lastTime = now;
    const delta = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    if (document.hidden) return;
    const renderInterval = 1000 / targetFps;
    if (now - lastRender < renderInterval - 0.25) return;
    const frameMs = now - lastRender || 16.67;
    lastRender = now;
    elapsedRender += delta;
    frameNumber++;

    if (started && !paused) {
      accumulator = Math.min(0.12, accumulator + delta);
      let steps = 0;
      while (accumulator >= 1 / 60 && steps < 3) {
        const controls = input.read();
        const state = vehicle.update(1 / 60, controls);
        progression.update(1 / 60, state.position, state);
        accumulator -= 1 / 60;
        steps++;
      }
      props.update(delta);
      weather.update(delta, camera.position);
      hud.update(vehicle.state, progression.state);
      if (frameMs > 24) slowFrames++;
      else slowFrames = Math.max(0, slowFrames - 2);
      if (slowFrames > 180 && currentQuality === "high") {
        currentQuality = "balanced";
        pixelRig.setQuality(currentQuality);
        byId("quality-select").value = currentQuality;
        hud.toast("AUTO QUALITY: BALANCED");
        saveGame({ quality: currentQuality });
        slowFrames = 0;
      } else if (slowFrames > 260 && currentQuality === "balanced") {
        currentQuality = "battery";
        pixelRig.setQuality(currentQuality);
        byId("quality-select").value = currentQuality;
        hud.toast("AUTO QUALITY: BATTERY");
        saveGame({ quality: currentQuality });
        slowFrames = 0;
      }
    }
    updateCamera(delta || 0.016);
    renderer.render(scene, camera);
    debug.update(frameMs, { quality: currentQuality });
  }

  document.addEventListener("visibilitychange", () => {
    lastTime = 0;
    accumulator = 0;
  });
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register(new URL("./sw.js", document.baseURI), { scope: new URL("./", document.baseURI).pathname }).catch(() => {});
  }

  window.__game = {
    version: "1.0.0",
    phase: 6,
    renderer,
    scene,
    camera,
    vehicle,
    physics,
    progression,
    weather,
    get started() { return started; },
    get paused() { return paused; },
    destroy() {
      debug.dispose();
      progression.dispose();
      physics.dispose();
      pixelRig.dispose();
    }
  };
  requestAnimationFrame(frame);
}

boot().catch(error => {
  console.error("Pixel Coast Drifter failed to initialize", error);
  const status = byId("boot-status");
  if (status) status.textContent = "ENGINE ERROR — RELOAD TO RETRY";
  const title = document.querySelector("#start-screen h1");
  const copy = document.querySelector("#start-screen p");
  if (title) title.textContent = "ENGINE ERROR";
  if (copy) copy.textContent = "The island engine could not initialize. Open ?debug=1 after reloading and share the error report.";
});