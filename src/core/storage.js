// src/core/storage.js - Versioned and failure-safe local save storage.
const KEY = "pixel-coast-drifter-save-v1";
const EMPTY = { version: 1, relics: 0, bestDrift: 0, bestTime: null, sound: true, quality: "balanced", fps: 60 };
export function loadSave() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!parsed || parsed.version !== 1) return { ...EMPTY };
    return { ...EMPTY, ...parsed };
  } catch { return { ...EMPTY }; }
}
export function saveGame(patch) {
  try {
    const current = loadSave();
    localStorage.setItem(KEY, JSON.stringify({ ...current, ...patch, version: 1 }));
    return true;
  } catch { return false; }
}
export function clearRun() {
  return saveGame({ relics: 0, bestDrift: 0 });
}