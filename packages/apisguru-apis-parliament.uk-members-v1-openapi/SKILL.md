---
name: apisguru-apis-parliament-uk-members-v1-openapi
description: Call the Members API API (version v1, 43 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-parliament.uk-members-v1-openapi. Use when a task mentions Members API or operations such as GET /api/Location/Browse/{locationType}/{locationName}, GET /api/Location/Constituency/Search, GET /api/Location/Constituency/{id}.
---

# Members API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Members API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-parliament.uk-members-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-parliament.uk-members-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 43 shown)

- `GET /api/Location/Browse/{locationType}/{locationName}`: Returns a list of locations, both parent and child
- `GET /api/Location/Constituency/Search`: Returns a list of constituencies
- `GET /api/Location/Constituency/{id}`: Returns a constituency by ID
- `GET /api/Location/Constituency/{id}/ElectionResult/Latest`: Returns latest election result by constituency id
- `GET /api/Location/Constituency/{id}/ElectionResult/{electionId}`: Returns an election result by constituency and election id
- `GET /api/Location/Constituency/{id}/ElectionResults`: Returns a list of election results by constituency ID
- `GET /api/Location/Constituency/{id}/Geometry`: Returns geometry by constituency ID
- `GET /api/Location/Constituency/{id}/Representations`: Returns a list of representations by constituency ID
- `GET /api/Location/Constituency/{id}/Synopsis`: Returns a synopsis by constituency ID
- `GET /api/LordsInterests/Register`: Returns a list of registered interests
- `GET /api/LordsInterests/Staff`: Returns a list of staff
- `GET /api/Members/History`: Return members by ID with list of their historical names, parties and memberships
- `GET /api/Members/Search`: Returns a list of current members of the Commons or Lords
- `GET /api/Members/SearchHistorical`: Returns a list of members of the Commons or Lords
- `GET /api/Members/{id}`: Return member by ID
- `GET /api/Members/{id}/Biography`: Return biography of member by ID
- `GET /api/Members/{id}/Contact`: Return list of contact details of member by ID
- `GET /api/Members/{id}/ContributionSummary`: Return contribution summary of member by ID
- `GET /api/Members/{id}/Edms`: Return list of early day motions of member by ID
- `GET /api/Members/{id}/Experience`: Return experience of member by ID
- `GET /api/Members/{id}/Focus`: Return list of areas of focus of member by ID
- `GET /api/Members/{id}/LatestElectionResult`: Return latest election result of member by ID
- `GET /api/Members/{id}/Portrait`: Return portrait of member by ID
- `GET /api/Members/{id}/PortraitUrl`: Return portrait url of member by ID
- `GET /api/Members/{id}/RegisteredInterests`: Return list of registered interests of member by ID

## Verify

Run `bun test` inside `packages/apisguru-apis-parliament.uk-members-v1-openapi/`.
