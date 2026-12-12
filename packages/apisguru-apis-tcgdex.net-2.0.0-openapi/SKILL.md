---
name: apisguru-apis-tcgdex-net-2-0-0-openapi
description: Call the TCGdex API API (version 2.0.0, 33 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-tcgdex.net-2.0.0-openapi. Use when a task mentions TCGdex API or operations such as cards, findPetsByTags, GET /categories.
---

# TCGdex API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the TCGdex API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-tcgdex.net-2.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-tcgdex.net-2.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.tcgdex.net/v2/{lang}`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 33 shown)

- `cards` — `GET /cards`: fetch the list of cards
- `findPetsByTags` — `GET /cards/{cardId}`: Finds Card by Global ID
- `GET /categories`
- `GET /categories/{category}`
- `GET /dex-ids`
- `GET /dex-ids/{dexId}`
- `GET /energy-types`
- `GET /energy-types/{energy-type}`
- `GET /hp`
- `GET /hp/{hp}`
- `GET /illustrators`
- `GET /illustrators/{illustrator}`
- `GET /rarities`
- `GET /rarities/{rarity}`
- `GET /regulation-marks`
- `GET /regulation-marks/{regulation-mark}`
- `GET /retreats`
- `GET /retreats/{retreat}`
- `GET /series`
- `GET /series/{serie}`
- `GET /sets`
- `GET /sets/{set}`
- `GET /sets/{set}/{cardLocalId}`
- `GET /stages`
- `GET /stages/{stage}`

## Verify

Run `bun test` inside `packages/apisguru-apis-tcgdex.net-2.0.0-openapi/`.
