// src/game/hud.js - Driving dashboard, relic progress, toast and menus.
function byId(id) { return document.getElementById(id); }
export function createHud() {
  const nodes = {
    speed: byId("speed-value"), speedFill: byId("speed-fill"), gear: byId("gear-value"),
    drive: byId("drive-state"), timer: byId("timer-value"), relic: byId("relic-count"),
    checkpoint: byId("checkpoint-label"), objective: byId("objective-text"),
    progress: byId("objective-fill"), toast: byId("toast"), boot: byId("boot-status")
  };
  let toastTimer = 0;
  function toast(message) {
    nodes.toast.textContent = message;
    nodes.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => nodes.toast.classList.remove("show"), 1650);
  }
  function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const whole = Math.floor(seconds % 60);
    const tenths = Math.floor((seconds % 1) * 10);
    return String(minutes).padStart(2, "0") + ":" + String(whole).padStart(2, "0") + "." + tenths;
  }
  function update(vehicle, progress) {
    const kmh = Math.round(Math.abs(vehicle.speed) * 3.6);
    nodes.speed.textContent = String(kmh).padStart(3, "0");
    nodes.speedFill.style.width = Math.min(100, kmh / 180 * 100) + "%";
    nodes.gear.textContent = vehicle.speed < -0.5 ? "R" : (kmh < 2 ? "N" : String(Math.min(6, Math.max(1, Math.ceil(kmh / 28)))));
    nodes.drive.textContent = vehicle.boosting ? "BOOST" : vehicle.drift ? "DRIFT" : vehicle.offroad ? "OFFROAD" : "CRUISE";
    nodes.timer.textContent = formatTime(progress.elapsed);
    nodes.relic.textContent = progress.relics + " / 12 RELICS";
    nodes.checkpoint.textContent = "CHECKPOINT " + String(progress.checkpoints + 1).padStart(2, "0");
    nodes.progress.style.width = (progress.relics / 12 * 100) + "%";
    nodes.objective.textContent = progress.completed ? "Island collection complete" : (progress.mode === "TIME TRIAL" ? "Clear all four gates" : "Find the glowing relics");
    byId("mode-label").textContent = progress.mode;
  }
  function setRunning(running) {
    byId("game-hud").classList.toggle("is-hidden", !running);
    byId("touch-controls").classList.toggle("is-hidden", !running);
    byId("quick-tools").classList.toggle("is-hidden", !running);
  }
  function setBoot(message) { nodes.boot.textContent = message; }
  function toggleModal(id, visible) { byId(id).classList.toggle("is-hidden", !visible); }
  return { update, toast, setRunning, setBoot, toggleModal };
}