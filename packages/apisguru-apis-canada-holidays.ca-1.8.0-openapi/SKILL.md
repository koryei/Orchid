---
name: apisguru-apis-canada-holidays-ca-1-8-0-openapi
description: Call the Canada Holidays API API (version 1.8.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-canada-holidays.ca-1.8.0-openapi. Use when a task mentions Canada Holidays API or operations such as Root, Holidays, Holiday.
---

# Canada Holidays API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Canada Holidays API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-canada-holidays.ca-1.8.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-canada-holidays.ca-1.8.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://canada-holidays.ca`.
4. Authentication: none declared in the OpenAPI document.

## Operations (6)

- `Root` — `GET /api/v1`: root
- `Holidays` — `GET /api/v1/holidays`: Get all holidays
- `Holiday` — `GET /api/v1/holidays/{holidayId}`: Get a holiday by id
- `Provinces` — `GET /api/v1/provinces`: Get all provinces
- `Province` — `GET /api/v1/provinces/{provinceId}`: Get a province or territory by abbreviation
- `Spec` — `GET /api/v1/spec`: Get JSON schema

## Verify

Run `bun test` inside `packages/apisguru-apis-canada-holidays.ca-1.8.0-openapi/`.
