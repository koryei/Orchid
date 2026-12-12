---
name: apisguru-apis-randommer-io-v1-openapi
description: Call the Randommer API API (version v1, 25 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-randommer.io-v1-openapi. Use when a task mentions Randommer API or operations such as GET /api/Card, GET /api/Card/Types, GET /api/Finance/Countries.
---

# Randommer API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Randommer API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-randommer.io-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-randommer.io-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: none declared in the OpenAPI document.

## Operations (25)

- `GET /api/Card`: Get Card
- `GET /api/Card/Types`: Get available card types
- `GET /api/Finance/Countries`: Get available countries
- `GET /api/Finance/CryptoAddress`: Get crypto address
- `GET /api/Finance/CryptoAddress/Types`: Get available crypto types
- `GET /api/Finance/Iban/{countryCode}`: Get IBAN by countryCode
- `POST /api/Finance/Vat/Validator`
- `GET /api/Misc/Cultures`
- `GET /api/Misc/Random-Address`
- `GET /api/Name`: Get name
- `POST /api/Name/BrandName`: Generate brand name suggestions
- `POST /api/Name/BusinessName`: Get business names for a specific culture
- `GET /api/Name/Cultures`: Get available cultures
- `GET /api/Name/Suggestions`: Get business name suggestions
- `GET /api/Phone/Countries`: Get available countries
- `GET /api/Phone/Generate`: Get bulk telephone numbers for a country
- `GET /api/Phone/IMEI`: Get bulk imeis
- `GET /api/Phone/Validate`: Validate a phone number
- `GET /api/SocialNumber`: Generate a social security number
- `POST /api/SocialNumber`: Validate VAT/identity numbers
- `POST /api/Text/Humanize`: Humanize text
- `GET /api/Text/LoremIpsum`: Generate filler text
- `GET /api/Text/Password`: Generate password
- `POST /api/Text/Review`: Get reviews (max quantity=500)
- `POST /api/Text/Transform`: Transform text

## Verify

Run `bun test` inside `packages/apisguru-apis-randommer.io-v1-openapi/`.
