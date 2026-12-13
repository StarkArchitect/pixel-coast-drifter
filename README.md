# Pixel Coast Drifter

A stylized low-resolution 3D island-driving game made for iPhone 17 Pro Max.

## Play
Once GitHub Pages is enabled and deployed, open the Pages URL in Safari, rotate to landscape, tap Start Your Drive, then use Share -> Add to Home Screen.

## Current gameplay
- Procedural coastal island and winding road
- Dynamic Rapier vehicle body with arcade handling
- Multi-touch joystick, gas, brake/reverse, drift and boost
- Twelve floating relics and four checkpoint gates
- Time-trial mode with local best-time storage
- Clear, overcast and storm weather
- Instanced foliage, low-poly rocks and moving clouds
- Synthesized engine and pickup sounds
- 240p render pipeline, quality tiers and 30 FPS battery mode
- Offline service worker after the first successful visit
- ?debug=1 diagnostics overlay

## Repository
https://github.com/StarkArchitect/pixel-coast-drifter

## Build
GitHub Actions installs exact dependencies and creates the static build in dist/.

## iPhone note
The default product is a browser PWA. A native .ipa is a separate optional iOS build and must be signed with a valid Apple certificate and provisioning profile. An unsigned IPA cannot be installed on an iPhone.
