---
name: apisguru-apis-twilio-com-twilio-pricing-v1-1-55-0-openapi
description: Call the Twilio - Pricing API (version 1.55.0, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twiliopricingv1-1.55.0-openapi. Use when a task mentions Twilio - Pricing or operations such as ListMessagingCountry, FetchMessagingCountry, ListPhoneNumberCountry.
---

# Twilio - Pricing

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Pricing API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_pricing_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_pricing_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://pricing.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (7)

- `ListMessagingCountry` — `GET /v1/Messaging/Countries`
- `FetchMessagingCountry` — `GET /v1/Messaging/Countries/{IsoCountry}`
- `ListPhoneNumberCountry` — `GET /v1/PhoneNumbers/Countries`
- `FetchPhoneNumberCountry` — `GET /v1/PhoneNumbers/Countries/{IsoCountry}`
- `ListVoiceCountry` — `GET /v1/Voice/Countries`
- `FetchVoiceCountry` — `GET /v1/Voice/Countries/{IsoCountry}`
- `FetchVoiceNumber` — `GET /v1/Voice/Numbers/{Number}`

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_pricing_v1-1.55.0-openapi/`.
