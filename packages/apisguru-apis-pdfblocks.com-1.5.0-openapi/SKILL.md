---
name: apisguru-apis-pdfblocks-com-1-5-0-openapi
description: Call the PDF Blocks API API (version 1.5.0, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-pdfblocks.com-1.5.0-openapi. Use when a task mentions PDF Blocks API or operations such as addPasswordV1, addRestrictionsV1, addImageWatermarkV1.
---

# PDF Blocks API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PDF Blocks API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-pdfblocks.com-1.5.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-pdfblocks.com-1.5.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.pdfblocks.com`.
4. Authentication: API key (`apiKey`).

## Operations (12)

- `addPasswordV1` — `POST /v1/add_password`: Add a password to a PDF
- `addRestrictionsV1` — `POST /v1/add_restrictions`: Add restrictions to a PDF
- `addImageWatermarkV1` — `POST /v1/add_watermark/image`: Add an image watermark to a PDF
- `addTextWatermarkV1` — `POST /v1/add_watermark/text`: Add a text watermark to a PDF
- `extractPagesV1` — `POST /v1/extract_pages`: Extract pages from a PDF
- `mergeDocumentsV1` — `POST /v1/merge_documents`: Merge PDF documents
- `removePagesV1` — `POST /v1/remove_pages`: Remove pages from a PDF
- `removePasswordV1` — `POST /v1/remove_password`: Remove the password from a PDF
- `removeRestrictionsV1` — `POST /v1/remove_restrictions`: Remove the restrictions from a PDF
- `removeSignaturesV1` — `POST /v1/remove_signatures`: Remove the signatures from a PDF
- `reversePagesV1` — `POST /v1/reverse_pages`: Reverse the pages of a PDF
- `rotatePagesV1` — `POST /v1/rotate_pages`: Rotate pages in a PDF

## Verify

Run `bun test` inside `packages/apisguru-apis-pdfblocks.com-1.5.0-openapi/`.
