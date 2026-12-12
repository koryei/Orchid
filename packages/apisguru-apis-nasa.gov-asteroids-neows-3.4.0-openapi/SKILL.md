---
name: apisguru-apis-nasa-gov-asteroids-neows-3-4-0-openapi
description: Call the TechPort API (version 3.4.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nasa.gov-asteroids-neows-3.4.0-openapi. Use when a task mentions TechPort or operations such as GET /api, GET /api/projects/{id}{.format}, GET /api/projects{.format}.
---

# TechPort

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the TechPort API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nasa.gov-asteroids-neows-3.4.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nasa.gov-asteroids-neows-3.4.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://techport.nasa.gov/api`.
4. Authentication: none declared in the OpenAPI document.

## Operations (3)

- `GET /api`: Returns the swagger specification for the API.
- `GET /api/projects/{id}{.format}`: Returns information about a specific technology project.
- `GET /api/projects{.format}`: Returns a list of available technology project IDs.

## Verify

Run `bun test` inside `packages/apisguru-apis-nasa.gov-asteroids-neows-3.4.0-openapi/`.
