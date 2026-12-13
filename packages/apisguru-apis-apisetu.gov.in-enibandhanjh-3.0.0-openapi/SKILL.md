---
name: apisguru-apis-apisetu-gov-in-enibandhanjh-3-0-0-openapi
description: Call the Revenue, Registration & Land Reforms Department, Jharkhand API (version 3.0.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-enibandhanjh-3.0.0-openapi. Use when a task mentions Revenue, Registration & Land Reforms Department, Jharkhand or operations such as rdcer, regrii, rmcer.
---

# Revenue, Registration & Land Reforms Department, Jharkhand

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Revenue, Registration & Land Reforms Department, Jharkhand API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-enibandhanjh-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-enibandhanjh-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apisetu.gov.in/enibandhanjh/v3`.
4. Authentication: API key (`apiKey`), API key (`clientId`).

## Operations (3)

- `rdcer` — `POST /rdcer/certificate`: Copy of Registered Deed
- `regrii` — `POST /regrii/certificate`: ROR Register 2
- `rmcer` — `POST /rmcer/certificate`: Marriage Certificate

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-enibandhanjh-3.0.0-openapi/`.
