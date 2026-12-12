---
name: apisguru-apis-twilio-com-twilio-numbers-v1-1-55-0-openapi
description: Call the Twilio - Numbers API (version 1.55.0, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twilionumbersv1-1.55.0-openapi. Use when a task mentions Twilio - Numbers or operations such as FetchBulkEligibility, FetchPortingPortInFetch, CreatePortingBulkPortability.
---

# Twilio - Numbers

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Numbers API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_numbers_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_numbers_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://numbers.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (5)

- `FetchBulkEligibility` — `GET /v1/HostedNumber/Eligibility/Bulk/{RequestId}`: Fetch an eligibility bulk check that you requested to host in Twilio.
- `FetchPortingPortInFetch` — `GET /v1/Porting/PortIn/{PortInRequestSid}`: Fetch a port in request by SID
- `CreatePortingBulkPortability` — `POST /v1/Porting/Portability`: Allows to check if a list of phone numbers can be ported to Twilio or not.
- `FetchPortingPortability` — `GET /v1/Porting/Portability/PhoneNumber/{PhoneNumber}`: Allows to check if a single phone number can be ported to Twilio or not.
- `FetchPortingBulkPortability` — `GET /v1/Porting/Portability/{Sid}`: Fetch a previous portability check.

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_numbers_v1-1.55.0-openapi/`.
