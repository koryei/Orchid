---
name: apisguru-apis-apisetu-gov-in-legalmetrologyup-3-0-0-openapi
description: Call the Department of Legal Metrology, Uttar Pradesh API (version 3.0.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-legalmetrologyup-3.0.0-openapi. Use when a task mentions Department of Legal Metrology, Uttar Pradesh or operations such as delcs, malcs, palcs.
---

# Department of Legal Metrology, Uttar Pradesh

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Department of Legal Metrology, Uttar Pradesh API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-legalmetrologyup-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-legalmetrologyup-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apisetu.gov.in/legalmetrologyup/v3`.
4. Authentication: API key (`apiKey`), API key (`clientId`).

## Operations (4)

- `delcs` — `POST /delcs/certificate`: Dealer License
- `malcs` — `POST /malcs/certificate`: Manufacturer License
- `palcs` — `POST /palcs/certificate`: Packers License
- `relcs` — `POST /relcs/certificate`: Repairer License

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-legalmetrologyup-3.0.0-openapi/`.
