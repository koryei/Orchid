---
name: apisguru-apis-quicksold-co-uk-location-1-0-swagger
description: Call the Quicksold REST API API (version 1.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-quicksold.co.uk-location-1.0-swagger. Use when a task mentions Quicksold REST API or operations such as wgs84ToOsgb36UsingGET.
---

# Quicksold REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Quicksold REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-quicksold.co.uk-location-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-quicksold.co.uk-location-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//quicksold.co.uk`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `wgs84ToOsgb36UsingGET` — `GET /v1/wgs84ToOsgb36/{latitude}/{longitude}`: wgs84ToOsgb36

## Verify

Run `bun test` inside `packages/apisguru-apis-quicksold.co.uk-location-1.0-swagger/`.
