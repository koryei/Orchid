---
name: apisguru-apis-azure-com-cognitiveservices-formrecognizer-2-919c4
description: Call the Form Recognizer Client API (version 2.0-preview, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cognitiveservices-formrecognizer-2.0-preview-swagger. Use when a task mentions Form Recognizer Client or operations such as GetCustomModels, TrainCustomModelAsync, GetCustomModel.
---

# Form Recognizer Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Form Recognizer Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cognitiveservices-formrecognizer-2.0-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cognitiveservices-formrecognizer-2.0-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: API key (`apimkey`).

## Operations (10)

- `GetCustomModels` — `GET /custom/models`: List Custom Models
- `TrainCustomModelAsync` — `POST /custom/models`: Train Custom Model
- `GetCustomModel` — `GET /custom/models/{modelId}`: Get Custom Model
- `DeleteCustomModel` — `DELETE /custom/models/{modelId}`: Delete Custom Model
- `AnalyzeWithCustomModel` — `POST /custom/models/{modelId}/analyze`: Analyze Form
- `GetAnalyzeFormResult` — `GET /custom/models/{modelId}/analyzeResults/{resultId}`: Get Analyze Form Result
- `AnalyzeLayoutAsync` — `POST /layout/analyze`: Analyze Layout
- `GetAnalyzeLayoutResult` — `GET /layout/analyzeResults/{resultId}`: Get Analyze Layout Result
- `AnalyzeReceiptAsync` — `POST /prebuilt/receipt/analyze`: Analyze Receipt
- `GetAnalyzeReceiptResult` — `GET /prebuilt/receipt/analyzeResults/{resultId}`: Get Analyze Receipt Result

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cognitiveservices-formrecognizer-2.0-preview-swagger/`.
