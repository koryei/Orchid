---
name: apisguru-apis-spinitron-com-1-0-0-openapi
description: Call the Spinitron v2 API API (version 1.0.0, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-spinitron.com-1.0.0-openapi. Use when a task mentions Spinitron v2 API or operations such as GET /personas, GET /personas/{id}, GET /playlists.
---

# Spinitron v2 API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Spinitron v2 API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-spinitron.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-spinitron.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://spinitron.com/api`.
4. Authentication: API key (`accessToken`), HTTP Bearer (`httpBearer`).

## Operations (9)

- `GET /personas`: Get Personas
- `GET /personas/{id}`: Get Persona by id
- `GET /playlists`: Returns playlists optionally filtered by {start} and/or {end} datetimes
- `GET /playlists/{id}`: Get a Playlist by id
- `GET /shows`: Returns scheduled shows optionally filtered by {start} and/or {end} datetimes
- `GET /shows/{id}`: Get a Show by id
- `GET /spins`: Returns spins optionally filtered by {start} and/or {end} datetimes
- `POST /spins`: Log a Spin
- `GET /spins/{id}`: Get a Spin by id

## Verify

Run `bun test` inside `packages/apisguru-apis-spinitron.com-1.0.0-openapi/`.
