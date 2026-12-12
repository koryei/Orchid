---
name: apisguru-apis-lambdatest-com-1-0-1-openapi
description: Call the LambdaTest Screenshots API Documentation API (version 1.0.1, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-lambdatest.com-1.0.1-openapi. Use when a task mentions LambdaTest Screenshots API Documentation or operations such as Start Screenshot Test, devices, Locations.
---

# LambdaTest Screenshots API Documentation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the LambdaTest Screenshots API Documentation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-lambdatest.com-1.0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-lambdatest.com-1.0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.lambdatest.com/screenshots/v1`.
4. Authentication: HTTP Basic (`basicAuth`).

## Operations (9)

- `Start Screenshot Test` — `POST /`: Start Screenshot Test
- `devices` — `GET /devices`: Fetch all available device combinations.
- `Locations` — `GET /locations`: Fetch Locations
- `os-browsers` — `GET /os-browsers`: Fetch all available os-browser combinations.
- `Profiles` — `GET /profiles`: Fetch login profiles
- `Resolutions` — `GET /resolutions`: Fetch all available resolution on different OS
- `stop screenshots test` — `PUT /stop/{test_id}`: Stop specified screenshot test
- `screenshots` — `GET /{test_id}`: Fetch specified screenshot details
- `ZippedScreenshots` — `GET /{test_id}/zip`: Fetch Zipped Screenshots

## Verify

Run `bun test` inside `packages/apisguru-apis-lambdatest.com-1.0.1-openapi/`.
