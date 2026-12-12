---
name: apisguru-apis-import-io-schedule-1-0-swagger
description: Call the import.io API (version 1.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-import.io-schedule-1.0-swagger. Use when a task mentions import.io or operations such as GET /extractor, POST /extractor, GET /extractor/{extractorId}/.
---

# import.io

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the import.io API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-import.io-schedule-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-import.io-schedule-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://schedule.import.io`.
4. Authentication: API key (`apikey`).

## Operations (4)

- `GET /extractor`: Get the list of schedules for all your extractors
- `POST /extractor`: Schedule and extractor to run at a specific time
- `GET /extractor/{extractorId}/`: Get the schedule of a particular extractor
- `DELETE /extractor/{extractorId}/`: Delete an existing schedule

## Verify

Run `bun test` inside `packages/apisguru-apis-import.io-schedule-1.0-swagger/`.
