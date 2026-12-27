# NEXUS RP — feature scope

This document separates features present in the pinned OpenRP 0.6.5 source from features that have been migrated and verified in NEXUS RP. It is a scope list, not a claim that the NEXUS release is complete.

## Planned NEXUS RP beta experience

The initial NEXUS RP beta focuses on safe, social city roleplay:

- **Shared 3D city:** players join one persistent city and see other connected players.
- **Character movement:** first-person movement with walking, sprinting, crouching, jumping and collision.
- **City exploration:** Union District contains several neighborhoods, public streets, apartment buildings and business interiors.
- **Apartments and property:** buy a home or business door, rename it, lock or unlock it, and share or revoke access keys.
- **Jobs and roleplay:** choose a citizen, medic, cook, shop or civic-service role; roles can have their own access, salary and duties.
- **Economy:** earn periodic salaries, keep a saved wallet, buy items and food, and transfer in-game cash to nearby players.
- **Player-run shops:** businesses can list stock and prices; completed purchases credit the business owner.
- **Building and decoration:** place and move approved physics props, then freeze, recolor or remove your own creations.
- **Social communication:** nearby text chat, out-of-character chat, roleplay actions, group channels and optional proximity voice.
- **Community governance:** city elections, public voting and configurable community rules.
- **Accounts and saving:** guest play plus username/password accounts; character belongings and property are saved by the game server.
- **Player interface:** roleplay/job menu, shop, map/minimap, scoreboard, field guide, settings and player controls.

## Current source versus NEXUS migration

The pinned OpenRP source is a playable alpha and contains the foundations for the features above. The NEXUS staging branch currently pins that source and validates a staged web build. It does **not** yet prove that the NEXUS client, backend, Android app, or live service is ready.

Before calling any feature part of a NEXUS beta, it must pass NEXUS integration tests and a real-device play test.

## Intentionally outside the NEXUS beta scope

The NEXUS social-roleplay beta will not include combat or weapon mechanics. Priorities are city exploration, jobs, apartments, shops, building, social play, performance, account safety and moderation.

## Known limitations to communicate honestly

- The upstream project is labelled a playable alpha, not a finished commercial game.
- The source map is an original city district; it is not a large open-world map.
- The current source does not provide a complete vehicle-driving system.
- Browser/desktop controls are the upstream baseline. Android touch controls and lifecycle behavior still need dedicated implementation and testing.
- The source does not establish a verified 500-player capacity. The server must be load-tested before advertising any player limit.
- A Discord channel plan exists separately, but a real community server still needs to be created and moderated.
