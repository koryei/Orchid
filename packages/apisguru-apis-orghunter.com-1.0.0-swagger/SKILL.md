---
name: apisguru-apis-orghunter-com-1-0-0-swagger
description: Call the OrgHunter API (version 1.0.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-orghunter.com-1.0.0-swagger. Use when a task mentions OrgHunter or operations such as get categories, POST /v1/charitybasic, POST /v1/charityfinancial.
---

# OrgHunter

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the OrgHunter API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-orghunter.com-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-orghunter.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://data.orghunter.com`.
4. Authentication: API key (`userkey`).

## Operations (6)

- `get categories` — `POST /v1/categories`: Get categories!
- `POST /v1/charitybasic`: Get details!
- `POST /v1/charityfinancial`: Get details!
- `POST /v1/charitygeolocation`: Get details!
- `POST /v1/charitypremium`: Get details!
- `get summary` — `POST /v1/charitysearch`: Get summary data!

## Verify

Run `bun test` inside `packages/apisguru-apis-orghunter.com-1.0.0-swagger/`.
