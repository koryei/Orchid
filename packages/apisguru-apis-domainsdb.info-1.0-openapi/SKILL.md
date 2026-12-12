---
name: apisguru-apis-domainsdb-info-1-0-openapi
description: Call the Domains-Index API API (version 1.0, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-domainsdb.info-1.0-openapi. Use when a task mentions Domains-Index API or operations such as getsearchdomainitem, gettlddomainitem, GET /domains/tld/{zoneid}/download.
---

# Domains-Index API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Domains-Index API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-domainsdb.info-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-domainsdb.info-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (14)

- `getsearchdomainitem` — `GET /domains/search`: Domains Database Search
- `gettlddomainitem` — `GET /domains/tld/{zone_id}`: Get TLD records
- `GET /domains/tld/{zone_id}/download`: Download Whole Dataset for TLD
- `GET /domains/tld/{zone_id}/search`: Domains Search for TLD
- `GET /domains/updates/added`: Get added domains, latest if date not specified
- `GET /domains/updates/added/download`: Download added domains, latest if date not specified
- `GET /domains/updates/deleted`: Get deleted domains, latest if date not specified
- `GET /domains/updates/deleted/download`: Download deleted domains, latest if date not specified
- `GET /domains/updates/list`: List of updates
- `getapiinfoitem` — `GET /info/api`
- `getstatisticscollection` — `GET /info/stat/`: Returns overall stagtistics
- `getstatisticsitem` — `GET /info/stat/{zone}`: Returns statistics for specific zone
- `GET /info/tld/`: Returns overall Tld info
- `GET /info/tld/{zone}`: Returns statistics for specific zone

## Verify

Run `bun test` inside `packages/apisguru-apis-domainsdb.info-1.0-openapi/`.
