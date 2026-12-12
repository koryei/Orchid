---
name: apisguru-apis-schooldigger-com-v1-swagger
description: Call the SchoolDigger API V1 API (version v1, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-schooldigger.com-v1-swagger. Use when a task mentions SchoolDigger API V1 or operations such as DistrictsGetAllDistricts, DistrictsGetDistrict, RankingsGetRankDistrict.
---

# SchoolDigger API V1

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SchoolDigger API V1 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-schooldigger.com-v1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-schooldigger.com-v1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.schooldigger.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (6)

- `DistrictsGetAllDistricts` — `GET /v1/districts`: Returns a list of districts
- `DistrictsGetDistrict` — `GET /v1/districts/{id}`: Returns a detailed record for one district
- `RankingsGetRankDistrict` — `GET /v1/rankings/districts/{st}`: Returns a SchoolDigger district ranking list
- `RankingsGetRank` — `GET /v1/rankings/schools/{st}`: Returns a SchoolDigger school ranking list
- `SchoolsGetAllSchools` — `GET /v1/schools`: Returns a list of schools
- `SchoolsGetSchool10` — `GET /v1/schools/{id}`: Returns a detailed record for one school

## Verify

Run `bun test` inside `packages/apisguru-apis-schooldigger.com-v1-swagger/`.
