---
name: apisguru-apis-schooldigger-com-v2-0-swagger
description: Call the SchoolDigger API V2.0 API (version v2.0, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-schooldigger.com-v2.0-swagger. Use when a task mentions SchoolDigger API V2.0 or operations such as AutocompleteGetSchools, DistrictsGetAllDistricts2, DistrictsGetDistrict2.
---

# SchoolDigger API V2.0

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SchoolDigger API V2.0 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-schooldigger.com-v2.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-schooldigger.com-v2.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.schooldigger.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (7)

- `AutocompleteGetSchools` — `GET /v2.0/autocomplete/schools`: Returns a simple and quick list of schools for use in a client-typed autocomplete
- `DistrictsGetAllDistricts2` — `GET /v2.0/districts`: Returns a list of districts
- `DistrictsGetDistrict2` — `GET /v2.0/districts/{id}`: Returns a detailed record for one district
- `RankingsGetRankDistrict` — `GET /v2.0/rankings/districts/{st}`: Returns a SchoolDigger district ranking list
- `RankingsGetSchoolRank2` — `GET /v2.0/rankings/schools/{st}`: Returns a SchoolDigger school ranking list
- `SchoolsGetAllSchools20` — `GET /v2.0/schools`: Returns a list of schools
- `SchoolsGetSchool20` — `GET /v2.0/schools/{id}`: Returns a detailed record for one school

## Verify

Run `bun test` inside `packages/apisguru-apis-schooldigger.com-v2.0-swagger/`.
