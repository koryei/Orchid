---
name: apisguru-apis-azure-com-cognitiveservices-luis-runtime-2-0-35d5b
description: Call the LUIS Runtime Client API (version 2.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cognitiveservices-luis-runtime-2.0-swagger. Use when a task mentions LUIS Runtime Client or operations such as PredictionResolve2, PredictionResolve.
---

# LUIS Runtime Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the LUIS Runtime Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cognitiveservices-luis-runtime-2.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cognitiveservices-luis-runtime-2.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: API key (`apiKeyHeader`).

## Operations (2)

- `PredictionResolve2` — `GET /apps/{appId}`: Gets predictions for a given utterance, in the form of intents and entities.
- `PredictionResolve` — `POST /apps/{appId}`: Gets predictions for a given utterance, in the form of intents and entities.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cognitiveservices-luis-runtime-2.0-swagger/`.
