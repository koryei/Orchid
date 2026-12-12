---
name: apisguru-apis-gamesparks-net-game-details-v2-openapi
description: Call the GameSparks Game Details API API (version v2, 76 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-gamesparks.net-game-details-v2-openapi. Use when a task mentions GameSparks Game Details API or operations such as getRegionOptionsUsingGET, getAnalyticsDataUsingGET, getDataCountUsingGET.
---

# GameSparks Game Details API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the GameSparks Game Details API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-gamesparks.net-game-details-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-gamesparks.net-game-details-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//config2.gamesparks.net`.
4. Authentication: API key (`accessToken`), HTTP Basic (`basic`), API key (`jwt`).

## Operations (25 of 76 shown)

- `getRegionOptionsUsingGET` — `GET /restv2/game/regions`: getRegionOptions
- `getAnalyticsDataUsingGET` — `GET /restv2/game/{apiKey}/admin/analytics`: Returns the results of executed query defined by the parameters passed in
- `getDataCountUsingGET` — `GET /restv2/game/{apiKey}/admin/analytics/count`: Returns the count of executed query
- `getRetentionUsingGET` — `GET /restv2/game/{apiKey}/admin/analytics/rollingRetention`: Returns the percentage of user retention over the last 30 days
- `getBillingDetails` — `GET /restv2/game/{apiKey}/admin/billingDetails`: Retrieves the Billing Details
- `putBillingDetails` — `PUT /restv2/game/{apiKey}/admin/billingDetails`: Updates the Billing Details
- `getGameSummaryUsingGET` — `GET /restv2/game/{apiKey}/admin/notifications/summary`: getGameSummary
- `testPushAmazonNotificationsUsingPOST` — `POST /restv2/game/{apiKey}/admin/pushNotifications/test/amazon`: testPushAmazonNotifications
- `testPushAppleDevNotificationsUsingPOST` — `POST /restv2/game/{apiKey}/admin/pushNotifications/test/apple/development`: testPushAppleDevNotifications
- `testPushAppleProdNotificationsUsingPOST` — `POST /restv2/game/{apiKey}/admin/pushNotifications/test/apple/production`: testPushAppleProdNotifications
- `testPushGoogleNotificationsUsingPOST` — `POST /restv2/game/{apiKey}/admin/pushNotifications/test/google`: testPushGoogleNotifications
- `testWindows8NotificationsUsingPOST` — `POST /restv2/game/{apiKey}/admin/pushNotifications/test/microsoft/windows8`: testWindows8Notifications
- `testWindowsPhone8NotificationsUsingPOST` — `POST /restv2/game/{apiKey}/admin/pushNotifications/test/microsoft/windowsPhone8`: testWindowsPhone8Notifications
- `testViberIntegrationNotificationsUsingPOST` — `POST /restv2/game/{apiKey}/admin/pushNotifications/test/viber/integration`: testViberIntegrationNotifications
- `testViberProductionNotificationsUsingPOST` — `POST /restv2/game/{apiKey}/admin/pushNotifications/test/viber/production`: testViberProductionNotifications
- `getScriptDifferencesUsingGET` — `GET /restv2/game/{apiKey}/admin/scripts/differences/{snapshotId1}/{snapshotId2}`: getScriptDifferences
- `exportZipUsingGET` — `GET /restv2/game/{apiKey}/admin/scripts/export`: exportZip
- `importAcceptUsingPOST` — `POST /restv2/game/{apiKey}/admin/scripts/import/accept`: importAccept
- `importZipUsingPOST` — `POST /restv2/game/{apiKey}/admin/scripts/import/preview`: importZip
- `getScriptVersionsUsingGET1` — `GET /restv2/game/{apiKey}/admin/scripts/versions`: getScriptVersions
- `getScriptVersionsUsingGET` — `GET /restv2/game/{apiKey}/admin/scripts/versions/{page}`: getScriptVersions
- `getSegmentQueryFiltersUsingGET` — `GET /restv2/game/{apiKey}/admin/segmentQueryFilters`: getSegmentQueryFilters
- `getSegmentQueryFiltersConfigUsingGET` — `GET /restv2/game/{apiKey}/admin/segmentQueryFilters/config`: getSegmentQueryFiltersConfig
- `updateSegmentQueryFiltersConfigUsingPUT` — `PUT /restv2/game/{apiKey}/admin/segmentQueryFilters/config`: updateSegmentQueryFiltersConfig
- `getSegmentQueryStandardFiltersUsingGET` — `GET /restv2/game/{apiKey}/admin/segmentQueryFilters/standardFilters`: getSegmentQueryStandardFilters

## Verify

Run `bun test` inside `packages/apisguru-apis-gamesparks.net-game-details-v2-openapi/`.
