---
name: apisguru-apis-letmc-com-reporting-v3-reporting-swagger
description: Call the LetMC Api V3, reporting API (version v3-reporting, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-letmc.com-reporting-v3-reporting-swagger. Use when a task mentions LetMC Api V3, reporting or operations such as ReportingControllerMortgagesByCreatedDate, ReportingControllerMortgagesByUpdatedDate, ReportingControllerRepossessionsByCreatedDate.
---

# LetMC Api V3, reporting

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the LetMC Api V3, reporting API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-letmc.com-reporting-v3-reporting-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-letmc.com-reporting-v3-reporting-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://live-api.letmc.com`.
4. Authentication: API key (`apiKey`), HTTP Basic (`basic`).

## Operations (4)

- `ReportingControllerMortgagesByCreatedDate` — `GET /v3/reporting/{shortName}/mortgagesbycreateddate`: Return a collection of mortgages by created date from a specific date
- `ReportingControllerMortgagesByUpdatedDate` — `GET /v3/reporting/{shortName}/mortgagesbyupdateddate`: Return a collection of all mortgages updated from a specific date
- `ReportingControllerRepossessionsByCreatedDate` — `GET /v3/reporting/{shortName}/repossesionsbycreateddate`: Return a collection of repossessions by created date from a specific date
- `ReportingControllerRepossessionsByUpdatedDate` — `GET /v3/reporting/{shortName}/repossesionsbyupdateddate`: Return a collection of all reposessions updated from a specific date

## Verify

Run `bun test` inside `packages/apisguru-apis-letmc.com-reporting-v3-reporting-swagger/`.
