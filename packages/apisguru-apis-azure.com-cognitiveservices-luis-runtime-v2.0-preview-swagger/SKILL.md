---
name: apisguru-apis-azure-com-cognitiveservices-luis-runtime-v2-66e82
description: Call the Language Understanding Intelligent Service (LUIS) Endpoint API for running predictions and extracting user intentions… API (version v2.0 preview, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cognitiveservices-luis-runtime-v2.0-preview-swagger. Use when a task mentions Language Understanding Intelligent Service (LUIS) Endpoint API for running predictions and extracting user intentions… or operations such as PredictionResolve2, PredictionResolve.
---

# Language Understanding Intelligent Service (LUIS) Endpoint API for running predictions and extracting user intentions…

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Language Understanding Intelligent Service (LUIS) Endpoint API for running predictions and extracting user intentions… API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cognitiveservices-luis-runtime-v2.0-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cognitiveservices-luis-runtime-v2.0-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local/luis/v2.0/apps`.
4. Authentication: API key (`apiKeyHeader`).

## Operations (2)

- `PredictionResolve2` — `GET /{appId}`: Gets predictions for a given utterance, in the form of intents and entities.
- `PredictionResolve` — `POST /{appId}`: Gets predictions for a given utterance, in the form of intents and entities.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cognitiveservices-luis-runtime-v2.0-preview-swagger/`.
