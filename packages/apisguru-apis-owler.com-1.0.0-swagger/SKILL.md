---
name: apisguru-apis-owler-com-1-0-0-swagger
description: Call the Owler API (version 1.0.0, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-owler.com-1.0.0-swagger. Use when a task mentions Owler or operations such as basicCompanySearch, GET /v1/company/competitor/id/{companyId}, GET /v1/company/competitor/url/{website}.
---

# Owler

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Owler API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-owler.com-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-owler.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.owler.com`.
4. Authentication: API key (`userkey`).

## Operations (13)

- `basicCompanySearch` — `GET /v1/company/basicsearch`: Basic Search Company by Ticker or Website or Name or PermID
- `GET /v1/company/competitor/id/{companyId}`: Get Competitor information by Id
- `GET /v1/company/competitor/url/{website}`: Get Competitor information by URL
- `GET /v1/company/competitorpremium/id/{companyId}`: Get Competitor information by Id
- `GET /v1/company/competitorpremium/url/{website}`: Get Competitor information by Url
- `fuzzyCompanySearch` — `GET /v1/company/fuzzysearch`: Fuzzy Search Company by Name or Address or Phone
- `GET /v1/company/id/{companyId}`: Get Company by Id
- `searchCompany` — `GET /v1/company/search`: Search Company by Ticker or Website or Name or PermID
- `GET /v1/company/url/{website}`: Get Company by URL
- `GET /v1/companypremium/id/{companyId}`: Get Complete Company Info by Id
- `GET /v1/companypremium/url/{website}`: Get Basic Company Info by Url
- `GET /v1/feed`: Get Feeds for given Company Ids
- `GET /v1/feed/url`: Get Feeds for given Company Websites

## Verify

Run `bun test` inside `packages/apisguru-apis-owler.com-1.0.0-swagger/`.
