---
name: apisguru-apis-svix-com-1-4-openapi
description: Call the Svix API API (version 1.4, 53 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-svix.com-1.4-openapi. Use when a task mentions Svix API or operations such as listapplicationsapiv1appget, createapplicationapiv1apppost, getapplicationapiv1appappidget.
---

# Svix API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Svix API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-svix.com-1.4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-svix.com-1.4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: HTTP Bearer (`HTTPBearer`).

## Operations (25 of 53 shown)

- `listapplicationsapiv1appget` — `GET /api/v1/app/`: List Applications
- `createapplicationapiv1apppost` — `POST /api/v1/app/`: Create Application
- `getapplicationapiv1appappidget` — `GET /api/v1/app/{app_id}/`: Get Application
- `updateapplicationapiv1appappidput` — `PUT /api/v1/app/{app_id}/`: Update Application
- `deleteapplicationapiv1appappiddelete` — `DELETE /api/v1/app/{app_id}/`: Delete Application
- `listattemptsbyendpointapiv1appappidattemptendpointendpointidget` — `GET /api/v1/app/{app_id}/attempt/endpoint/{endpoint_id}/`: List Attempts By Endpoint
- `listattemptsbymsgapiv1appappidattemptmsgmsgidget` — `GET /api/v1/app/{app_id}/attempt/msg/{msg_id}/`: List Attempts By Msg
- `listendpointsapiv1appappidendpointget` — `GET /api/v1/app/{app_id}/endpoint/`: List Endpoints
- `createendpointapiv1appappidendpointpost` — `POST /api/v1/app/{app_id}/endpoint/`: Create Endpoint
- `getendpointapiv1appappidendpointendpointidget` — `GET /api/v1/app/{app_id}/endpoint/{endpoint_id}/`: Get Endpoint
- `updateendpointapiv1appappidendpointendpointidput` — `PUT /api/v1/app/{app_id}/endpoint/{endpoint_id}/`: Update Endpoint
- `deleteendpointapiv1appappidendpointendpointiddelete` — `DELETE /api/v1/app/{app_id}/endpoint/{endpoint_id}/`: Delete Endpoint
- `getendpointheadersapiv1appappidendpointendpointidheadersget` — `GET /api/v1/app/{app_id}/endpoint/{endpoint_id}/headers/`: Get Endpoint Headers
- `updateendpointheadersapiv1appappidendpointendpointidheadersput` — `PUT /api/v1/app/{app_id}/endpoint/{endpoint_id}/headers/`: Update Endpoint Headers
- `patchendpointheadersapiv1appappidendpointendpointidheaderspatch` — `PATCH /api/v1/app/{app_id}/endpoint/{endpoint_id}/headers/`: Patch Endpoint Headers
- `listattemptedmessagesapiv1appappidendpointendpointidmsgget` — `GET /api/v1/app/{app_id}/endpoint/{endpoint_id}/msg/`: List Attempted Messages
- `recoverfailedwebhooksapiv1appappidendpointendpointidrecoverpost` — `POST /api/v1/app/{app_id}/endpoint/{endpoint_id}/recover/`: Recover Failed Webhooks
- `replaymissingwebhooksapiv1appappidendpointendpointidreplaymissingpost` — `POST /api/v1/app/{app_id}/endpoint/{endpoint_id}/replay-missing/`: Replay Missing Webhooks
- `getendpointsecretapiv1appappidendpointendpointidsecretget` — `GET /api/v1/app/{app_id}/endpoint/{endpoint_id}/secret/`: Get Endpoint Secret
- `rotateendpointsecretapiv1appappidendpointendpointidsecretrotatepost` — `POST /api/v1/app/{app_id}/endpoint/{endpoint_id}/secret/rotate/`: Rotate Endpoint Secret
- `sendeventtypeexamplemessageapiv1appappidendpointendpointidsendexamplepost` — `POST /api/v1/app/{app_id}/endpoint/{endpoint_id}/send-example/`: Send Event Type Example Message
- `getendpointstatsapiv1appappidendpointendpointidstatsget` — `GET /api/v1/app/{app_id}/endpoint/{endpoint_id}/stats/`: Get Endpoint Stats
- `getendpointtransformationapiv1appappidendpointendpointidtransformationget` — `GET /api/v1/app/{app_id}/endpoint/{endpoint_id}/transformation/`: Get Endpoint Transformation
- `setendpointtransformationapiv1appappidendpointendpointidtransformationpatch` — `PATCH /api/v1/app/{app_id}/endpoint/{endpoint_id}/transformation/`: Set Endpoint Transformation
- `listintegrationsapiv1appappidintegrationget` — `GET /api/v1/app/{app_id}/integration/`: List Integrations

## Verify

Run `bun test` inside `packages/apisguru-apis-svix.com-1.4-openapi/`.
