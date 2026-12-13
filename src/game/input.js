// src/game/input.js - Multi-touch steering and independent pedal controls.
import * as THREE from "three";
import "./input.css";
export function createInput() {
  const base = document.querySelector("#stick-base");
  const knob = document.querySelector("#stick-knob");
  const state = { steer: 0, gas: false, brake: false, drift: false, boost: false };
  const touch = { gas: false, brake: false, drift: false, boost: false };
  const keys = new Set();
  let stickPointer = null;
  let steeringMode = "joystick";
  const activePointers = new Map();
  const left = document.createElement("button");
  const right = document.createElement("button");
  left.className = "drive-button arrow-button";
  right.className = "drive-button arrow-button";
  left.dataset.action = "left";
  right.dataset.action = "right";
  left.innerHTML = "<span>LEFT</span><b>◀</b>";
  right.innerHTML = "<span>RIGHT</span><b>▶</b>";
  base.parentElement.insertBefore(left, base);
  base.parentElement.insertBefore(right, base);

  function hasAction(action) {
    for (const value of activePointers.values()) if (value === action) return true;
    return false;
  }
  function setAction(action, value) {
    if (action === "left") state.steer = value ? -1 : (hasAction("right") ? 1 : 0);
    else if (action === "right") state.steer = value ? 1 : (hasAction("left") ? -1 : 0);
    else if (action in touch) touch[action] = value;
    document.querySelector('[data-action="' + action + '"]')?.classList.toggle("active", value);
  }
  base.addEventListener("pointerdown", event => {
    if (steeringMode !== "joystick") return;
    event.preventDefault();
    stickPointer = event.pointerId;
    base.setPointerCapture(event.pointerId);
    moveStick(event);
  });
  function moveStick(event) {
    if (event.pointerId !== stickPointer) return;
    const rect = base.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const max = rect.width * 0.34;
    state.steer = THREE.MathUtils.clamp(dx / max, -1, 1);
    knob.style.transform = "translate(" + (state.steer * max) + "px,0)";
  }
  base.addEventListener("pointermove", moveStick);
  function releaseStick(event) {
    if (event.pointerId !== stickPointer) return;
    stickPointer = null;
    state.steer = 0;
    knob.style.transform = "translate(0,0)";
  }
  base.addEventListener("pointerup", releaseStick);
  base.addEventListener("pointercancel", releaseStick);

  document.querySelectorAll(".drive-button").forEach(button => {
    const action = button.dataset.action;
    button.addEventListener("pointerdown", event => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      activePointers.set(event.pointerId, action);
      setAction(action, true);
    });
    const release = event => {
      const active = activePointers.get(event.pointerId);
      if (!active) return;
      activePointers.delete(event.pointerId);
      setAction(active, hasAction(active));
    };
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
  });
  addEventListener("keydown", event => {
    const key = event.key.toLowerCase();
    keys.add(key);
    if (["arrowup","arrowdown","arrowleft","arrowright"," "].includes(key)) event.preventDefault();
  });
  addEventListener("keyup", event => keys.delete(event.key.toLowerCase()));

  function updateKeyboard() {
    state.gas = touch.gas || keys.has("arrowup") || keys.has("w");
    state.brake = touch.brake || keys.has("arrowdown") || keys.has("s");
    state.drift = touch.drift || keys.has(" ");
    state.boost = touch.boost || keys.has("shift");
    if (keys.has("arrowleft") || keys.has("a")) state.steer = -1;
    else if (keys.has("arrowright") || keys.has("d")) state.steer = 1;
    else if (steeringMode === "buttons") {
      if (hasAction("left")) state.steer = -1;
      else if (hasAction("right")) state.steer = 1;
      else state.steer = 0;
    } else if (stickPointer === null) state.steer = 0;
  }
  return {
    read() { updateKeyboard(); return state; },
    setSteeringMode(mode) {
      steeringMode = mode;
      base.style.display = mode === "joystick" ? "block" : "none";
      left.style.display = mode === "buttons" ? "flex" : "none";
      right.style.display = mode === "buttons" ? "flex" : "none";
      state.steer = 0;
    },
    reset() {
      state.steer = 0; state.gas = false; state.brake = false; state.drift = false; state.boost = false;
      touch.gas = false; touch.brake = false; touch.drift = false; touch.boost = false;
      activePointers.clear();
    }
  };
}