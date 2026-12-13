---
name: apisguru-apis-apisetu-gov-in-bhavishya-3-0-0-openapi
description: Call the Department of Pension and Pensioners Welfare API (version 3.0.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-bhavishya-3.0.0-openapi. Use when a task mentions Department of Pension and Pensioners Welfare or operations such as pecer.
---

# Department of Pension and Pensioners Welfare

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Department of Pension and Pensioners Welfare API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-bhavishya-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-bhavishya-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apisetu.gov.in/bhavishya/v3`.
4. Authentication: API key (`apiKey`), API key (`clientId`).

## Operations (1)

- `pecer` — `POST /pecer/certificate`: Pension Certificate

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-bhavishya-3.0.0-openapi/`.
