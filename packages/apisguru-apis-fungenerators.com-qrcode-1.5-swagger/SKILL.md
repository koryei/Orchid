---
name: apisguru-apis-fungenerators-com-qrcode-1-5-swagger
description: Call the Fun Generators API API (version 1.5, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-fungenerators.com-qrcode-1.5-swagger. Use when a task mentions Fun Generators API or operations such as GET /qrcode/businesscard, POST /qrcode/decode, GET /qrcode/email.
---

# Fun Generators API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Fun Generators API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-fungenerators.com-qrcode-1.5-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-fungenerators.com-qrcode-1.5-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.fungenerators.com`.
4. Authentication: API key (`X-Fungenerators-Api-Secret`).

## Operations (9)

- `GET /qrcode/business_card`: Get a QR Code image for a business card aka VCARD
- `POST /qrcode/decode`: Decode a QR Code image and return the cotents if successful
- `GET /qrcode/email`: Get a QR Code image for an email
- `GET /qrcode/phone`: Get a QR Code image for a phone number
- `GET /qrcode/raw`: Get a QR Code image for a block of raw data
- `GET /qrcode/skype`: Get a QR Code image for a skype user
- `GET /qrcode/sms`: Get a QR Code image for a Phone number for SMS messaging
- `GET /qrcode/text`: Get a QR Code image for a block of text
- `GET /qrcode/url`: Get a QR Code image for a url

## Verify

Run `bun test` inside `packages/apisguru-apis-fungenerators.com-qrcode-1.5-swagger/`.
