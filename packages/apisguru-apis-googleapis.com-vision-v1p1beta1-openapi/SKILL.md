---
name: apisguru-apis-googleapis-com-vision-v1p1beta1-openapi
description: Call the Cloud Vision API API (version v1p1beta1, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-vision-v1p1beta1-openapi. Use when a task mentions Cloud Vision API or operations such as vision.files.annotate, vision.files.asyncBatchAnnotate, vision.images.annotate.
---

# Cloud Vision API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Vision API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-vision-v1p1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-vision-v1p1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vision.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (8)

- `vision.files.annotate` — `POST /v1p1beta1/files:annotate`: Service that performs image detection and annotation for a batch of files.
- `vision.files.asyncBatchAnnotate` — `POST /v1p1beta1/files:asyncBatchAnnotate`: Run asynchronous image detection and annotation for a list of generic files, such as PDF files…
- `vision.images.annotate` — `POST /v1p1beta1/images:annotate`: Run image detection and annotation for a batch of images.
- `vision.images.asyncBatchAnnotate` — `POST /v1p1beta1/images:asyncBatchAnnotate`: Run asynchronous image detection and annotation for a list of images.
- `vision.projects.locations.files.annotate` — `POST /v1p1beta1/{parent}/files:annotate`: Service that performs image detection and annotation for a batch of files.
- `vision.projects.locations.files.asyncBatchAnnotate` — `POST /v1p1beta1/{parent}/files:asyncBatchAnnotate`: Run asynchronous image detection and annotation for a list of generic files, such as PDF files…
- `vision.projects.locations.images.annotate` — `POST /v1p1beta1/{parent}/images:annotate`: Run image detection and annotation for a batch of images.
- `vision.projects.locations.images.asyncBatchAnnotate` — `POST /v1p1beta1/{parent}/images:asyncBatchAnnotate`: Run asynchronous image detection and annotation for a list of images.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-vision-v1p1beta1-openapi/`.
