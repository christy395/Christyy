# NEXUS RP — OpenRP migration

## Status

This branch pins the upstream OpenRP source as a Git submodule at `vendor/openrp`.
The existing Worldhood-based client and Android build remain untouched while the migration is staged.

- Upstream: https://github.com/DevanMetz/openrp
- Pinned upstream revision: `c2029f087d2cfb69eb9950ce3c8e14a22f499e55`
- Branding target: NEXUS RP
- Client target: Android WebView plus web
- Preserve: current NEXUS account and persistence services until a tested adapter or migration is ready.
- Include: generated OpenRP city, renderer, movement, chat/social, jobs, shops and property systems where compatible.
- Exclude: combat and weapon functionality.

## Required integration work

1. Review upstream entry points, asset loading, WebSocket protocol and Durable Object assumptions.
2. Build a NEXUS-branded OpenRP web client without changing the production entry point.
3. Add Android touch controls, lifecycle handling, WebView bridge compatibility and local asset packaging.
4. Decide and implement the backend boundary. OpenRP's `World` Durable Object protocol is not interchangeable with NEXUS's existing `CityRoom` and D1 APIs.
5. Add adaptive graphics settings and profile frame time on real Android devices; do not advertise a target FPS until measured.
6. Run upstream checks, NEXUS web build, Android Gradle build, and device smoke tests.
7. Switch production only after the new APK and online services pass the checks above.

## Important compatibility note

The current NEXUS build scripts clone and patch Worldhood and the Android packager expects Worldhood-specific output folders and files. Merely adding OpenRP or changing the submodule pointer does not complete the migration. Keep the existing client available for rollback until the replacement is verified.
