# NEXUS RP

A NEXUS-branded standalone 3D city exploration prototype based on the open-source Worldhood project.

## Source

The `worldhood/` directory is a Git submodule pinned to the upstream Worldhood revision recorded in this repository. Clone with:

```bash
git clone --recurse-submodules https://github.com/christy395/Christyy.git
```

If you already cloned without submodules:

```bash
git submodule update --init --recursive
```

## Important current limitations

- This is a single-player Worldhood city prototype with NEXUS RP branding.
- Shared online multiplayer, account persistence, roleplay jobs, and a 200-player server are not implemented by this repository.
- The owner should test the current build as a visual/gameplay preview only.
- This repository does not include GTA V or FiveM.

## Build and run

See `DEPLOYMENT.md` for the Docker build. For local development, enter `worldhood/`, install dependencies with `npm ci`, run `node ../scripts/brand-nexus.mjs`, then run `npm run dev -- --host 0.0.0.0`.

## License and attribution

NEXUS RP branding and deployment glue are maintained in this repository. The Worldhood source remains under its upstream MIT license; retain its LICENSE, NOTICE, city-data attribution, and asset attributions. See `THIRD_PARTY_NOTICES.md`.
