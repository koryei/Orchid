---
name: apisguru-apis-googleapis-com-digitalassetlinks-v1-openapi
description: Call the Digital Asset Links API API (version v1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-digitalassetlinks-v1-openapi. Use when a task mentions Digital Asset Links API or operations such as digitalassetlinks.assetlinks.bulkCheck, digitalassetlinks.assetlinks.check, digitalassetlinks.statements.list.
---

# Digital Asset Links API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Digital Asset Links API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-digitalassetlinks-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-digitalassetlinks-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://digitalassetlinks.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (3)

- `digitalassetlinks.assetlinks.bulkCheck` — `POST /v1/assetlinks:bulkCheck`: Send a bundle of statement checks in a single RPC to minimize latency and service load.
- `digitalassetlinks.assetlinks.check` — `GET /v1/assetlinks:check`: Determines whether the specified (directional) relationship exists between the specified source…
- `digitalassetlinks.statements.list` — `GET /v1/statements:list`: Retrieves a list of all statements from a given source that match the specified target and…

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-digitalassetlinks-v1-openapi/`.
