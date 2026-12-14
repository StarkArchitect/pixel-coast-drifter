# Forestline release and installation

## Browser PWA

The primary target is the free GitHub Pages browser build:

https://starkarchitect.github.io/pixel-coast-drifter/

On iPhone:
1. Open the page in Safari.
2. Rotate to landscape.
3. Optionally import the optimized Porsche and forest `.glb.gz` models from the Files app.
4. Tap Start Your Drive.
5. Use Share -> Add to Home Screen.

The page includes a built-in fallback car and procedural endless forest road, so importing models is optional. Imported files are parsed locally in the browser; they are not uploaded to a server.

## Performance diagnostics

Stats.js shows FPS. Tap PERF to show one-second averages/peaks for renderer draw calls and triangles, plus geometry/texture counts. Add `?debug=1` for JSON reports in the browser console.

## Native iOS IPA

A native IPA is an optional Capacitor wrapper around the same web game. The manual workflow is located at `.github/workflows/ios-ipa.yml`.

It requires:
- `APPLE_CERTIFICATE_P12_BASE64`
- `APPLE_CERTIFICATE_PASSWORD`
- `APPLE_PROVISIONING_PROFILE_BASE64`
- `APPLE_TEAM_ID`
- `APPLE_BUNDLE_ID` (optional)
- `APPLE_KEYCHAIN_PASSWORD` (optional)

A provisioning profile must match the App ID, certificate and registered device for Ad Hoc distribution. Never commit signing material. An unsigned IPA is not installable and must not be described as ready.

## Verification

A successful Vite production build confirms the code bundles successfully. It does not prove physical iPhone Safari operation, imported-model correctness or measured frame rate. Those checks must be performed on the target device.
