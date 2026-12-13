---
name: apisguru-apis-apideck-com-lead-10-0-0-openapi
description: Call the Lead API API (version 10.0.0, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apideck.com-lead-10.0.0-openapi. Use when a task mentions Lead API or operations such as leadsAll, leadsAdd, leadsOne.
---

# Lead API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Lead API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apideck.com-lead-10.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apideck.com-lead-10.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://unify.apideck.com`.
4. Authentication: API key (`apiKey`), API key (`applicationId`), API key (`consumerId`).

## Operations (5)

- `leadsAll` — `GET /lead/leads`: List leads
- `leadsAdd` — `POST /lead/leads`: Create lead
- `leadsOne` — `GET /lead/leads/{id}`: Get lead
- `leadsDelete` — `DELETE /lead/leads/{id}`: Delete lead
- `leadsUpdate` — `PATCH /lead/leads/{id}`: Update lead

## Verify

Run `bun test` inside `packages/apisguru-apis-apideck.com-lead-10.0.0-openapi/`.
