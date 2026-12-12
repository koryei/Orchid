---
name: apisguru-apis-alertersystem-com-1-7-0-openapi
description: Call the Alerter System API API (version 1.7.0, 500 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-alertersystem.com-1.7.0-openapi. Use when a task mentions Alerter System API or operations such as apialert-loggetcollection, apialert-log-status-codegetcollection, apialert-log-status-codeidget.
---

# Alerter System API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Alerter System API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-alertersystem.com-1.7.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-alertersystem.com-1.7.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/`.
4. Authentication: OAuth 2.0 (`oauth`).

## Operations (25 of 500 shown)

- `apialert-loggetcollection` — `GET /api/alert-log`: Retrieves the collection of AlertLog resources.
- `apialert-log-status-codegetcollection` — `GET /api/alert-log-status-code`: Retrieves the collection of AlertLogStatusCode resources.
- `apialert-log-status-codeidget` — `GET /api/alert-log-status-code/{id}`: Retrieves a AlertLogStatusCode resource.
- `apialert-logidget` — `GET /api/alert-log/{id}`: Retrieves a AlertLog resource.
- `apialert-servicegetcollection` — `GET /api/alert-service`: Retrieves the collection of AlertService resources.
- `apialert-servicepost` — `POST /api/alert-service`: Creates a AlertService resource.
- `apialert-service-transport-codegetcollection` — `GET /api/alert-service-transport-code`: Retrieves the collection of AlertServiceTransportCode resources.
- `apialert-service-transport-codeidget` — `GET /api/alert-service-transport-code/{id}`: Retrieves a AlertServiceTransportCode resource.
- `apialert-serviceidget` — `GET /api/alert-service/{id}`: Retrieves a AlertService resource.
- `apialert-serviceidput` — `PUT /api/alert-service/{id}`: Replaces the AlertService resource.
- `apialert-serviceiddelete` — `DELETE /api/alert-service/{id}`: Removes the AlertService resource.
- `apialert-serviceidpatch` — `PATCH /api/alert-service/{id}`: Updates the AlertService resource.
- `apicredits-consumptiongetcollection` — `GET /api/credits-consumption`: Retrieves the collection of CreditsConsumption resources.
- `apicredits-consumptionidget` — `GET /api/credits-consumption/{id}`: Retrieves a CreditsConsumption resource.
- `apihttp-method-codegetcollection` — `GET /api/http-method-code`: Retrieves the collection of HttpMethodCode resources.
- `apihttp-method-codeidget` — `GET /api/http-method-code/{id}`: Retrieves a HttpMethodCode resource.
- `apimedia-objectgetcollection` — `GET /api/media-object`: Retrieves the collection of MediaObject resources.
- `apimedia-objectpost` — `POST /api/media-object`: Creates a MediaObject resource.
- `apimedia-objectidget` — `GET /api/media-object/{id}`: Retrieves a MediaObject resource.
- `apimedia-objectiddelete` — `DELETE /api/media-object/{id}`: Removes the MediaObject resource.
- `apimonitorgetcollection` — `GET /api/monitor`: Retrieves the collection of Monitor resources.
- `apimonitorpost` — `POST /api/monitor`: Creates a Monitor resource.
- `apimonitor-status-codegetcollection` — `GET /api/monitor-status-code`: Retrieves the collection of MonitorStatusCode resources.
- `apimonitor-status-codeidget` — `GET /api/monitor-status-code/{id}`: Retrieves a MonitorStatusCode resource.
- `apimonitor-status-loggetcollection` — `GET /api/monitor-status-log`: Retrieves the collection of MonitorStatusLog resources.

## Verify

Run `bun test` inside `packages/apisguru-apis-alertersystem.com-1.7.0-openapi/`.
