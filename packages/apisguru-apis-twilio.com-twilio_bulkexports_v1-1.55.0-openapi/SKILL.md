---
name: apisguru-apis-twilio-com-twilio-bulkexports-v1-1-55-0-openapi
description: Call the Twilio - Bulkexports API (version 1.55.0, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twiliobulkexportsv1-1.55.0-openapi. Use when a task mentions Twilio - Bulkexports or operations such as FetchJob, DeleteJob, FetchExport.
---

# Twilio - Bulkexports

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Bulkexports API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_bulkexports_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_bulkexports_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://bulkexports.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (9)

- `FetchJob` — `GET /v1/Exports/Jobs/{JobSid}`
- `DeleteJob` — `DELETE /v1/Exports/Jobs/{JobSid}`
- `FetchExport` — `GET /v1/Exports/{ResourceType}`: Fetch a specific Export.
- `FetchExportConfiguration` — `GET /v1/Exports/{ResourceType}/Configuration`: Fetch a specific Export Configuration.
- `UpdateExportConfiguration` — `POST /v1/Exports/{ResourceType}/Configuration`: Update a specific Export Configuration.
- `ListDay` — `GET /v1/Exports/{ResourceType}/Days`: Retrieve a list of all Days for a resource.
- `FetchDay` — `GET /v1/Exports/{ResourceType}/Days/{Day}`: Fetch a specific Day.
- `ListExportCustomJob` — `GET /v1/Exports/{ResourceType}/Jobs`
- `CreateExportCustomJob` — `POST /v1/Exports/{ResourceType}/Jobs`

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_bulkexports_v1-1.55.0-openapi/`.
