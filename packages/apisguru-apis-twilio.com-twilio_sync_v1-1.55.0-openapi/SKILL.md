---
name: apisguru-apis-twilio-com-twilio-sync-v1-1-55-0-openapi
description: Call the Twilio - Sync API (version 1.55.0, 48 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twiliosyncv1-1.55.0-openapi. Use when a task mentions Twilio - Sync or operations such as ListService, CreateService, ListDocument.
---

# Twilio - Sync

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Sync API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_sync_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_sync_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://sync.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (25 of 48 shown)

- `ListService` — `GET /v1/Services`
- `CreateService` — `POST /v1/Services`
- `ListDocument` — `GET /v1/Services/{ServiceSid}/Documents`
- `CreateDocument` — `POST /v1/Services/{ServiceSid}/Documents`
- `ListDocumentPermission` — `GET /v1/Services/{ServiceSid}/Documents/{DocumentSid}/Permissions`: Retrieve a list of all Permissions applying to a Sync Document.
- `FetchDocumentPermission` — `GET /v1/Services/{ServiceSid}/Documents/{DocumentSid}/Permissions/{Identity}`: Fetch a specific Sync Document Permission.
- `UpdateDocumentPermission` — `POST /v1/Services/{ServiceSid}/Documents/{DocumentSid}/Permissions/{Identity}`: Update an identity's access to a specific Sync Document.
- `DeleteDocumentPermission` — `DELETE /v1/Services/{ServiceSid}/Documents/{DocumentSid}/Permissions/{Identity}`: Delete a specific Sync Document Permission.
- `FetchDocument` — `GET /v1/Services/{ServiceSid}/Documents/{Sid}`
- `UpdateDocument` — `POST /v1/Services/{ServiceSid}/Documents/{Sid}`
- `DeleteDocument` — `DELETE /v1/Services/{ServiceSid}/Documents/{Sid}`
- `ListSyncList` — `GET /v1/Services/{ServiceSid}/Lists`
- `CreateSyncList` — `POST /v1/Services/{ServiceSid}/Lists`
- `ListSyncListItem` — `GET /v1/Services/{ServiceSid}/Lists/{ListSid}/Items`
- `CreateSyncListItem` — `POST /v1/Services/{ServiceSid}/Lists/{ListSid}/Items`
- `FetchSyncListItem` — `GET /v1/Services/{ServiceSid}/Lists/{ListSid}/Items/{Index}`
- `UpdateSyncListItem` — `POST /v1/Services/{ServiceSid}/Lists/{ListSid}/Items/{Index}`
- `DeleteSyncListItem` — `DELETE /v1/Services/{ServiceSid}/Lists/{ListSid}/Items/{Index}`
- `ListSyncListPermission` — `GET /v1/Services/{ServiceSid}/Lists/{ListSid}/Permissions`: Retrieve a list of all Permissions applying to a Sync List.
- `FetchSyncListPermission` — `GET /v1/Services/{ServiceSid}/Lists/{ListSid}/Permissions/{Identity}`: Fetch a specific Sync List Permission.
- `UpdateSyncListPermission` — `POST /v1/Services/{ServiceSid}/Lists/{ListSid}/Permissions/{Identity}`: Update an identity's access to a specific Sync List.
- `DeleteSyncListPermission` — `DELETE /v1/Services/{ServiceSid}/Lists/{ListSid}/Permissions/{Identity}`: Delete a specific Sync List Permission.
- `FetchSyncList` — `GET /v1/Services/{ServiceSid}/Lists/{Sid}`
- `UpdateSyncList` — `POST /v1/Services/{ServiceSid}/Lists/{Sid}`
- `DeleteSyncList` — `DELETE /v1/Services/{ServiceSid}/Lists/{Sid}`

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_sync_v1-1.55.0-openapi/`.
