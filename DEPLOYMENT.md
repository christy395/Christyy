# NEXUS RP preview deployment

## What the container does

The container downloads the exact Worldhood revision pinned in this project, applies the NEXUS RP branding script, builds the Vite client, and serves the static output with Nginx.

**It does not run an online multiplayer backend.** Worldhood's current upstream experience is single-player. Use this deployment for an owner preview of the existing city and controls only.

## Requirements

- A Linux VPS with Docker Engine and the Docker Compose plugin.
- Outbound HTTPS access during the image build so GitHub and npm dependencies can be downloaded.
- Enough disk and memory for a Node/Vite build. Building on a low-memory 1-vCPU/2-GB VPS may fail; build the image on a larger build runner and transfer it to the VPS if that happens.

## Start

From the repository root:

```bash
docker compose up -d --build
```

The preview is served on port 8080:

```
http://YOUR_SERVER_IP:8080
```

Put it behind your HTTPS reverse proxy before sharing it publicly. Do not expose an unencrypted login system; this preview has no player-account system.

## Manual Docker build

```bash
docker build -t nexus-rp:preview .
docker run -d --name nexus-rp-preview --restart unless-stopped -p 8080:80 nexus-rp:preview
```

## Android testing

Open the HTTPS site in Chrome on Android. The existing Worldhood mobile driving controls are part of the upstream client. Test on several devices and reduce the game's quality settings on weaker phones if needed.

## Updating upstream

The Dockerfile pins Worldhood to a specific commit for repeatable builds. Review the upstream changes, license and asset notices before changing `WORLDHOOD_COMMIT`.
