# NEXUS RP deployment status

> **Migration notice:** The legacy NEXUS D1/CityRoom deployment is not the backend for the new OpenRP client. Do not deploy the OpenRP client against the old Worker. The client and server protocols are incompatible.

## Current branch build

The active game client is the pinned OpenRP submodule at `vendor/openrp`. Build it into `dist-openrp/` with:

```sh
git submodule update --init vendor/openrp
bash scripts/build-openrp-migration.sh
```

The build uses a temporary copy and leaves the upstream submodule unchanged. The GitHub Actions workflow validates the web client and uploads a temporary CI artifact; it does not deploy production.

## Backend requirements still outstanding

OpenRP's own `wrangler.jsonc` describes a separate Worker and `World` Durable Object. Configure a separate Cloudflare staging Worker, Durable Object migration and required secrets before deploying. Do not reuse the legacy NEXUS `CityRoom` Durable Object or overwrite its migration history.

The current Android wrapper loads files from `appassets.androidplatform.net`; OpenRP's relative API and WebSocket calls need a secure remote service-origin bridge before online Android play can work. A new APK is not built by this migration workflow.

## Legacy configuration

The old NEXUS `cloudflare/worker` and D1 configuration are retained for data/reference and prior features. They are not connected to the new OpenRP client. Any future data migration requires an explicit schema and identity mapping plan.
