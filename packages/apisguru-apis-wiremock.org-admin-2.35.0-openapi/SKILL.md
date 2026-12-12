---
name: apisguru-apis-wiremock-org-admin-2-35-0-openapi
description: Call the WireMock API (version 2.35.0, 33 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-wiremock.org-admin-2.35.0-openapi. Use when a task mentions WireMock or operations such as GET /admin/mappings, POST /admin/mappings, DELETE /admin/mappings.
---

# WireMock

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the WireMock API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-wiremock.org-admin-2.35.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-wiremock.org-admin-2.35.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 33 shown)

- `GET /__admin/mappings`: Get all stub mappings
- `POST /__admin/mappings`: Create a new stub mapping
- `DELETE /__admin/mappings`: Delete all stub mappings
- `POST /__admin/mappings/find-by-metadata`: Find stubs by matching on their metadata
- `POST /__admin/mappings/import`: Import stub mappings
- `POST /__admin/mappings/remove-by-metadata`: Delete stub mappings matching metadata
- `POST /__admin/mappings/reset`: Reset stub mappings
- `POST /__admin/mappings/save`: Persist stub mappings
- `GET /__admin/mappings/{stubMappingId}`: Get stub mapping by ID
- `PUT /__admin/mappings/{stubMappingId}`: Update a stub mapping
- `DELETE /__admin/mappings/{stubMappingId}`: Delete a stub mapping
- `POST /__admin/near-misses/request`: Find near misses matching specific request
- `POST /__admin/near-misses/request-pattern`: Find near misses matching request pattern
- `POST /__admin/recordings/snapshot`: Take a snapshot recording
- `POST /__admin/recordings/start`: Start recording
- `GET /__admin/recordings/status`: Get recording status
- `POST /__admin/recordings/stop`: Stop recording
- `GET /__admin/requests`: Get all requests in journal
- `DELETE /__admin/requests`: Delete all requests in journal
- `POST /__admin/requests/count`: Count requests by criteria
- `POST /__admin/requests/find`: Find requests by criteria
- `POST /__admin/requests/remove`: Remove requests by criteria
- `POST /__admin/requests/remove-by-metadata`: Delete requests mappings matching metadata
- `POST /__admin/requests/reset`: Empty the request journal
- `GET /__admin/requests/unmatched`: Find unmatched requests

## Verify

Run `bun test` inside `packages/apisguru-apis-wiremock.org-admin-2.35.0-openapi/`.
