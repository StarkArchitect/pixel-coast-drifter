// src/core/debugOverlay.js - Diagnostics that work without Safari devtools.
export function createDebugOverlay(renderer, pixelRig) {
  const enabled = new URLSearchParams(location.search).get("debug") === "1";
  if (!enabled) return { update() {}, setContextLost() {}, dispose() {} };
  const panel = document.createElement("aside");
  panel.id = "debug-panel";
  panel.style.cssText = "position:fixed;z-index:50;top:max(8px,env(safe-area-inset-top));right:max(8px,env(safe-area-inset-right));width:min(260px,43vw);padding:10px;background:#071b25ed;border:1px solid #9fe7d0;color:#e5f5e8;font:10px/1.6 ui-monospace,monospace;backdrop-filter:blur(8px)";
  panel.innerHTML = "<b style='color:#9fe7d0'>PIXEL COAST / DEBUG</b><pre id='debug-values' style='white-space:pre-wrap;margin:8px 0'></pre><pre id='debug-errors' style='white-space:pre-wrap;color:#ffc0aa;max-height:60px;overflow:auto'>No errors</pre><button id='debug-copy' style='width:100%;height:32px;background:#9fe7d0;color:#08232c;border:0;font-weight:900'>COPY REPORT</button>";
  document.body.appendChild(panel);
  const values = panel.querySelector("#debug-values");
  const errorsNode = panel.querySelector("#debug-errors");
  const errors = [];
  let lost = false, fps = 0, count = 0, last = performance.now(), frameMs = 0, lastReport = {};
  function record(message) {
    errors.push(String(message));
    if (errors.length > 8) errors.shift();
    errorsNode.textContent = errors.slice(-4).join("\n") || "No errors";
  }
  const oldError = window.onerror;
  const onError = (message, source, line, column, error) => {
    record(error?.stack || (String(message) + " " + String(source) + ":" + line + ":" + column));
    if (typeof oldError === "function") oldError(message, source, line, column, error);
    return false;
  };
  const onReject = event => record("Promise: " + String(event.reason?.stack || event.reason));
  window.onerror = onError;
  addEventListener("unhandledrejection", onReject);
  function update(delta, state = {}) {
    count++;
    frameMs = delta;
    const now = performance.now();
    if (now - last > 600) { fps = Math.round(count * 1000 / (now - last)); count = 0; last = now; }
    const info = renderer.info;
    lastReport = { fps, frameMs, calls: info.render.calls, triangles: info.render.triangles, textures: info.memory.textures, resolution: pixelRig.getResolution(), quality: state.quality || "balanced", contextLost: lost, errors, userAgent: navigator.userAgent };
    values.textContent = ["FPS: " + fps, "FRAME: " + frameMs.toFixed(1) + " ms", "CALLS: " + info.render.calls, "TRIANGLES: " + info.render.triangles, "TEXTURES: " + info.memory.textures, "RES: " + lastReport.resolution.width + "x" + lastReport.resolution.height, "QUALITY: " + lastReport.quality, "WEBGL: " + (lost ? "LOST" : "READY")].join("\n");
  }
  function onCopy() {
    const report = JSON.stringify({ ...lastReport, time: new Date().toISOString() }, null, 2);
    const fallback = () => {
      const field = document.createElement("textarea");
      field.value = report;
      field.style.cssText = "position:fixed;opacity:0";
      document.body.appendChild(field);
      field.select();
      const ok = document.execCommand("copy");
      field.remove();
      panel.querySelector("button").textContent = ok ? "REPORT COPIED" : "COPY NOT AVAILABLE";
    };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(report).then(() => panel.querySelector("button").textContent = "REPORT COPIED", fallback);
    else fallback();
  }
  panel.querySelector("button").addEventListener("click", onCopy);
  return {
    update,
    setContextLost(value) { lost = value; },
    dispose() {
      removeEventListener("unhandledrejection", onReject);
      if (window.onerror === onError) window.onerror = oldError;
      panel.remove();
    }
  };
}