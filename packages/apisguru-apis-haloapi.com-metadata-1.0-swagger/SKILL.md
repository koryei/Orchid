---
name: apisguru-apis-haloapi-com-metadata-1-0-swagger
description: Call the Metadata API (version 1.0, 37 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-haloapi.com-metadata-1.0-swagger. Use when a task mentions Metadata or operations such as Halo-5-Campaign-Missions, Halo-5-Commendations, Halo-5-Company-Commendations.
---

# Metadata

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Metadata API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-haloapi.com-metadata-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-haloapi.com-metadata-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.haloapi.com/metadata`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (25 of 37 shown)

- `Halo-5-Campaign-Missions` — `GET /h5/metadata/campaign-missions`: Halo 5 - Campaign Missions
- `Halo-5-Commendations` — `GET /h5/metadata/commendations`: Halo 5 - Commendations
- `Halo-5-Company-Commendations` — `GET /h5/metadata/company-commendations`: Halo 5 - Company Commendations
- `Halo-5-CSR-Designations` — `GET /h5/metadata/csr-designations`: Halo 5 - CSR Designations
- `Halo-5-Enemies` — `GET /h5/metadata/enemies`: Halo 5 - Enemies
- `Halo-5-Flexible-Stats` — `GET /h5/metadata/flexible-stats`: Halo 5 - Flexible Stats
- `Halo-5-Game-Base-Variants` — `GET /h5/metadata/game-base-variants`: Halo 5 - Game Base Variants
- `Halo-5-Game-Variant` — `GET /h5/metadata/game-variants/{id}`: Halo 5 - Game Variant
- `Halo-5-Impulses` — `GET /h5/metadata/impulses`: Halo 5 - Impulses
- `Halo-5-Map-Variant` — `GET /h5/metadata/map-variants/{id}`: Halo 5 - Map Variant
- `Halo-5-Maps` — `GET /h5/metadata/maps`: Halo 5 - Maps
- `Halo-5-Medals` — `GET /h5/metadata/medals`: Halo 5 - Medals
- `Halo-5-Playlists` — `GET /h5/metadata/playlists`: Halo 5 - Playlists
- `Halo-5-Requisition-Pack` — `GET /h5/metadata/requisition-packs/{id}`: Halo 5 - Requisition Pack
- `Halo-5-Requisition` — `GET /h5/metadata/requisitions/{id}`: Halo 5 - Requisition
- `Halo-5-Seasons` — `GET /h5/metadata/seasons`: Halo 5 - Seasons
- `Halo-5-Skulls` — `GET /h5/metadata/skulls`: Halo 5 - Skulls
- `Halo-5-Spartan-Ranks` — `GET /h5/metadata/spartan-ranks`: Halo 5 - Spartan Ranks
- `Halo-5-Team-Colors` — `GET /h5/metadata/team-colors`: Halo 5 - Team Colors
- `Halo-5-Vehicles` — `GET /h5/metadata/vehicles`: Halo 5 - Vehicles
- `Halo-5-Weapons` — `GET /h5/metadata/weapons`: Halo 5 - Weapons
- `Halo-Wars-2-Campaign-Levels` — `GET /hw2/campaign-levels`: Halo Wars 2 - Campaign Levels
- `Halo-Wars-2-Campaign-Logs` — `GET /hw2/campaign-logs`: Halo Wars 2 - Campaign Logs
- `Halo-Wars-2-Card-Keywords` — `GET /hw2/card-keywords`: Halo Wars 2 - Card Keywords
- `Halo-Wars-2-Cards` — `GET /hw2/cards`: Halo Wars 2 - Cards

## Verify

Run `bun test` inside `packages/apisguru-apis-haloapi.com-metadata-1.0-swagger/`.
