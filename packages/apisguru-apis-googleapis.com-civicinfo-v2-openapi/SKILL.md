---
name: apisguru-apis-googleapis-com-civicinfo-v2-openapi
description: Call the Google Civic Information API API (version v2, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-civicinfo-v2-openapi. Use when a task mentions Google Civic Information API or operations such as civicinfo.divisions.search, civicinfo.elections.electionQuery, civicinfo.representatives.representativeInfoByAddress.
---

# Google Civic Information API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Civic Information API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-civicinfo-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-civicinfo-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://civicinfo.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (5)

- `civicinfo.divisions.search` — `GET /civicinfo/v2/divisions`: Searches for political divisions by their natural name or OCD ID.
- `civicinfo.elections.electionQuery` — `GET /civicinfo/v2/elections`: List of available elections to query.
- `civicinfo.representatives.representativeInfoByAddress` — `GET /civicinfo/v2/representatives`: Looks up political geography and representative information for a single address.
- `civicinfo.representatives.representativeInfoByDivision` — `GET /civicinfo/v2/representatives/{ocdId}`: Looks up representative information for a single geographic division.
- `civicinfo.elections.voterInfoQuery` — `GET /civicinfo/v2/voterinfo`: Looks up information relevant to a voter based on the voter's registered address.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-civicinfo-v2-openapi/`.
