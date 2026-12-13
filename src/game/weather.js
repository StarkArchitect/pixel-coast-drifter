// src/game/weather.js - Clear, overcast and storm lighting with cheap rain particles.
import * as THREE from "three";
const WEATHER = [
  { name: "CLEAR", sky: 0x79b9bf, fog: 0x9bc8c1, light: 2.35 },
  { name: "OVERCAST", sky: 0x718b91, fog: 0x879e9d, light: 1.35 },
  { name: "STORM", sky: 0x405762, fog: 0x596d72, light: 0.82 }
];
export function createWeather(scene, renderer, keyLight) {
  const count = 260;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i*3] = (Math.random() - 0.5) * 110;
    positions[i*3+1] = Math.random() * 25 + 4;
    positions[i*3+2] = (Math.random() - 0.5) * 110;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const rain = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xc5e4e4, size: 0.09, transparent: true, opacity: 0.65 }));
  rain.visible = false;
  scene.add(rain);
  scene.fog = new THREE.Fog(WEATHER[0].fog, 65, 135);
  let index = 0;
  function apply() {
    const current = WEATHER[index];
    scene.background.setHex(current.sky);
    scene.fog.color.setHex(current.fog);
    keyLight.intensity = current.light;
    rain.visible = index === 2;
    renderer.setClearColor(current.sky, 1);
    return current.name;
  }
  function cycle() {
    index = (index + 1) % WEATHER.length;
    return apply();
  }
  function set(name) {
    const next = WEATHER.findIndex(item => item.name.toLowerCase() === name.toLowerCase());
    if (next >= 0) index = next;
    return apply();
  }
  function update(dt, cameraPosition) {
    if (!rain.visible) return;
    const attr = geometry.attributes.position;
    for (let i = 0; i < count; i++) {
      const y = attr.getY(i) - dt * 27;
      attr.setY(i, y < 1 ? 28 : y);
    }
    attr.needsUpdate = true;
    rain.position.x = cameraPosition.x;
    rain.position.z = cameraPosition.z;
  }
  return { cycle, set, update, get name() { return WEATHER[index].name; } };
}