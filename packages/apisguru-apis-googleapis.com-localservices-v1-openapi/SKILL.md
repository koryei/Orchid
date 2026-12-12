---
name: apisguru-apis-googleapis-com-localservices-v1-openapi
description: Call the Local Services API API (version v1, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-localservices-v1-openapi. Use when a task mentions Local Services API or operations such as localservices.accountReports.search, localservices.detailedLeadReports.search.
---

# Local Services API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Local Services API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-localservices-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-localservices-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://localservices.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (2)

- `localservices.accountReports.search` — `GET /v1/accountReports:search`: Get account reports containing aggregate account data of all linked GLS accounts.
- `localservices.detailedLeadReports.search` — `GET /v1/detailedLeadReports:search`: Get detailed lead reports containing leads that have been received by all linked GLS accounts.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-localservices-v1-openapi/`.
