---
name: apisguru-apis-haloapi-com-profile-1-0-swagger
description: Call the Profile API (version 1.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-haloapi.com-profile-1.0-swagger. Use when a task mentions Profile or operations such as Halo-5-Player-Appearance, Halo-5-Player-Emblem-Image, Halo-5-Player-Spartan-Image.
---

# Profile

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Profile API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-haloapi.com-profile-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-haloapi.com-profile-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.haloapi.com/profile`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (3)

- `Halo-5-Player-Appearance` — `GET /h5/profiles/{player}/appearance`: Halo 5 - Player Appearance
- `Halo-5-Player-Emblem-Image` — `GET /h5/profiles/{player}/emblem`: Halo 5 - Player Emblem Image
- `Halo-5-Player-Spartan-Image` — `GET /h5/profiles/{player}/spartan`: Halo 5 - Player Spartan Image

## Verify

Run `bun test` inside `packages/apisguru-apis-haloapi.com-profile-1.0-swagger/`.
