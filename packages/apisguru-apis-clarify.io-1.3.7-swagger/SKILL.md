---
name: apisguru-apis-clarify-io-1-3-7-swagger
description: Call the api.clarify.io API (version 1.3.7, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-clarify.io-1.3.7-swagger. Use when a task mentions api.clarify.io or operations such as GET /v1/bundles, POST /v1/bundles, GET /v1/bundles/{bundleid}.
---

# api.clarify.io

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the api.clarify.io API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-clarify.io-1.3.7-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-clarify.io-1.3.7-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.clarify.io`.
4. Authentication: none declared in the OpenAPI document.

## Operations (21)

- `GET /v1/bundles`: List bundles
- `POST /v1/bundles`: Create a bundle
- `GET /v1/bundles/{bundle_id}`: Get a bundle
- `PUT /v1/bundles/{bundle_id}`: Update a bundle
- `DELETE /v1/bundles/{bundle_id}`: Delete a bundle
- `GET /v1/bundles/{bundle_id}/insights`: Get bundle insights
- `POST /v1/bundles/{bundle_id}/insights`: Request an insight to be run
- `v1bundlesbundleidinsightsinsightid` — `GET /v1/bundles/{bundle_id}/insights/{insight_id}`: Get bundle insight
- `GET /v1/bundles/{bundle_id}/metadata`: Get bundle metadata
- `PUT /v1/bundles/{bundle_id}/metadata`: Update bundle metadata
- `DELETE /v1/bundles/{bundle_id}/metadata`: Delete bundle metadata
- `GET /v1/bundles/{bundle_id}/tracks`: Get bundle tracks
- `PUT /v1/bundles/{bundle_id}/tracks`: Update a tracks for a bundle
- `POST /v1/bundles/{bundle_id}/tracks`: Add a track for a bundle
- `DELETE /v1/bundles/{bundle_id}/tracks`: Delete bundle tracks
- `GET /v1/bundles/{bundle_id}/tracks/{track_id}`: Get bundle track
- `PUT /v1/bundles/{bundle_id}/tracks/{track_id}`: Add media to a track
- `DELETE /v1/bundles/{bundle_id}/tracks/{track_id}`: Delete a bundle track
- `v1reportsscores` — `GET /v1/reports/scores`: Generate Group Report beta
- `v1reportstrends` — `GET /v1/reports/trends`: Generate Trends Report beta
- `v1search` — `GET /v1/search`: Search bundles

## Verify

Run `bun test` inside `packages/apisguru-apis-clarify.io-1.3.7-swagger/`.
