---
name: apisguru-apis-microsoft-com-cognitiveservices-computervisi-767ad
description: Call the Computer Vision Client API (version 2.1, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-microsoft.com-cognitiveservices-computervision-2.1-openapi. Use when a task mentions Computer Vision Client or operations such as AnalyzeImage, GetAreaOfInterest, DescribeImage.
---

# Computer Vision Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Computer Vision Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-microsoft.com-cognitiveservices-computervision-2.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-microsoft.com-cognitiveservices-computervision-2.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://westcentralus.api.cognitive.microsoft.com/vision/v2.1`.
4. Authentication: API key (`apimkey`).

## Operations (9)

- `AnalyzeImage` — `POST /analyze`: This operation extracts a rich set of visual features based on the image content.
- `GetAreaOfInterest` — `POST /areaOfInterest`: This operation returns a bounding box around the most important area of the image.
- `DescribeImage` — `POST /describe`: This operation generates a description of an image in human readable language with complete…
- `DetectObjects` — `POST /detect`: Performs object detection on the specified image.
- `GenerateThumbnail` — `POST /generateThumbnail`: This operation generates a thumbnail image with the user-specified width and height.
- `ListModels` — `GET /models`: This operation returns the list of domain-specific models that are supported by the Computer…
- `AnalyzeImageByDomain` — `POST /models/{model}/analyze`: This operation recognizes content within an image by applying a domain-specific model.
- `RecognizePrintedText` — `POST /ocr`: Optical Character Recognition (OCR) detects text in an image and extracts the recognized…
- `TagImage` — `POST /tag`: This operation generates a list of words, or tags, that are relevant to the content of the…

## Verify

Run `bun test` inside `packages/apisguru-apis-microsoft.com-cognitiveservices-computervision-2.1-openapi/`.
