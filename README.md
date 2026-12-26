# NEXUS RP

**NEXUS RP — standalone 3D city preview.**

This repository packages the open-source [Worldhood](https://github.com/worldhood/worldhood) city project as the visual foundation for NEXUS RP, with a NEXUS branding layer and Docker deployment.

## Clone the complete source

```bash
git clone --recurse-submodules https://github.com/christy395/Christyy.git
cd Christyy
```

If you cloned without submodules, run `git submodule update --init --recursive`.

The `worldhood/` submodule is pinned to upstream commit `04d55256545ed3498ad893a203df2cdb1a0dac78`.

## Included

- Worldhood's existing 3D city, vehicles, pedestrians, and driving/walking experience.
- Its Android-friendly touch controls.
- NEXUS RP title and visual-branding overrides.
- Docker preview image.
- GitHub Actions workflow to build and publish the image to GitHub Container Registry.

## Current limitations

This is a **branded visual prototype**, not a finished roleplay server. Upstream Worldhood currently describes the game as single-player. This repository does not add internet multiplayer, player accounts, saved characters, persistent economy, jobs, housing progression, or 200-player capacity. Do not advertise those features as working until implemented and load-tested.

No GTA V or FiveM installation is required.

## Build and host

See [DEPLOYMENT.md](DEPLOYMENT.md). The container serves the static game client; it is not a multiplayer game server.
