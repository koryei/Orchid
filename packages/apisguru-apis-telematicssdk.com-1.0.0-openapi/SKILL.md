---
name: apisguru-apis-telematicssdk-com-1-0-0-openapi
description: Call the Quick start - Telematics SDK API (version 1.0.0, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-telematicssdk.com-1.0.0-openapi. Use when a task mentions Quick start - Telematics SDK or operations such as tripsTripDetails, /v1/scorings/consolidated, /v1/scorings/consolidated/daily.
---

# Quick start - Telematics SDK

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Quick start - Telematics SDK API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-telematicssdk.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-telematicssdk.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.telematicssdk.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (9)

- `tripsTripDetails` — `GET /mobilesdk/stage/track/get_track/v1`: Trips - trip details
- `/v1/scorings/consolidated` — `GET /statistics/v1/Scorings/consolidated`: /v1/Scorings/consolidated
- `/v1/scorings/consolidated/daily` — `GET /statistics/v1/Scorings/consolidated/daily`: /v1/Scorings/consolidated/daily
- `userSafeScoringAccumulatedValueV1/scorings/individual` — `GET /statistics/v1/Scorings/individual/`: User safe scoring - Accumulated value - v1/Scorings/individual
- `userSafeScoringDailyValue/v1/scorings/individual/daily` — `GET /statistics/v1/Scorings/individual/daily`: User safe scoring - daily value - /v1/Scorings/individual/daily
- `/v1/statistics/consolidated` — `GET /statistics/v1/Statistics/consolidated`: /v1/Statistics/consolidated
- `/v1/statistics/consolidated/daily` — `GET /statistics/v1/Statistics/consolidated/daily`: /v1/Statistics/consolidated/daily
- `userStatisticsAccumulatedValue/v1/statistics/individual` — `GET /statistics/v1/Statistics/individual/`: User statistics - Accumulated value - /v1/Statistics/individual
- `userStatisticeDailyValueV1/statistics/individual/daily` — `GET /statistics/v1/Statistics/individual/daily/`: User statistice - Daily value - v1/Statistics/individual/daily

## Verify

Run `bun test` inside `packages/apisguru-apis-telematicssdk.com-1.0.0-openapi/`.
