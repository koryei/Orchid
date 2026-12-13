---
name: apisguru-apis-apisetu-gov-in-acko-3-0-0-openapi
description: Call the Acko General Insurance Limited API (version 3.0.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-acko-3.0.0-openapi. Use when a task mentions Acko General Insurance Limited or operations such as cripc, hlipc, twipc.
---

# Acko General Insurance Limited

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Acko General Insurance Limited API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-acko-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-acko-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apisetu.gov.in/acko/v3`.
4. Authentication: API key (`apiKey`), API key (`clientId`).

## Operations (3)

- `cripc` — `POST /cripc/certificate`: Insurance Policy - Car
- `hlipc` — `POST /hlipc/certificate`: Insurance Policy - Health
- `twipc` — `POST /twipc/certificate`: Insurance Policy - Two Wheeler

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-acko-3.0.0-openapi/`.
