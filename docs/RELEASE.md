# Release and installation

## Browser PWA
The primary phone-only build is the PWA. GitHub Actions builds it and attempts to publish it to GitHub Pages. After a successful deployment:
1. Open the Pages URL in Safari on the iPhone.
2. Rotate to landscape.
3. Tap Start Your Drive.
4. Use Share -> Add to Home Screen.

The repository is currently private. GitHub Pages availability for this repository depends on the account's Pages plan and Pages settings. The Actions workflow also uploads a downloadable web-build artifact.

## Native iOS IPA
A native IPA is an optional Capacitor wrapper around the same web game. The manual workflow is located at .github/workflows/ios-ipa.yml.

It requires these repository Actions secrets:
- APPLE_CERTIFICATE_P12_BASE64
- APPLE_CERTIFICATE_PASSWORD
- APPLE_PROVISIONING_PROFILE_BASE64
- APPLE_TEAM_ID
- APPLE_BUNDLE_ID (optional; defaults to com.starkarchitect.pixelcoastdrifter)
- APPLE_KEYCHAIN_PASSWORD (optional; temporary password is generated if omitted)

The provisioning profile must match the App ID, certificate and registered iPhone UDID for Ad Hoc installation. The certificate and profile are never stored in the repository or exposed in logs.

A failed or skipped signing workflow does not create an installable IPA. A raw unsigned IPA is not an acceptable release artifact.
