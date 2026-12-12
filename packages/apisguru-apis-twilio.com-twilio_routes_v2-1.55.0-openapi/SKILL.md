---
name: apisguru-apis-twilio-com-twilio-routes-v2-1-55-0-openapi
description: Call the Twilio - Routes API (version 1.55.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twilioroutesv2-1.55.0-openapi. Use when a task mentions Twilio - Routes or operations such as FetchPhoneNumber, UpdatePhoneNumber, FetchSipDomain.
---

# Twilio - Routes

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Routes API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_routes_v2-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_routes_v2-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://routes.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (6)

- `FetchPhoneNumber` — `GET /v2/PhoneNumbers/{PhoneNumber}`: Fetch the Inbound Processing Region assigned to a phone number.
- `UpdatePhoneNumber` — `POST /v2/PhoneNumbers/{PhoneNumber}`: Assign an Inbound Processing Region to a phone number.
- `FetchSipDomain` — `GET /v2/SipDomains/{SipDomain}`
- `UpdateSipDomain` — `POST /v2/SipDomains/{SipDomain}`
- `FetchTrunks` — `GET /v2/Trunks/{SipTrunkDomain}`: Fetch the Inbound Processing Region assigned to a SIP Trunk.
- `UpdateTrunks` — `POST /v2/Trunks/{SipTrunkDomain}`: Assign an Inbound Processing Region to a SIP Trunk

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_routes_v2-1.55.0-openapi/`.
