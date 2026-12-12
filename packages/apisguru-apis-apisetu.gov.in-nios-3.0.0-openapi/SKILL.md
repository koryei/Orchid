---
name: apisguru-apis-apisetu-gov-in-nios-3-0-0-openapi
description: Call the National Institute of Open Schooling API (version 3.0.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-nios-3.0.0-openapi. Use when a task mentions National Institute of Open Schooling or operations such as hscer, hsmgr, hvcer.
---

# National Institute of Open Schooling

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the National Institute of Open Schooling API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-nios-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-nios-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apisetu.gov.in/nios/v3`.
4. Authentication: API key (`apiKey`), API key (`clientId`).

## Operations (6)

- `hscer` — `POST /hscer/certificate`: Class XII Marksheet
- `hsmgr` — `POST /hsmgr/certificate`: Class XII Migration Certificate
- `hvcer` — `POST /hvcer/certificate`: Class XII Provisional Certificate
- `sscer` — `POST /sscer/certificate`: Class X Marksheet
- `ssmgr` — `POST /ssmgr/certificate`: Class X Migration Certificate
- `svcer` — `POST /svcer/certificate`: Class X Provisional Certificate

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-nios-3.0.0-openapi/`.
