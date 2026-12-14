// src/main.js - Forestline Infinite Drive entry point with readable runtime diagnostics.
import "./style.css";
import { startCarGame } from "./car-game.js";

const status = document.getElementById("asset-status");
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register(new URL("./sw.js", document.baseURI), {
    scope: new URL("./", document.baseURI).pathname
  }).catch((error) => console.warn("[FORESTLINE] service worker unavailable", error));
}

function showBootFailure(error) {
  console.error("[FORESTLINE] startup failed", error);
  const detail = error instanceof Error ? error.message : String(error || "Unknown error");
  const stage = window.__FORESTLINE_BOOT_STAGE__ || "module-loading";
  const loading = document.getElementById("loading-screen");
  if (loading) loading.classList.add("is-hidden");
  const title = document.querySelector("#start-screen h1");
  const description = document.querySelector("#start-screen .start-description");
  const startButton = document.getElementById("start-drive");
  if (title) title.textContent = "ENGINE ERROR";
  if (description) {
    description.textContent = "Startup stopped during " + stage + ": " + detail + ". Use RETRY after the page reloads.";
  }
  if (startButton) {
    startButton.querySelector("span").textContent = "RETRY ENGINE";
    startButton.addEventListener("click", () => location.reload(), { once: true });
  }
  if (status) status.textContent = "ENGINE ERROR · " + stage + " · " + detail;
}

window.addEventListener("error", (event) => {
  console.error("[FORESTLINE] window error", event.error || event.message);
});
window.addEventListener("unhandledrejection", (event) => {
  console.error("[FORESTLINE] unhandled rejection", event.reason);
});

startCarGame().catch(showBootFailure);
