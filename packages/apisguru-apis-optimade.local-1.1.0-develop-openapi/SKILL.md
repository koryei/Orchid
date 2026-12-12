---
name: apisguru-apis-optimade-local-1-1-0-develop-openapi
description: Call the OPTIMADE API API (version 1.1.0~develop, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-optimade.local-1.1.0-develop-openapi. Use when a task mentions OPTIMADE API or operations such as getinfoinfoget, getentryinfoinfoentryget, getlinkslinksget.
---

# OPTIMADE API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the OPTIMADE API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-optimade.local-1.1.0-develop-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-optimade.local-1.1.0-develop-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://optimade.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (8)

- `getinfoinfoget` — `GET /info`: Get Info
- `getentryinfoinfoentryget` — `GET /info/{entry}`: Get Entry Info
- `getlinkslinksget` — `GET /links`: Get Links
- `getreferencesreferencesget` — `GET /references`: Get References
- `getsinglereferencereferencesentryidget` — `GET /references/{entry_id}`: Get Single Reference
- `getstructuresstructuresget` — `GET /structures`: Get Structures
- `getsinglestructurestructuresentryidget` — `GET /structures/{entry_id}`: Get Single Structure
- `getversionsversionsget` — `GET /versions`: Get Versions

## Verify

Run `bun test` inside `packages/apisguru-apis-optimade.local-1.1.0-develop-openapi/`.
