---
name: apisguru-apis-deutschebahn-com-fahrplan-v1-swagger
description: Call the Fahrplan-Free API (version v1, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-deutschebahn.com-fahrplan-v1-swagger. Use when a task mentions Fahrplan-Free or operations such as GET /arrivalBoard/{id}, GET /departureBoard/{id}, GET /journeyDetails/{id}.
---

# Fahrplan-Free

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Fahrplan-Free API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-deutschebahn.com-fahrplan-v1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-deutschebahn.com-fahrplan-v1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.deutschebahn.com/freeplan/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `GET /arrivalBoard/{id}`: Get arrival board of a location
- `GET /departureBoard/{id}`: Get departure board of a location
- `GET /journeyDetails/{id}`: Get details about a single journey
- `GET /location/{name}`: Get location information

## Verify

Run `bun test` inside `packages/apisguru-apis-deutschebahn.com-fahrplan-v1-swagger/`.
