# Pixel Coast Drifter - Engineering Rules

## Product target
- iPhone 17 Pro Max, iOS Safari and optional Capacitor iOS shell.
- Track A is the primary deliverable: browser PWA, GitHub Pages.
- Three.js 0.187.0, Rapier 0.21.0, Vite 8.4.0.
- Target 60 FPS; never claim 120 FPS in Safari.

## Phone-first workflow
- The owner should not need a computer, terminal, Xcode or desktop editor.
- Use GitHub Actions to build and publish.
- Do not ask for passwords, API keys, certificates or private tokens in chat.
- Keep signing material in GitHub Actions secrets only.
- Never claim builds, installation or performance are verified without evidence.

## Engineering
- Plain JavaScript ES2022 modules.
- Keep modules small and complete.
- Every source file starts with a path/purpose comment.
- Use relative paths for project Pages hosting.
- Pin exact dependency versions.
- Use Rapier for terrain collision and car body physics.
- Procedural game assets only unless licences are reviewed.
- Reuse vectors in animation loops and avoid avoidable allocations.
- Guard WebGL, storage, audio, service-worker and permission APIs.

## iPhone performance
- Landscape-first, viewport-fit=cover and safe-area insets.
- Pointer Events for simultaneous steering and pedals.
- 240px internal render height by default.
- 30 FPS battery option and automatic quality reduction.
- Pause simulation when the page is hidden.
- No realtime shadow maps; use flat shading, instancing and restrained lights.

## Gameplay phases
1. Repository, renderer and runtime diagnostics.
2. Pixel look, HUD and touch controls.
3. Island, physics, driving, drift and boost.
4. Water, river, bridge, clouds, vegetation and weather.
5. Effects, synthesized audio and feedback.
6. Relics, checkpoints, time trial, settings, saves and offline PWA.
7. Optional native iOS packaging and signing.

## Release rules
- Update docs/STATE.md and CREDITS.md for every release.
- A signed .ipa requires a valid provisioning profile and signing certificate.
- Unsigned .ipa files are not installable and must never be presented as ready.
- Use GitHub Actions artifacts for verifiable build outputs.
