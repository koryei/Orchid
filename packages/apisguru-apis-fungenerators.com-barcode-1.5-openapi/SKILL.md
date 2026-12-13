---
name: apisguru-apis-fungenerators-com-barcode-1-5-openapi
description: Call the Barcode API API (version 1.5, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-fungenerators.com-barcode-1.5-openapi. Use when a task mentions Barcode API or operations such as POST /barcode/decode, GET /barcode/decode/types, GET /barcode/encode.
---

# Barcode API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Barcode API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-fungenerators.com-barcode-1.5-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-fungenerators.com-barcode-1.5-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.fungenerators.com`.
4. Authentication: API key (`X-Fungenerators-Api-Secret`).

## Operations (4)

- `POST /barcode/decode`: Decode a Barcode image and return the cotents if successful
- `GET /barcode/decode/types`: Get the supported barcode types for the decoding process.
- `GET /barcode/encode`: Get a Bar Code image for the given barcode number
- `GET /barcode/encode/types`: Get the supported barcode types for encoding / image generation.

## Verify

Run `bun test` inside `packages/apisguru-apis-fungenerators.com-barcode-1.5-openapi/`.
