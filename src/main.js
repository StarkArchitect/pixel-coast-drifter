// src/main.js - Forestline Infinite Drive entry point and guarded boot.
import "./style.css";
import { startCarGame } from "./car-game.js";

const status = document.getElementById("asset-status");
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register(new URL("./sw.js", document.baseURI), { scope: new URL("./", document.baseURI).pathname }).catch((error) => console.warn("[FORESTLINE] service worker unavailable", error));
}

startCarGame().catch((error) => {
  console.error("[FORESTLINE] startup failed", error);
  const loading = document.getElementById("loading-screen");
  if (loading) loading.classList.add("is-hidden");
  const title = document.querySelector("#start-screen h1");
  const description = document.querySelector("#start-screen .start-description");
  if (title) title.textContent = "ENGINE ERROR";
  if (description) description.textContent = "The driving engine could not start. Reload the page and open ?debug=1 for diagnostics.";
  if (status) status.textContent = "ENGINE ERROR · " + (error?.message || "UNKNOWN");
});