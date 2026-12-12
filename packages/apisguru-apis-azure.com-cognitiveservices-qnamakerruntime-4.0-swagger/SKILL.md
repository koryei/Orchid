---
name: apisguru-apis-azure-com-cognitiveservices-qnamakerruntime-922e4
description: Call the QnAMaker Runtime Client API (version 4.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cognitiveservices-qnamakerruntime-4.0-swagger. Use when a task mentions QnAMaker Runtime Client or operations such as RuntimeGenerateAnswer, RuntimeTrain.
---

# QnAMaker Runtime Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the QnAMaker Runtime Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cognitiveservices-qnamakerruntime-4.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cognitiveservices-qnamakerruntime-4.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: API key (`authkey`).

## Operations (2)

- `RuntimeGenerateAnswer` — `POST /knowledgebases/{kbId}/generateAnswer`: GenerateAnswer call to query the knowledgebase.
- `RuntimeTrain` — `POST /knowledgebases/{kbId}/train`: Train call to add suggestions to the knowledgebase.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cognitiveservices-qnamakerruntime-4.0-swagger/`.
