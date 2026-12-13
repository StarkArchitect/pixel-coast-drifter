# Pixel Coast Drifter - Project State

Updated: 2026-12-13
Repository: StarkArchitect/pixel-coast-drifter
Branch: main
Track: A (Three.js browser PWA)
Target: iPhone 17 Pro Max / iOS Safari
Native packaging: optional Capacitor iOS pipeline

## Current milestone
A first end-to-end playable prototype is in the repository. The production Vite build has succeeded in GitHub Actions. Browser runtime and iPhone playtesting remain unverified.

## Implemented prototype systems
- Vite/Three.js startup and low-resolution WebGL render pipeline.
- Responsive landscape start screen, speed HUD, pause/settings screens.
- Quality presets and 30 FPS battery option.
- Procedural terrain mesh, curved road, water plane, river and bridge geometry.
- Instanced low-poly trees, flowers, rocks and clouds.
- Procedural coupe with steer, accelerate, brake/reverse, drift and boost controls.
- Rapier trimesh terrain collider and rigid-body car collider.
- Twelve relic pickups, four time-trial gates and local best-time storage.
- Clear, overcast and storm lighting with simple rain particles.
- Gesture-started synthesized WebAudio engine and pickup/checkpoint tones.
- LocalStorage save and service worker cache.
- ?debug=1 overlay with FPS, frame time, draw calls, triangles, textures, render size, WebGL state, errors and copy report.

## Known gaps before calling this a finished game
- The Rapier vehicle currently uses an arcade velocity controller; raycast suspension and wheel contact simulation are not yet implemented.
- The pixel look has color quantization and a Bayer-style threshold, but the depth-outline and pixel-snapped camera passes are not implemented.
- Ocean and river are simple meshes; wave animation, foam bands and river flow are not yet implemented.
- Weather is a visual prototype; rain particle rendering needs device profiling.
- pixelfx is pinned but its effect atlas is not yet integrated. Effects such as drift dust, splash, boost trail, pickup sparkle and hit feedback remain to be implemented.
- Adaptive four-stem music and spatial audio are not implemented; only procedural engine and short tone effects exist.
- Time-trial timing and checkpoints are implemented in prototype form; finish-state UI and polished scoring are still needed.
- Performance has not been measured on the iPhone 17 Pro Max.
- Service-worker offline fallback has not been verified on Safari.
- No native .ipa has been produced.

## Versions
| Dependency | Pinned |
|---|---|
| Three.js | 0.187.0 |
| Rapier 3D compat | 0.21.0 |
| Vite | 8.4.0 |
| Node in CI | 24 |
| pixelfx | 5294518ce7c72e48b6100a744596e0acf57f2826 |
| Capacitor | 8.3.7 |

## Performance targets (not measurements)
| Metric | Target |
|---|---:|
| Internal resolution | 240px tall |
| Frame rate | 60 FPS target / 30 FPS battery |
| Draw calls | under 150 |
| Triangles | under 150,000 |
| Texture maximum | 1024px |
| Real-time shadow maps | disabled |
| Simulation | fixed 60 Hz |
| Offscreen behavior | pause while hidden |

## CI verification
- npm install: passed in GitHub Actions runs 49082672286 and 49082730438.
- npm run build: passed in GitHub Actions runs 49082672286 and 49082730438.
- Web build artifact: uploaded successfully (artifact IDs 16663076173 and 16663200885).
- GitHub Pages: not enabled/configured for this private repository; the Pages setup step returned 404. The workflow now skips Pages publication for private repositories while still building and uploading the web artifact.
- Browser runtime: unverified.
- iPhone Safari: untested.
- 60 FPS performance: unmeasured.
- Signed IPA: not created. The manual macOS workflow requires Apple signing certificate, provisioning profile, team ID and device-authorizing Ad Hoc profile or another valid distribution path.

## iOS signing secrets
- APPLE_CERTIFICATE_P12_BASE64
- APPLE_CERTIFICATE_PASSWORD
- APPLE_PROVISIONING_PROFILE_BASE64
- APPLE_TEAM_ID
- APPLE_BUNDLE_ID (optional)
- APPLE_KEYCHAIN_PASSWORD (optional)

Secrets must be added only through GitHub Actions Secrets, never committed.
