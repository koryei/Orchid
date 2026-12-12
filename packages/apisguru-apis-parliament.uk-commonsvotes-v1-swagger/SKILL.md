---
name: apisguru-apis-parliament-uk-commonsvotes-v1-swagger
description: Call the Commons Votes API API (version v1, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-parliament.uk-commonsvotes-v1-swagger. Use when a task mentions Commons Votes API or operations such as DivisionsGetDivisionById, DivisionsGetDivisionsGroupsByParty, DivisionsGetVotingRecordsForMember.
---

# Commons Votes API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Commons Votes API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-parliament.uk-commonsvotes-v1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-parliament.uk-commonsvotes-v1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://commonsvotes-api.parliament.uk`.
4. Authentication: none declared in the OpenAPI document.

## Operations (5)

- `DivisionsGetDivisionById` — `GET /data/division/{divisionId}.{format}`: Return a Division
- `DivisionsGetDivisionsGroupsByParty` — `GET /data/divisions.{format}/groupedbyparty`: Return Divisions results grouped by party
- `DivisionsGetVotingRecordsForMember` — `GET /data/divisions.{format}/membervoting`: Return voting records for a Member
- `DivisionsSearchDivisions` — `GET /data/divisions.{format}/search`: Return a list of Divisions
- `DivisionsSearchTotalResults` — `GET /data/divisions.{format}/searchTotalResults`: Return total results count

## Verify

Run `bun test` inside `packages/apisguru-apis-parliament.uk-commonsvotes-v1-swagger/`.
