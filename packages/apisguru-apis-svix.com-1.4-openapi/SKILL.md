---
name: apisguru-apis-svix-com-1-4-openapi
description: Call the Svix API API (version 1.4, 53 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-svix.com-1.4-openapi. Use when a task mentions Svix API or operations such as listapplicationsapiv1appget, createapplicationapiv1apppost, getapplicationapiv1appappidget.
---

# Svix API

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the Svix API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.
Svix is a webhook service: an **application** holds **endpoints** (the URLs that receive webhooks), **messages** are the webhook events sent to them, **attempts** record each delivery try, and **event types** name the kind of event.

Reach for this package when a task says something like:

- "list my Svix applications" or "create an application named ..." (`GET /api/v1/app/`, `POST /api/v1/app/`)
- "add a webhook endpoint for this app" or "rotate the endpoint signing secret" (`POST /api/v1/app/{app_id}/endpoint/`, `POST /api/v1/app/{app_id}/endpoint/{endpoint_id}/secret/rotate/`)
- "send a message / webhook event" or "resend this message to one endpoint" (`POST /api/v1/app/{app_id}/msg/`, `POST /api/v1/app/{app_id}/msg/{msg_id}/endpoint/{endpoint_id}/resend/`)
- "which delivery attempts failed, and can you replay them" (`GET /api/v1/app/{app_id}/attempt/endpoint/{endpoint_id}/`, `POST /api/v1/app/{app_id}/endpoint/{endpoint_id}/recover/`, `POST /api/v1/app/{app_id}/endpoint/{endpoint_id}/replay-missing/`)
- "register an event type" or "archive an event type" (`POST /api/v1/event-type/`, `DELETE /api/v1/event-type/{event_type_name}/`)
- "give my user a link to the app portal" (`POST /api/v1/auth/app-portal-access/{app_id}/`)
- "is the Svix API up" (`GET /api/v1/health/`)

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-svix.com-1.4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id) and `OPERATIONS` adds parameters and body usage.
2. Call it with `client.call(method, path, { path, query, headers, body })`, for example `client.call("GET", "/api/v1/app/{app_id}/", { path: { app_id: "app_123" } })`.
3. MCP: the tools live in `packages/apisguru-apis-svix.com-1.4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; tool names are `svix_<operationId>`.
4. Base URL: not stated in the OpenAPI document. `SvixClient` defaults to `https://api.svix.com`; pass `baseUrl` to point somewhere else.
5. Authentication: HTTP Bearer (`HTTPBearer`). Pass `token` to the client and it sends `Authorization: Bearer <token>`.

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
