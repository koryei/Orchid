---
name: apisguru-apis-microsoft-com-cognitiveservices-prediction-2-a204d
description: Call the Custom Vision Prediction Client API (version 2.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-microsoft.com-cognitiveservices-prediction-2.0-openapi. Use when a task mentions Custom Vision Prediction Client or operations such as PredictImage, PredictImageWithNoStore, PredictImageUrl.
---

# Custom Vision Prediction Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Custom Vision Prediction Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-microsoft.com-cognitiveservices-prediction-2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-microsoft.com-cognitiveservices-prediction-2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://southcentralus.api.cognitive.microsoft.com/customvision/v2.0/Prediction`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `PredictImage` — `POST /{projectId}/image`: Predict an image and saves the result
- `PredictImageWithNoStore` — `POST /{projectId}/image/nostore`: Predict an image without saving the result
- `PredictImageUrl` — `POST /{projectId}/url`: Predict an image url and saves the result
- `PredictImageUrlWithNoStore` — `POST /{projectId}/url/nostore`: Predict an image url without saving the result

## Verify

Run `bun test` inside `packages/apisguru-apis-microsoft.com-cognitiveservices-prediction-2.0-openapi/`.
