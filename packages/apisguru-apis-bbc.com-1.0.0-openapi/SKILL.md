---
name: apisguru-apis-bbc-com-1-0-0-openapi
description: Call the BBC Nitro API API (version 1.0.0, 25 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-bbc.com-1.0.0-openapi. Use when a task mentions BBC Nitro API or operations such as getAPI, listAvailability, listBroadcasts.
---

# BBC Nitro API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BBC Nitro API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-bbc.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-bbc.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://programmes.api.bbc.com`.
4. Authentication: API key (`apikey`).

## Operations (25)

- `getAPI` — `GET /`: Get API definition
- `listAvailability` — `GET /availabilities`: Discover details of on-demand availability for programmes and their versions
- `listBroadcasts` — `GET /broadcasts`: Build schedules and find metadata for TV and radio broadcasts
- `listGroups` — `GET /groups`: Find metadata for curated groups: seasons, collections, galleries or franchises
- `listImages` — `GET /images`: Find metadata for images
- `listItems` — `GET /items`: Look inside programmes to find segments: chapters, tracks and more
- `listMasterbrands` — `GET /master_brands`: List all Master Brands
- `listPeople` — `GET /people`: Find the people behind and in programmes: cast, crew, guests and more
- `listPips` — `GET /pips`: Look inside pips entities
- `listProgrammeDetails` — `GET /programme_details`: Exposes programme information for a single pid
- `listProgrammes` — `GET /programmes`: Start here for programmes metadata: Brands, Series, Episodes and Clips
- `listPromotions` — `GET /promotions`: Discover metadata for content promotions
- `listSchedules` — `GET /schedules`: Build schedules and find metadata for TV and radio broadcasts and webcasts
- `getXSD` — `GET /schema`: Get Schema definition
- `listServices` — `GET /services`: Information about the linear services used for broadcast transmissions
- `GetRawbrand` — `GET /v1/brands/{pid}`: Get raw brand
- `GetRawbrand franchises` — `GET /v1/brands/{pid}/franchises/`: Get raw brand franchise
- `GetRawepisode` — `GET /v1/episodes/{pid}`: Get raw episode
- `GetRawancestors` — `GET /v1/episodes/{pid}/ancestors/`: Get raw ancestors
- `GetRawformats` — `GET /v1/episodes/{pid}/formats/`: Get raw formats
- `GetRawgenregroups` — `GET /v1/episodes/{pid}/genre_groups/`: Get raw genre groups
- `GetRawimage` — `GET /v1/images/{pid}`: Get raw image
- `GetRawmasterbrand` — `GET /v1/master_brands/{mbid}`: Get raw masterbrand
- `GetRawpromotion` — `GET /v1/promotions/{pid}`: Get raw promotion
- `listVersions` — `GET /versions`: Metadata on editorial programme versions: original, signed, audio-described, etc

## Verify

Run `bun test` inside `packages/apisguru-apis-bbc.com-1.0.0-openapi/`.
