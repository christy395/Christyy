# NEXUS RP — OpenRP migration

## Changes in this branch

- Removed the Worldhood git submodule and Worldhood-specific build/branding/mobile tuning scripts.
- Added only the pinned OpenRP source at `vendor/openrp` (`c2029f087d2cfb69eb9950ce3c8e14a22f499e55`).
- Added a temporary-copy preparation script. It does not edit the upstream OpenRP submodule.
- Removed account creation and sign-in panels from the game UI; entry is guest-only.
- Added touch-screen movement/look/action controls and a low-GPU mobile graphics preset.
- Replaced the obsolete Worldhood Android workflow with a web-client validation workflow.

## Build and verification

Run:

```sh
git submodule update --init vendor/openrp
bash scripts/build-openrp-migration.sh
```

The output is `dist-openrp/`. CI runs upstream type checks, tests, production smoke checks and Wrangler dry-run before publishing the build artifact.

## Known integration blockers

1. OpenRP has its own `World` Durable Object, Worker routes, account/session handling and WebSocket protocol. These are not compatible with the legacy NEXUS `CityRoom`/D1 API. No production backend was changed or deployed.
2. The existing Android shell serves bundled assets from `https://appassets.androidplatform.net`. OpenRP's relative `/api` and `/ws` paths will resolve against that local origin unless a secure configurable service-origin bridge is added. This branch does not yet add that bridge, so it does not build or claim a working new Android APK.
3. Touch controls and graphics reductions are source-level changes. Real Android device testing, thermal/memory profiling and measured FPS comparisons remain outstanding.
4. Guest tokens are stored in the browser's local storage. Clearing browser data may remove the guest identity. There is no account-creation panel in the NEXUS game UI.
5. The OpenRP source includes upstream features beyond this NEXUS migration scope. This build step does not claim to remove all upstream systems outside the chosen social-roleplay scope.

Do not deploy this client to production until the OpenRP Worker has been configured in a separate staging environment, its origins/secrets are set, and web/mobile multiplayer reconnect tests pass.
