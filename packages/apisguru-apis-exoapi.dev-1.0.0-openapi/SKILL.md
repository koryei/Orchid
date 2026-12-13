---
name: apisguru-apis-exoapi-dev-1-0-0-openapi
description: Call the ExoAPI API (version 1.0.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-exoapi.dev-1.0.0-openapi. Use when a task mentions ExoAPI or operations such as barcode-generator-post, html-renderer-post, reverse-geocoding-get.
---

# ExoAPI

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ExoAPI API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-exoapi.dev-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-exoapi.dev-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.exoapi.dev`.
4. Authentication: HTTP Bearer (`bearerAuth`).

## Operations (4)

- `barcode-generator-post` — `POST /barcode-generator`: Generate high quality QR code & barcode images in a matter of seconds
- `html-renderer-post` — `POST /html-renderer`: Generate high-quality PDF documents or images from HTML
- `reverse-geocoding-get` — `GET /reverse-geocoding`: Quickly convert GPS coordinates to human-readable addresses
- `unit-converter-get` — `GET /unit-converter`: Quickly convert between all different kinds of measurement units

## Verify

Run `bun test` inside `packages/apisguru-apis-exoapi.dev-1.0.0-openapi/`.
