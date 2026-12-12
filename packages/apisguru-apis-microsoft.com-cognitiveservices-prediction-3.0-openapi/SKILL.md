---
name: apisguru-apis-microsoft-com-cognitiveservices-prediction-3-68a24
description: Call the Custom Vision Prediction Client API (version 3.0, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-microsoft.com-cognitiveservices-prediction-3.0-openapi. Use when a task mentions Custom Vision Prediction Client or operations such as ClassifyImage, ClassifyImageWithNoStore, ClassifyImageUrl.
---

# Custom Vision Prediction Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Custom Vision Prediction Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-microsoft.com-cognitiveservices-prediction-3.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-microsoft.com-cognitiveservices-prediction-3.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://southcentralus.api.cognitive.microsoft.com/customvision/v3.0/prediction`.
4. Authentication: API key (`apimkey`).

## Operations (8)

- `ClassifyImage` — `POST /{projectId}/classify/iterations/{publishedName}/image`: Classify an image and saves the result.
- `ClassifyImageWithNoStore` — `POST /{projectId}/classify/iterations/{publishedName}/image/nostore`: Classify an image without saving the result.
- `ClassifyImageUrl` — `POST /{projectId}/classify/iterations/{publishedName}/url`: Classify an image url and saves the result.
- `ClassifyImageUrlWithNoStore` — `POST /{projectId}/classify/iterations/{publishedName}/url/nostore`: Classify an image url without saving the result.
- `DetectImage` — `POST /{projectId}/detect/iterations/{publishedName}/image`: Detect objects in an image and saves the result.
- `DetectImageWithNoStore` — `POST /{projectId}/detect/iterations/{publishedName}/image/nostore`: Detect objects in an image without saving the result.
- `DetectImageUrl` — `POST /{projectId}/detect/iterations/{publishedName}/url`: Detect objects in an image url and saves the result.
- `DetectImageUrlWithNoStore` — `POST /{projectId}/detect/iterations/{publishedName}/url/nostore`: Detect objects in an image url without saving the result.

## Verify

Run `bun test` inside `packages/apisguru-apis-microsoft.com-cognitiveservices-prediction-3.0-openapi/`.
