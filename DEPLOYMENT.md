# NEXUS RP server deployment

## Target hosting: a real Linux VPS

The requested target is a conventional always-on Linux VPS with a public IPv4 address, full root access and persistent NVMe storage. NEXUS RP should run as a server process on that machine, with the web client and gameplay API/WebSocket endpoints served from the same secure origin.

## Current backend compatibility blocker

The pinned OpenRP source is currently Cloudflare-specific. Its server/worker.ts defines a World Durable Object and uses Cloudflare Worker request handling, Durable Object SQLite storage, alarms and WebSocket APIs. The official OpenRP hosting guide documents Cloudflare deployment; it does not provide a production Node.js/VPS server.

Do not upload the current source to a generic VPS and expect it to run. Before a public VPS launch, NEXUS RP needs a native Node.js server adapter that preserves the existing game logic and replaces:
- the Cloudflare Worker HTTP entry point with a Node.js HTTP server;
- the World Durable Object lifecycle with a persistent server-side world process;
- Durable Object SQLite storage and alarms with persistent VPS storage and scheduled maintenance;
- Cloudflare WebSocket acceptance with a Node WebSocket server for gameplay and voice.

The client should then use the VPS origin for both HTTP APIs and secure WebSockets. The VPS must also have TLS, firewall rules, process supervision, persistent data storage, backups and monitoring.

## Initial VPS specification

- Ubuntu 24.04 LTS
- 4 vCPU with strong single-core performance
- 8 GB RAM
- 80 GB or more NVMe
- 1 Gbps network port and dedicated public IPv4
- Unrestricted WebSocket support and a clearly stated monthly traffic allowance
- DDoS filtering and backup/restore support

This is an initial private-test size, not a promise of 500 concurrent players. The current game loop runs at 30 Hz with 15 Hz snapshots. Capacity must be established with measured CPU, memory, network, tick delay, persistence and reconnect tests.

## India server candidates

### INServers Mumbai

The provider advertises its IN-PRO KVM VPS at 4 vCore, 8 GB RAM, 80 GB NVMe, 1 Gbps, static IPv4 and DDoS protection for ₹1,800/month plus GST. Its page says backups are a paid add-on and availability must be confirmed with its team. Before ordering, request a test IP and confirm monthly traffic limits, backup costs, refund terms and support response times.

Official plan: https://inservers.com/mumbai-vps-india

### DigitalOcean Bangalore

DigitalOcean lists BLR1 (Bangalore) as an available datacenter. Its published Basic Droplet plan with 4 vCPU, 8 GiB RAM, 160 GiB SSD and 5,000 GiB transfer is US$48/month. Basic Droplets use shared CPU, so benchmark the server loop before relying on it. DigitalOcean offers dedicated-CPU plans at a higher price.

Regions: https://docs.digitalocean.com/platform/regional-availability/
Pricing: https://www.digitalocean.com/pricing/droplets

Use monthly billing for initial tests. Do not prepay annually until the server is tested from the actual player networks.

## Release gates

1. Implement and test the Node.js backend adapter on a private VPS.
2. Verify world saves survive process restarts and host reboots.
3. Test multiple Android devices and browsers in the same world, including reconnects.
4. Run controlled load tests and measure server resource usage.
5. Set up backups, firewall rules, TLS, DDoS filtering and monitoring.
6. Only then announce a reopening or a player-capacity figure.

## Legacy backend

The existing nexus-rp-api / D1 / CityRoom backend is a separate legacy service. It is not compatible with the OpenRP world protocol and must not be overwritten or used as a shortcut for the VPS migration.