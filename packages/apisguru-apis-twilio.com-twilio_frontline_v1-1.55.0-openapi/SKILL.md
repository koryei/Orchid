---
name: apisguru-apis-twilio-com-twilio-frontline-v1-1-55-0-openapi
description: Call the Twilio - Frontline API (version 1.55.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twiliofrontlinev1-1.55.0-openapi. Use when a task mentions Twilio - Frontline or operations such as FetchUser, UpdateUser.
---

# Twilio - Frontline

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Frontline API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_frontline_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_frontline_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://frontline-api.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (2)

- `FetchUser` — `GET /v1/Users/{Sid}`: Fetch a frontline user
- `UpdateUser` — `POST /v1/Users/{Sid}`: Update an existing frontline user

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_frontline_v1-1.55.0-openapi/`.
