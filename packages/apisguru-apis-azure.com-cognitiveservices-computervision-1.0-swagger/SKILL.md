---
name: apisguru-apis-azure-com-cognitiveservices-computervision-1-416d5
description: Call the Computer Vision API (version 1.0, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cognitiveservices-computervision-1.0-swagger. Use when a task mentions Computer Vision or operations such as AnalyzeImage, DescribeImage, GenerateThumbnail.
---

# Computer Vision

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Computer Vision API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cognitiveservices-computervision-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cognitiveservices-computervision-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local/vision/v1.0`.
4. Authentication: API key (`apimkey`).

## Operations (9)

- `AnalyzeImage` — `POST /analyze`: This operation extracts a rich set of visual features based on the image content.
- `DescribeImage` — `POST /describe`: This operation generates a description of an image in human readable language with complete…
- `GenerateThumbnail` — `POST /generateThumbnail`: This operation generates a thumbnail image with the user-specified width and height.
- `ListModels` — `GET /models`: This operation returns the list of domain-specific models that are supported by the Computer…
- `AnalyzeImageByDomain` — `POST /models/{model}/analyze`: This operation recognizes content within an image by applying a domain-specific model.
- `RecognizePrintedText` — `POST /ocr`: Optical Character Recognition (OCR) detects printed text in an image and extracts the recognized…
- `RecognizeText` — `POST /recognizeText`: Recognize Text operation.
- `TagImage` — `POST /tag`: This operation generates a list of words, or tags, that are relevant to the content of the…
- `GetTextOperationResult` — `GET /textOperations/{operationId}`: This interface is used for getting text operation result.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cognitiveservices-computervision-1.0-swagger/`.
