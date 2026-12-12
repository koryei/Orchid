---
name: apisguru-apis-roaring-io-1-0-swagger
description: Call the CompanyAPI API (version 1.0, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-roaring.io-1.0-swagger. Use when a task mentions CompanyAPI or operations such as GET /company-board-members, POST /company-board-members, GET /company-credit-decision.
---

# CompanyAPI

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CompanyAPI API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-roaring.io-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-roaring.io-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.roaring.io/company/1.0`.
4. Authentication: OAuth 2.0 (`default`).

## Operations (11)

- `GET /company-board-members`
- `POST /company-board-members`
- `GET /company-credit-decision`
- `GET /company-economy-overview`
- `POST /company-economy-overview`
- `POST /company-event`
- `GET /company-overview`
- `POST /company-overview`
- `GET /company-signatory`
- `POST /company-signatory`
- `GET /company-simple-search`

## Verify

Run `bun test` inside `packages/apisguru-apis-roaring.io-1.0-swagger/`.
