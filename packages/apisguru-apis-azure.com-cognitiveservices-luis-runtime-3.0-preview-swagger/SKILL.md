---
name: apisguru-apis-azure-com-cognitiveservices-luis-runtime-3-0-ddbe5
description: Call the LUIS Runtime Client API (version 3.0-preview, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cognitiveservices-luis-runtime-3.0-preview-swagger. Use when a task mentions LUIS Runtime Client or operations such as PredictionGetSlotPredictionGET, PredictionGetSlotPrediction, PredictionGetVersionPredictionGET.
---

# LUIS Runtime Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the LUIS Runtime Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cognitiveservices-luis-runtime-3.0-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cognitiveservices-luis-runtime-3.0-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: API key (`apiKeyHeader`).

## Operations (4)

- `PredictionGetSlotPredictionGET` — `GET /apps/{appId}/slots/{slotName}/predict`: Gets the predictions for an application slot.
- `PredictionGetSlotPrediction` — `POST /apps/{appId}/slots/{slotName}/predict`: Gets the predictions for an application slot.
- `PredictionGetVersionPredictionGET` — `GET /apps/{appId}/versions/{versionId}/predict`: Gets the predictions for an application version.
- `PredictionGetVersionPrediction` — `POST /apps/{appId}/versions/{versionId}/predict`: Gets the predictions for an application version.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cognitiveservices-luis-runtime-3.0-preview-swagger/`.
