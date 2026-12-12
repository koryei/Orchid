---
name: apisguru-apis-microsoft-com-cognitiveservices-ocr-2-0-openapi
description: Call the Computer Vision Client API (version 2.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-microsoft.com-cognitiveservices-ocr-2.0-openapi. Use when a task mentions Computer Vision Client or operations such as BatchReadFile, GetReadOperationResult, RecognizeText.
---

# Computer Vision Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Computer Vision Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-microsoft.com-cognitiveservices-ocr-2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-microsoft.com-cognitiveservices-ocr-2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://westcentralus.api.cognitive.microsoft.com/vision/v2.0`.
4. Authentication: API key (`apimkey`).

## Operations (4)

- `BatchReadFile` — `POST /read/core/asyncBatchAnalyze`: Use this interface to get the result of a Read operation, employing the state-of-the-art Optical…
- `GetReadOperationResult` — `GET /read/operations/{operationId}`: This interface is used for getting OCR results of Read operation.
- `RecognizeText` — `POST /recognizeText`: Recognize Text operation.
- `GetTextOperationResult` — `GET /textOperations/{operationId}`: This interface is used for getting text operation result.

## Verify

Run `bun test` inside `packages/apisguru-apis-microsoft.com-cognitiveservices-ocr-2.0-openapi/`.
