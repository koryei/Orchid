---
name: apisguru-apis-deutschebahn-com-fasta-2-1-swagger
description: Call the FaSta - Station Facilities Status API (version 2.1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-deutschebahn.com-fasta-2.1-swagger. Use when a task mentions FaSta - Station Facilities Status or operations such as findFacilities, getFacilityByEquipmentNumber, findStationByStationNumber.
---

# FaSta - Station Facilities Status

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the FaSta - Station Facilities Status API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-deutschebahn.com-fasta-2.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-deutschebahn.com-fasta-2.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.deutschebahn.com/fasta/v2`.
4. Authentication: API key (`UserSecurity`).

## Operations (3)

- `findFacilities` — `GET /facilities`: Access to public facilities (escalators and elevators) in railway stations
- `getFacilityByEquipmentNumber` — `GET /facilities/{equipmentnumber}`: Returns the facility identified by its equipmentnumber.
- `findStationByStationNumber` — `GET /stations/{stationnumber}`: Returns information about a station (and its corresponding facilities) identified by a…

## Verify

Run `bun test` inside `packages/apisguru-apis-deutschebahn.com-fasta-2.1-swagger/`.
