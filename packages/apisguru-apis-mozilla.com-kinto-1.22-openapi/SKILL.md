---
name: apisguru-apis-mozilla-com-kinto-1-22-openapi
description: Call the Remote Settings PROD API (version 1.22, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mozilla.com-kinto-1.22-openapi. Use when a task mentions Remote Settings PROD or operations such as serverinfo, getopenapispec, heartbeat.
---

# Remote Settings PROD

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Remote Settings PROD API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mozilla.com-kinto-1.22-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mozilla.com-kinto-1.22-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://firefox.settings.services.mozilla.com/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (19)

- `serverinfo` — `GET /`
- `getopenapispec` — `GET /__api__`
- `heartbeat` — `GET /__heartbeat__`
- `lbheartbeat` — `GET /__lbheartbeat__`
- `version` — `GET /__version__`
- `batch` — `POST /batch`
- `getbuckets` — `GET /buckets`
- `getchangess` — `GET /buckets/monitor/collections/changes/records`
- `getcollection-changeset` — `GET /buckets/{bid}/collections/{cid}/changeset`
- `getcollections` — `GET /buckets/{bucket_id}/collections`
- `getrecords` — `GET /buckets/{bucket_id}/collections/{collection_id}/records`
- `getrecord` — `GET /buckets/{bucket_id}/collections/{collection_id}/records/{id}`
- `createattachment` — `POST /buckets/{bucket_id}/collections/{collection_id}/records/{id}/attachment`
- `deleteattachment` — `DELETE /buckets/{bucket_id}/collections/{collection_id}/records/{id}/attachment`
- `getcollection` — `GET /buckets/{bucket_id}/collections/{id}`
- `getgroups` — `GET /buckets/{bucket_id}/groups`
- `getgroup` — `GET /buckets/{bucket_id}/groups/{id}`
- `getbucket` — `GET /buckets/{id}`
- `contribute` — `GET /contribute.json`

## Verify

Run `bun test` inside `packages/apisguru-apis-mozilla.com-kinto-1.22-openapi/`.
