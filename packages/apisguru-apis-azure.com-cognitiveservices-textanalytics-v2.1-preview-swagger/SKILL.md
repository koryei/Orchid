---
name: apisguru-apis-azure-com-cognitiveservices-textanalytics-v2-bd51f
description: Call the Text Analytics Client API (version v2.1-preview, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cognitiveservices-textanalytics-v2.1-preview-swagger. Use when a task mentions Text Analytics Client or operations such as Entities, Key Phrases, Detect Language.
---

# Text Analytics Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Text Analytics Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cognitiveservices-textanalytics-v2.1-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cognitiveservices-textanalytics-v2.1-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: API key (`apimkey`).

## Operations (4)

- `Entities` — `POST /entities`: The API returns a list of recognized entities in a given document.
- `Key Phrases` — `POST /keyPhrases`: The API returns a list of strings denoting the key talking points in the input text.
- `Detect Language` — `POST /languages`: The API returns the detected language and a numeric score between 0 and 1.
- `Sentiment` — `POST /sentiment`: The API returns a numeric score between 0 and 1.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cognitiveservices-textanalytics-v2.1-preview-swagger/`.
