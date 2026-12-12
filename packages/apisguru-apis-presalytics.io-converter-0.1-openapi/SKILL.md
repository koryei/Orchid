---
name: apisguru-apis-presalytics-io-converter-0-1-openapi
description: Call the Doc Converter API (version 0.1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-presalytics.io-converter-0.1-openapi. Use when a task mentions Doc Converter or operations such as svgconvert.
---

# Doc Converter

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Doc Converter API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-presalytics.io-converter-0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-presalytics.io-converter-0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.presalytics.io/doc-converter/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `svgconvert` — `POST /svgconvert`: converts pptx file to svg image

## Verify

Run `bun test` inside `packages/apisguru-apis-presalytics.io-converter-0.1-openapi/`.
