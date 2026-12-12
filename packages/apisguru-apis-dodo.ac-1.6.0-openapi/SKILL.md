---
name: apisguru-apis-dodo-ac-1-6-0-openapi
description: Call the Nookipedia API (version 1.6.0, 30 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-dodo.ac-1.6.0-openapi. Use when a task mentions Nookipedia or operations such as GET /nh/art, GET /nh/art/{artwork}, GET /nh/bugs.
---

# Nookipedia

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Nookipedia API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-dodo.ac-1.6.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-dodo.ac-1.6.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.nookipedia.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 30 shown)

- `GET /nh/art`: All New Horizons artwork
- `GET /nh/art/{artwork}`: Single New Horizons artwork
- `GET /nh/bugs`: All New Horizons bugs
- `GET /nh/bugs/{bug}`: Single New Horizons bug
- `GET /nh/clothing`: All New Horizons clothing
- `GET /nh/clothing/{clothing}`: Single New Horizons clothing
- `GET /nh/events`: All New Horizons events
- `GET /nh/fish`: All New Horizons fish
- `GET /nh/fish/{fish}`: Single New Horizons fish
- `GET /nh/fossils/all`: All New Horizons fossil groups or individual fossil
- `GET /nh/fossils/all/{fossil}`: Single New Horizons fossil group with individual fossils
- `GET /nh/fossils/groups`: All New Horizons fossil groups
- `GET /nh/fossils/groups/{fossil_group}`: Single New Horizons fossil group
- `GET /nh/fossils/individuals`: All New Horizons fossils
- `GET /nh/fossils/individuals/{fossil}`: Single New Horizons fossil
- `GET /nh/furniture`: All New Horizons furniture
- `GET /nh/furniture/{furniture}`: Single New Horizons furniture
- `GET /nh/interior`: All New Horizons interior items
- `GET /nh/interior/{item}`: Single New Horizons interior item
- `GET /nh/items`: Miscellaneous New Horizons items
- `GET /nh/items/{item}`: Single New Horizons miscellaneous item
- `GET /nh/photos`: All New Horizons photos and posters
- `GET /nh/photos/{item}`: Single New Horizons photo or poster
- `GET /nh/recipes`: All New Horizons recipes
- `GET /nh/recipes/{item}`: Single New Horizons recipe

## Verify

Run `bun test` inside `packages/apisguru-apis-dodo.ac-1.6.0-openapi/`.
