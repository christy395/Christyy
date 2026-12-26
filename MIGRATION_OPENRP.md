# NEXUS RP — OpenRP migration

## Current migration status

- OpenRP is pinned as a Git submodule at `vendor/openrp`.
- The existing Worldhood client and production Android build remain untouched for rollback.
- A migration CI workflow fetches only the pinned OpenRP source, runs upstream validation and stages a NEXUS-branded web artifact.
- Generated HTML metadata receives NEXUS RP branding; upstream source is not edited.

## What this stage proves

The upstream OpenRP source can be fetched and its type checks, tests, production smoke checks and Wrangler dry-run can be run in CI. The web artifact is staged separately as `dist-openrp`; it does not replace the live site or Android APK.

## Remaining integration gates

1. **Safe feature scope:** integrate the city, renderer, movement, chat/social, jobs, shops and property features. Combat and weapon systems are excluded.
2. **NEXUS identity:** replace all user-facing OpenRP names, icons, metadata, server labels and onboarding text with NEXUS RP branding.
3. **Backend:** OpenRP's `World` Durable Object, account endpoints and WebSocket protocol are not compatible with the existing NEXUS `CityRoom`/D1 API. Deploy as a separate staging Worker first, migrate data deliberately, and never reuse or overwrite production Durable Object migrations.
4. **Android:** the current WebView loads local files under `appassets.androidplatform.net`. OpenRP's relative API and WebSocket requests therefore need a secure configurable remote-service origin/bridge before its built assets can work inside the APK. The existing Android packager expects Worldhood-only files and must be replaced only after that bridge is implemented.
5. **Performance:** add mobile quality tiers, reduced pixel ratio, optional shadows, and device profiling. Validate frame times and memory on actual Android phones; no FPS or 500-player capacity claim is valid without tests.
6. **Community readiness:** publish rules, privacy/terms, moderation/report flow, support contact, status page and maintenance notices; staff and test the community process before public launch. See `COMMUNITY_LAUNCH.md`.
7. **Release:** run the web workflow, Android Gradle build, install on physical devices, test account creation/chat/reconnect/update flow, then create a release candidate. Switch production only after all gates pass.

## Build the staged web client locally

```bash
git submodule update --init vendor/openrp
bash scripts/build-openrp-migration.sh
```

The staged output is `dist-openrp/`. It is not the production `dist/` directory.
