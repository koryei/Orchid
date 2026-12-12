---
name: apisguru-apis-twilio-com-twilio-wireless-v1-1-55-0-openapi
description: Call the Twilio - Wireless API (version 1.55.0, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twiliowirelessv1-1.55.0-openapi. Use when a task mentions Twilio - Wireless or operations such as ListCommand, CreateCommand, FetchCommand.
---

# Twilio - Wireless

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Wireless API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_wireless_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_wireless_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://wireless.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (16)

- `ListCommand` — `GET /v1/Commands`: Retrieve a list of Commands from your account.
- `CreateCommand` — `POST /v1/Commands`: Send a Command to a Sim.
- `FetchCommand` — `GET /v1/Commands/{Sid}`: Fetch a Command instance from your account.
- `DeleteCommand` — `DELETE /v1/Commands/{Sid}`: Delete a Command instance from your account.
- `ListRatePlan` — `GET /v1/RatePlans`
- `CreateRatePlan` — `POST /v1/RatePlans`
- `FetchRatePlan` — `GET /v1/RatePlans/{Sid}`
- `UpdateRatePlan` — `POST /v1/RatePlans/{Sid}`
- `DeleteRatePlan` — `DELETE /v1/RatePlans/{Sid}`
- `ListSim` — `GET /v1/Sims`: Retrieve a list of Sim resources on your Account.
- `FetchSim` — `GET /v1/Sims/{Sid}`: Fetch a Sim resource on your Account.
- `UpdateSim` — `POST /v1/Sims/{Sid}`: Updates the given properties of a Sim resource on your Account.
- `DeleteSim` — `DELETE /v1/Sims/{Sid}`: Delete a Sim resource on your Account.
- `ListDataSession` — `GET /v1/Sims/{SimSid}/DataSessions`
- `ListUsageRecord` — `GET /v1/Sims/{SimSid}/UsageRecords`
- `ListAccountUsageRecord` — `GET /v1/UsageRecords`

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_wireless_v1-1.55.0-openapi/`.
