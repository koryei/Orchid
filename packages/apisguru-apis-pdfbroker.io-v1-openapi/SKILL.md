---
name: apisguru-apis-pdfbroker-io-v1-openapi
description: Call the PdfBroker.io API API (version v1, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-pdfbroker.io-v1-openapi. Use when a task mentions PdfBroker.io API or operations such as GET /api/pdf, POST /api/pdf/pdfconcat, POST /api/pdf/pdftoimage.
---

# PdfBroker.io API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PdfBroker.io API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-pdfbroker.io-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-pdfbroker.io-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: OAuth 2.0 (`OAuth2`).

## Operations (7)

- `GET /api/pdf`: Basic method to verify api is up and running
- `POST /api/pdf/pdfconcat`: Concatenate multiple pdf files into single pdf file..
- `POST /api/pdf/pdftoimage`: Generate an image of to provided pdf file
- `POST /api/pdf/pdfwritestring`: Write text on a page in a pdf document.
- `POST /api/pdf/wkhtmltopdf`: Generate pdf file from url using the excellent tool wkhtmltopdf.
- `POST /api/pdf/xslfo`: Create pdf-file from complete XSL-FO document.
- `POST /api/pdf/xslfowithtransform`: Create pdf-file from transforming xml document with Xsl-Fo transform document.

## Verify

Run `bun test` inside `packages/apisguru-apis-pdfbroker.io-v1-openapi/`.
