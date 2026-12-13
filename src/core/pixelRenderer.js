// src/core/pixelRenderer.js - Low-resolution renderer with adaptive quality.
import * as THREE from "three";
const HEIGHTS = { high: 270, balanced: 240, battery: 180 };
export function createPixelRenderer(mount) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = false;
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x79b9bf, 1);
  renderer.domElement.id = "game-canvas";
  mount.appendChild(renderer.domElement);
  let height = HEIGHTS.balanced;
  let width = height;
  let observer = null;
  function resize() {
    const rect = mount.getBoundingClientRect();
    const w = Math.max(1, rect.width || innerWidth);
    const h = Math.max(1, rect.height || innerHeight);
    width = Math.max(1, Math.round(height * w / h));
    renderer.setSize(width, height, false);
  }
  function setQuality(quality) {
    height = HEIGHTS[quality] || HEIGHTS.balanced;
    resize();
  }
  if (typeof ResizeObserver === "function") {
    observer = new ResizeObserver(resize);
    observer.observe(mount);
  }
  addEventListener("resize", resize, { passive: true });
  resize();
  return {
    renderer,
    getResolution: () => ({ width, height }),
    setQuality,
    dispose() {
      removeEventListener("resize", resize);
      observer?.disconnect();
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}