---
name: apisguru-apis-azure-com-cognitiveservices-textanalytics-v3-7fe4e
description: Call the Text Analytics Client API (version v3.0-preview.1, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cognitiveservices-textanalytics-v3.0-preview.1-swagger. Use when a task mentions Text Analytics Client or operations such as EntitiesLinking, EntitiesRecognitionGeneral, EntitiesRecognitionPii.
---

# Text Analytics Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Text Analytics Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cognitiveservices-textanalytics-v3.0-preview.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cognitiveservices-textanalytics-v3.0-preview.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: API key (`apimkey`).

## Operations (6)

- `EntitiesLinking` — `POST /entities/linking`: Linked entities from a well-known knowledge base
- `EntitiesRecognitionGeneral` — `POST /entities/recognition/general`: Named Entity Recognition
- `EntitiesRecognitionPii` — `POST /entities/recognition/pii`: Entities containing personal information
- `KeyPhrases` — `POST /keyPhrases`: Key Phrases
- `Languages` — `POST /languages`: Detect Language
- `Sentiment` — `POST /sentiment`: Sentiment

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cognitiveservices-textanalytics-v3.0-preview.1-swagger/`.
