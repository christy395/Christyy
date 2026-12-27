# NEXUS RP

**NEXUS RP is an experimental multiplayer city roleplay project for Android and the web.**

## Game client

The only game source selected for the new client is [OpenRP](https://github.com/DevanMetz/openrp), pinned as a Git submodule at `vendor/openrp`. Worldhood has been removed from this branch. The OpenRP upstream checkout is kept unmodified; NEXUS-specific changes are applied to a temporary build copy.

The NEXUS build adds:
- Guest-only entry UI. Account-registration and sign-in panels are removed from the game interface.
- On-screen touch movement, camera-look, jump, run, use, chat and menu controls for touch devices.
- A mobile graphics preset with reduced render resolution, no mobile antialiasing, disabled mobile shadow maps, and less animated fountain work in Low quality mode.
- NEXUS RP branding in the generated web build.

## Build the web client

Requirements: Git with submodule support, Node.js 24, and npm.

```sh
git submodule update --init vendor/openrp
bash scripts/build-openrp-migration.sh
```

The generated static site is written to `dist-openrp/`. The build validates the pinned OpenRP source with its upstream type checks, test suite, production smoke checks and Wrangler dry-run before producing the NEXUS-branded client.

## Important integration status

This branch is a migration build, not a live deployment. OpenRP has its own Worker, Durable Object (`World`), account/session behavior and WebSocket protocol. Those are not compatible with the legacy NEXUS `CityRoom`/D1 service. Do not point OpenRP at the legacy NEXUS Worker or overwrite its Durable Object migration history.

The existing Android wrapper loads local assets from `appassets.androidplatform.net`. OpenRP's API and WebSocket requests currently use the page's own origin, so a secure remote service-origin bridge and a dedicated OpenRP Worker deployment are still required before a new Android APK can work online. The Worldhood-based Android APK pipeline has therefore been removed rather than producing a broken package.

The mobile settings reduce GPU work, but no numerical FPS improvement has been measured on physical devices yet. The project does not claim 500 concurrent players; capacity needs load testing against the selected Worker deployment.

## Legacy backend

The existing `cloudflare/worker` and D1/CityRoom code is retained for data/reference and previous NEXUS features. It is not the multiplayer backend for the OpenRP client. Migrate or bridge services only after a separate staging deployment and compatibility tests.

## License and attribution

OpenRP is distributed under the MIT License. See `THIRD_PARTY_NOTICES.md`; the build includes the upstream license as `OPENRP-LICENSE.txt`.
