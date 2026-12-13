---
name: apisguru-apis-files-com-0-0-1-openapi
description: Call the Files.com API API (version 0.0.1, 222 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-files.com-0.0.1-openapi. Use when a task mentions Files.com API or operations such as GetActionNotificationExportResults, PostActionNotificationExports, GetActionNotificationExportsId.
---

# Files.com API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Files.com API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-files.com-0.0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-files.com-0.0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//app.files.com/api/rest/v1`.
4. Authentication: API key (`apikey`).

## Operations (25 of 222 shown)

- `GetActionNotificationExportResults` — `GET /action_notification_export_results`: List Action Notification Export Results
- `PostActionNotificationExports` — `POST /action_notification_exports`: Create Action Notification Export
- `GetActionNotificationExportsId` — `GET /action_notification_exports/{id}`: Show Action Notification Export
- `PostActionWebhookFailuresIdRetry` — `POST /action_webhook_failures/{id}/retry`: retry Action Webhook Failure
- `ApiKeyFindCurrent` — `GET /api_key`: Show information about current API key. (Requires current API connection to be using an API key.)
- `ApiKeyDeleteCurrent` — `DELETE /api_key`: Delete current API key. (Requires current API connection to be using an API key.)
- `ApiKeyUpdateCurrent` — `PATCH /api_key`: Update current API key. (Requires current API connection to be using an API key.)
- `GetApiKeys` — `GET /api_keys`: List Api Keys
- `PostApiKeys` — `POST /api_keys`: Create Api Key
- `GetApiKeysId` — `GET /api_keys/{id}`: Show Api Key
- `DeleteApiKeysId` — `DELETE /api_keys/{id}`: Delete Api Key
- `PatchApiKeysId` — `PATCH /api_keys/{id}`: Update Api Key
- `GetApps` — `GET /apps`: List Apps
- `GetAs2IncomingMessages` — `GET /as2_incoming_messages`: List As2 Incoming Messages
- `GetAs2OutgoingMessages` — `GET /as2_outgoing_messages`: List As2 Outgoing Messages
- `GetAs2Partners` — `GET /as2_partners`: List As2 Partners
- `PostAs2Partners` — `POST /as2_partners`: Create As2 Partner
- `GetAs2PartnersId` — `GET /as2_partners/{id}`: Show As2 Partner
- `DeleteAs2PartnersId` — `DELETE /as2_partners/{id}`: Delete As2 Partner
- `PatchAs2PartnersId` — `PATCH /as2_partners/{id}`: Update As2 Partner
- `GetAs2Stations` — `GET /as2_stations`: List As2 Stations
- `PostAs2Stations` — `POST /as2_stations`: Create As2 Station
- `GetAs2StationsId` — `GET /as2_stations/{id}`: Show As2 Station
- `DeleteAs2StationsId` — `DELETE /as2_stations/{id}`: Delete As2 Station
- `PatchAs2StationsId` — `PATCH /as2_stations/{id}`: Update As2 Station

## Verify

Run `bun test` inside `packages/apisguru-apis-files.com-0.0.1-openapi/`.
