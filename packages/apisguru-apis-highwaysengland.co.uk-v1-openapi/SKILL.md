---
name: apisguru-apis-highwaysengland-co-uk-v1-openapi
description: Call the Highways England API API (version v1, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-highwaysengland.co.uk-v1-openapi. Use when a task mentions Highways England API or operations such as AreasGet, GET /v{version}/areas/{areaIds}, QualityGetDailyDataQualityForSite.
---

# Highways England API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Highways England API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-highwaysengland.co.uk-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-highwaysengland.co.uk-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://webtris.highwaysengland.co.uk/api`.
4. Authentication: none declared in the OpenAPI document.

## Operations (10)

- `AreasGet` — `GET /v{version}/areas`: Returns list of areas
- `GET /v{version}/areas/{area_Ids}`: Returns details of selected area
- `QualityGetDailyDataQualityForSite` — `GET /v{version}/quality/daily`: Get Site DailyQuality
- `QualityGetOverallDataQualityForSites` — `GET /v{version}/quality/overall`: Get Site OverallQuality
- `ReportsIndex` — `GET /v{version}/reports/{report_type}`: Gets the daily report.
- `GET /v{version}/reports/{start_date}/to/{end_date}/{report_type}`: Gets the daily report.
- `SitesIndex` — `GET /v{version}/sites`: Get a list of sites
- `GET /v{version}/sites/{site_Ids}`: Get selected sites
- `SiteTypesIndex` — `GET /v{version}/sitetypes`: Return list of site types
- `SiteTypesGetSitesForPublicFacingAPI` — `GET /v{version}/sitetypes/{siteType_Id}/sites`: Returns the layer metadata for the LayerId specified.

## Verify

Run `bun test` inside `packages/apisguru-apis-highwaysengland.co.uk-v1-openapi/`.
