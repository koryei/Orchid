---
name: apisguru-apis-pressassociation-io-2-0-openapi
description: Call the TV API API (version 2.0, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-pressassociation.io-2.0-openapi. Use when a task mentions TV API or operations such as listAssets, getAsset, getAssetContributors.
---

# TV API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the TV API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-pressassociation.io-2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-pressassociation.io-2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://tv.api.pressassociation.io/v2`.
4. Authentication: API key (`apikey`).

## Operations (18)

- `listAssets` — `GET /asset`: Asset Collection
- `getAsset` — `GET /asset/{assetId}`: Asset Detail
- `getAssetContributors` — `GET /asset/{assetId}/contributor`: Asset Contributors
- `listCatalogues` — `GET /catalogue`: Catalogue Collection
- `getCatalogue` — `GET /catalogue/{catalogueId}`: Catalogue Detail
- `getCatalogueAsset` — `GET /catalogue/{catalogueId}/asset`: Catalogue Asset Collection
- `getCatalogueAssetDetail` — `GET /catalogue/{catalogueId}/asset/{assetId}`: Catalogue Asset Detail
- `listChannels` — `GET /channel`: Channel Collection
- `getChannel` — `GET /channel/{channelId}`: Channel Detail
- `listContributor` — `GET /contributor`: Contributor Collection
- `getContributor` — `GET /contributor/{contributorId}`: Contributor Detail
- `listFeatures` — `GET /feature`: Feature Collection
- `listFeatureTypes` — `GET /feature-type`: Feature Type Collection
- `getFeature` — `GET /feature/{featureId}`: Feature Detail
- `listPlatforms` — `GET /platform`: Platform Collection
- `getPlatform` — `GET /platform/{platformId}`: Platform Detail
- `listPlatformRegions` — `GET /platform/{platformId}/region`: Platform Region Collection
- `listSchedule` — `GET /schedule`: Schedule Collection

## Verify

Run `bun test` inside `packages/apisguru-apis-pressassociation.io-2.0-openapi/`.
