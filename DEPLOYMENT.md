# NEXUS RP preview deployment

## What gets built

GitHub Actions builds the pinned Worldhood client, applies the NEXUS RP branding script, and publishes a Docker image to:

`ghcr.io/christy395/christyy:latest`

The image serves the static browser game with Nginx. **It does not run an online multiplayer backend.** Upstream Worldhood is currently single-player. This is for an owner preview of the current city and controls only.

## 1. Let GitHub build the image

After the workflow `Build and publish NEXUS RP preview` completes successfully, open the repository's Packages page. If the container package is private, change its visibility to Public so your VPS can pull it without credentials.

## 2. Install Docker on the Linux VPS

Install Docker Engine and the Docker Compose plugin using the official instructions for your Linux distribution.

## 3. Start the preview

From a folder on the VPS, download `docker-compose.server.yml` from this repository, then run:

```bash
docker compose -f docker-compose.server.yml pull
docker compose -f docker-compose.server.yml up -d
```

The preview listens on port 8080:

```
http://YOUR_SERVER_IP:8080
```

Put it behind your HTTPS reverse proxy or Cloudflare Tunnel before sharing publicly. This preview has no player login or account system.

## Update after a new image is published

```bash
docker compose -f docker-compose.server.yml pull
docker compose -f docker-compose.server.yml up -d
```

## Local build (optional)

```bash
docker build -t nexus-rp:preview .
docker run -d --name nexus-rp-preview --restart unless-stopped -p 8080:80 nexus-rp:preview
```

A 1-vCPU/2-GB VPS may struggle to build the large 3D project. The GitHub Actions runner performs the build; the VPS only downloads and serves the finished image.

## Android testing

Open the HTTPS site in Chrome on Android. Worldhood's existing mobile controls are part of the upstream client. Test on several devices; graphics quality and frame rate vary by device.

## Updating upstream

The Dockerfile pins Worldhood to a specific commit for repeatable builds. Review upstream changes, license, and asset notices before changing `WORLDHOOD_COMMIT`.
