---
name: apisguru-apis-apisetu-gov-in-revenueodisha-3-0-0-openapi
description: Call the Revenue Department, Odisha API (version 3.0.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-revenueodisha-3.0.0-openapi. Use when a task mentions Revenue Department, Odisha or operations such as rdcer, ror1b.
---

# Revenue Department, Odisha

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Revenue Department, Odisha API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-revenueodisha-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-revenueodisha-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apisetu.gov.in/revenueodisha/v3`.
4. Authentication: API key (`apiKey`), API key (`clientId`).

## Operations (2)

- `rdcer` — `POST /rdcer/certificate`: Copy of Registered Deed
- `ror1b` — `POST /ror1b/certificate`: Records of Rights

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-revenueodisha-3.0.0-openapi/`.
