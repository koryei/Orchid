---
name: apisguru-apis-apisetu-gov-in-municipaladmin-3-0-0-openapi
description: Call the Directorate of Municipal Administration, Karnataka API (version 3.0.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-municipaladmin-3.0.0-openapi. Use when a task mentions Directorate of Municipal Administration, Karnataka or operations such as kecer, tapcn, tdlcs.
---

# Directorate of Municipal Administration, Karnataka

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Directorate of Municipal Administration, Karnataka API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-municipaladmin-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-municipaladmin-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apisetu.gov.in/municipaladmin/v3`.
4. Authentication: API key (`apiKey`), API key (`clientId`).

## Operations (4)

- `kecer` — `POST /kecer/certificate`: Khatha Extract / Certificate
- `tapcn` — `POST /tapcn/certificate`: New Tap Connection
- `tdlcs` — `POST /tdlcs/certificate`: Trade License/ Certificate
- `ugdcn` — `POST /ugdcn/certificate`: Jalanidhi - New UGD Connection

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-municipaladmin-3.0.0-openapi/`.
