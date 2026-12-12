---
name: apisguru-apis-parliament-uk-treaties-v1-openapi
description: Call the Treaties API API (version v1, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-parliament.uk-treaties-v1-openapi. Use when a task mentions Treaties API or operations such as GetBusinessItemById, GetOrganisations, GetSeriesMemberships.
---

# Treaties API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Treaties API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-parliament.uk-treaties-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-parliament.uk-treaties-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: none declared in the OpenAPI document.

## Operations (6)

- `GetBusinessItemById` — `GET /api/BusinessItem/{id}`: Returns business item by ID.
- `GetOrganisations` — `GET /api/GovernmentOrganisation`: Returns all government organisations.
- `GetSeriesMemberships` — `GET /api/SeriesMembership`: Returns all series memberships.
- `GetTreaties` — `GET /api/Treaty`: Returns a list of treaties.
- `GetTreatyById` — `GET /api/Treaty/{id}`: Returns a treaty by ID.
- `GetBusinessItemsByTreatyId` — `GET /api/Treaty/{id}/BusinessItems`: Returns business items belonging to the treaty with ID.

## Verify

Run `bun test` inside `packages/apisguru-apis-parliament.uk-treaties-v1-openapi/`.
