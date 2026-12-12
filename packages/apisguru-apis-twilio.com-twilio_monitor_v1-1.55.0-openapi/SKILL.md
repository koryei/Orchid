---
name: apisguru-apis-twilio-com-twilio-monitor-v1-1-55-0-openapi
description: Call the Twilio - Monitor API (version 1.55.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twiliomonitorv1-1.55.0-openapi. Use when a task mentions Twilio - Monitor or operations such as ListAlert, FetchAlert, ListEvent.
---

# Twilio - Monitor

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Monitor API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_monitor_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_monitor_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://monitor.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (4)

- `ListAlert` — `GET /v1/Alerts`
- `FetchAlert` — `GET /v1/Alerts/{Sid}`
- `ListEvent` — `GET /v1/Events`: Returns a list of events in the account, sorted by event-date.
- `FetchEvent` — `GET /v1/Events/{Sid}`

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_monitor_v1-1.55.0-openapi/`.
