---
name: apisguru-apis-azure-com-cognitiveservices-inkrecognizer-1-efdd6
description: Call the Ink Recognizer Client API (version 1.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cognitiveservices-inkrecognizer-1.0-swagger. Use when a task mentions Ink Recognizer Client or operations such as InkRecognizerRecognize.
---

# Ink Recognizer Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Ink Recognizer Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cognitiveservices-inkrecognizer-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cognitiveservices-inkrecognizer-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: API key (`apimkey`).

## Operations (1)

- `InkRecognizerRecognize` — `PUT /recognize`: Ink Recognition operation is used to perform ink layout and recognition of written words and shapes.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cognitiveservices-inkrecognizer-1.0-swagger/`.
