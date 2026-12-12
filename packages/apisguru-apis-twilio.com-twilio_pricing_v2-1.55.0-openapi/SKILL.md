---
name: apisguru-apis-twilio-com-twilio-pricing-v2-1-55-0-openapi
description: Call the Twilio - Pricing API (version 1.55.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twiliopricingv2-1.55.0-openapi. Use when a task mentions Twilio - Pricing or operations such as ListTrunkingCountry, FetchTrunkingCountry, FetchTrunkingNumber.
---

# Twilio - Pricing

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Pricing API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_pricing_v2-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_pricing_v2-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://pricing.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (6)

- `ListTrunkingCountry` — `GET /v2/Trunking/Countries`
- `FetchTrunkingCountry` — `GET /v2/Trunking/Countries/{IsoCountry}`: Fetch a specific Country.
- `FetchTrunkingNumber` — `GET /v2/Trunking/Numbers/{DestinationNumber}`: Fetch pricing information for a specific destination and, optionally, origination phone number.
- `ListVoiceCountry` — `GET /v2/Voice/Countries`
- `FetchVoiceCountry` — `GET /v2/Voice/Countries/{IsoCountry}`: Fetch a specific Country.
- `FetchVoiceNumber` — `GET /v2/Voice/Numbers/{DestinationNumber}`: Fetch pricing information for a specific destination and, optionally, origination phone number.

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_pricing_v2-1.55.0-openapi/`.
