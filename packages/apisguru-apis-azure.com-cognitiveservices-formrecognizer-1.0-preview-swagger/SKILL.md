---
name: apisguru-apis-azure-com-cognitiveservices-formrecognizer-1-b027b
description: Call the Form Recognizer Client API (version 1.0-preview, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cognitiveservices-formrecognizer-1.0-preview-swagger. Use when a task mentions Form Recognizer Client or operations such as GetCustomModels, GetCustomModel, DeleteCustomModel.
---

# Form Recognizer Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Form Recognizer Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cognitiveservices-formrecognizer-1.0-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cognitiveservices-formrecognizer-1.0-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: API key (`apimkey`).

## Operations (6)

- `GetCustomModels` — `GET /custom/models`: Get Models
- `GetCustomModel` — `GET /custom/models/{id}`: Get Model
- `DeleteCustomModel` — `DELETE /custom/models/{id}`: Delete Model
- `AnalyzeWithCustomModel` — `POST /custom/models/{id}/analyze`: Analyze Form
- `GetExtractedKeys` — `GET /custom/models/{id}/keys`: Get Keys
- `TrainCustomModel` — `POST /custom/train`: Train Model

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cognitiveservices-formrecognizer-1.0-preview-swagger/`.
