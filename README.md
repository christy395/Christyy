# NEXUS RP

**NEXUS RP — standalone 3D city preview.**

This repository packages the open-source [Worldhood](https://github.com/worldhood/worldhood) city project as the visual foundation for NEXUS RP, with a small NEXUS branding layer and a Docker deployment path.

## Clone the complete source

Use recursive clone so the pinned Worldhood source is checked out:

```bash
git clone --recurse-submodules https://github.com/christy395/Christyy.git
cd Christyy
```

If you already cloned it without submodules:

```bash
git submodule update --init --recursive
```

The `worldhood/` submodule is pinned to upstream commit `04d55256545ed3498ad893a203df2cdb1a0dac78`.

## What this gives us

- Worldhood's existing 3D city, vehicles, pedestrians, and driving/walking experience.
- Its existing Android-friendly touch controls.
- NEXUS RP title, identity, and small visual-branding overrides.
- A Docker image that serves the built game as a web app.

## Current limitations — please read

This is a **branded visual prototype**, not a finished roleplay server. Upstream Worldhood currently describes the game as single-player. This repository does not add internet multiplayer, player accounts, saved characters, a persistent economy, jobs, housing progression, or 200-player capacity. Do not advertise those features as working until they are implemented and load-tested.

No GTA V or FiveM installation is required.

## Build and host

See [DEPLOYMENT.md](DEPLOYMENT.md). The Docker image serves the static game client; it is not a multiplayer game server.

## Licensing

Worldhood is included as a Git submodule under its upstream MIT license. Keep its LICENSE, NOTICE, city-data credits, and third-party attributions intact. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
