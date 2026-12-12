---
name: apisguru-apis-art19-com-1-0-0-openapi
description: Call the ART19 Content API Documentation API (version 1.0.0, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-art19.com-1.0.0-openapi. Use when a task mentions ART19 Content API Documentation or operations such as GET /classificationinclusions, GET /classificationinclusions/{id}, GET /classifications.
---

# ART19 Content API Documentation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ART19 Content API Documentation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-art19.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-art19.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://art19.com`.
4. Authentication: API key (`apikey`).

## Operations (22)

- `GET /classification_inclusions`: Get ClassificationInclusion records
- `GET /classification_inclusions/{id}`: Get a specific classification inclusion
- `GET /classifications`: Get a list of classifications
- `GET /classifications/{id}`: Get a specific classification
- `GET /credits`: Get a list of credits
- `GET /credits/{id}`: Get a specific credit
- `GET /episodes`: Get a list of episodes
- `GET /episodes/{id}`: Get a specific episode
- `GET /episodes/{id}/next_sibling`: Get the episode released right after the specified one
- `GET /episodes/{id}/previous_sibling`: Get the episode released right before the specified one
- `GET /images`: Get a list of images
- `GET /images/{id}`: Get a specific image
- `GET /media_assets`: Get a list of media assets
- `GET /media_assets/{id}`: Get a specific media asset
- `GET /networks`: Get a list of networks
- `GET /networks/{id}`: Get a specific network
- `GET /people`: Get a list of people
- `GET /people/{id}`: Get a specific person
- `GET /seasons`: Get a list of seasons
- `GET /seasons/{id}`: Get a specific season
- `GET /series`: Get a list of series
- `GET /series/{id}`: Get a specific series

## Verify

Run `bun test` inside `packages/apisguru-apis-art19.com-1.0.0-openapi/`.
