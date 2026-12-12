---
name: apisguru-apis-shutterstock-com-1-1-32-openapi
description: Call the Shutterstock API Explorer API (version 1.1.32, 118 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-shutterstock.com-1.1.32-openapi. Use when a task mentions Shutterstock API Explorer or operations such as listCustomDescriptors, listCustomInstruments, fetchRenders.
---

# Shutterstock API Explorer

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Shutterstock API Explorer API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-shutterstock.com-1.1.32-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-shutterstock.com-1.1.32-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.shutterstock.com`.
4. Authentication: HTTP Basic (`basic`), OAuth 2.0 (`customeraccessCode`).

## Operations (25 of 118 shown)

- `listCustomDescriptors` — `GET /v2/ai/audio/descriptors`: List computer audio descriptors
- `listCustomInstruments` — `GET /v2/ai/audio/instruments`: List computer audio instruments
- `fetchRenders` — `GET /v2/ai/audio/renders`: Get details about audio renders
- `createAudioRenders` — `POST /v2/ai/audio/renders`: Create rendered audio
- `getTrackList` — `GET /v2/audio`: List audio tracks
- `getTrackCollectionList` — `GET /v2/audio/collections`: List audio collections
- `createTrackCollection` — `POST /v2/audio/collections`: Create audio collections
- `getTrackCollection` — `GET /v2/audio/collections/{id}`: Get the details of audio collections
- `renameTrackCollection` — `POST /v2/audio/collections/{id}`: Rename audio collections
- `deleteTrackCollection` — `DELETE /v2/audio/collections/{id}`: Delete audio collections
- `getTrackCollectionItems` — `GET /v2/audio/collections/{id}/items`: Get the contents of audio collections
- `addTrackCollectionItems` — `POST /v2/audio/collections/{id}/items`: Add audio tracks to collections
- `deleteTrackCollectionItems` — `DELETE /v2/audio/collections/{id}/items`: Remove audio tracks from collections
- `listGenres` — `GET /v2/audio/genres`: List audio genres
- `listInstruments` — `GET /v2/audio/instruments`: List audio instruments
- `getTrackLicenseList` — `GET /v2/audio/licenses`: List audio licenses
- `licenseTrack` — `POST /v2/audio/licenses`: License audio tracks
- `downloadTracks` — `POST /v2/audio/licenses/{id}/downloads`: Download audio tracks
- `listMoods` — `GET /v2/audio/moods`: List audio moods
- `searchTracks` — `GET /v2/audio/search`: Search for tracks
- `getTrack` — `GET /v2/audio/{id}`: Get details about audio tracks
- `bulkSearchImages` — `POST /v2/bulk_search/images`: Run multiple image searches
- `getCollections` — `GET /v2/catalog/collections`: List catalog collections
- `createCollection` — `POST /v2/catalog/collections`: Create catalog collections
- `deleteCollection` — `DELETE /v2/catalog/collections/{collection_id}`: Delete catalog collections

## Verify

Run `bun test` inside `packages/apisguru-apis-shutterstock.com-1.1.32-openapi/`.
