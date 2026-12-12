---
name: apisguru-apis-twilio-com-twilio-notify-v1-1-55-0-openapi
description: Call the Twilio - Notify API (version 1.55.0, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twilionotifyv1-1.55.0-openapi. Use when a task mentions Twilio - Notify or operations such as ListCredential, CreateCredential, FetchCredential.
---

# Twilio - Notify

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Notify API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_notify_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_notify_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://notify.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (15)

- `ListCredential` — `GET /v1/Credentials`
- `CreateCredential` — `POST /v1/Credentials`
- `FetchCredential` — `GET /v1/Credentials/{Sid}`
- `UpdateCredential` — `POST /v1/Credentials/{Sid}`
- `DeleteCredential` — `DELETE /v1/Credentials/{Sid}`
- `ListService` — `GET /v1/Services`
- `CreateService` — `POST /v1/Services`
- `ListBinding` — `GET /v1/Services/{ServiceSid}/Bindings`
- `CreateBinding` — `POST /v1/Services/{ServiceSid}/Bindings`
- `FetchBinding` — `GET /v1/Services/{ServiceSid}/Bindings/{Sid}`
- `DeleteBinding` — `DELETE /v1/Services/{ServiceSid}/Bindings/{Sid}`
- `CreateNotification` — `POST /v1/Services/{ServiceSid}/Notifications`
- `FetchService` — `GET /v1/Services/{Sid}`
- `UpdateService` — `POST /v1/Services/{Sid}`
- `DeleteService` — `DELETE /v1/Services/{Sid}`

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_notify_v1-1.55.0-openapi/`.
