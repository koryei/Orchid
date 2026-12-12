---
name: apisguru-apis-openalpr-com-3-0-1-swagger
description: Call the OpenALPR CarCheck API API (version 3.0.1, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-openalpr.com-3.0.1-swagger. Use when a task mentions OpenALPR CarCheck API or operations such as getConfig, recognizeFile, recognizeBytes.
---

# OpenALPR CarCheck API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the OpenALPR CarCheck API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-openalpr.com-3.0.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-openalpr.com-3.0.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.openalpr.com/v3`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `getConfig` — `GET /config`: Get a list of available results for plate and vehicle recognition
- `recognizeFile` — `POST /recognize`: Send an image for OpenALPR to analyze and provide metadata back The image is sent as a file using…
- `recognizeBytes` — `POST /recognize_bytes`: Send an image for OpenALPR to analyze and provide metadata back The image is sent as base64…
- `recognizeUrl` — `POST /recognize_url`: Send an image for OpenALPR to analyze and provide metadata back The image is sent as a URL.

## Verify

Run `bun test` inside `packages/apisguru-apis-openalpr.com-3.0.1-swagger/`.
