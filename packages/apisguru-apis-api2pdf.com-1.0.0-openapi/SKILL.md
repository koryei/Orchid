---
name: apisguru-apis-api2pdf-com-1-0-0-openapi
description: Call the Api2Pdf - PDF Generation, Powered by AWS Lambda API (version 1.0.0, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-api2pdf.com-1.0.0-openapi. Use when a task mentions Api2Pdf - PDF Generation, Powered by AWS Lambda or operations such as chromeFromHtmlPost, chromeFromUrlGET, chromeFromUrlPost.
---

# Api2Pdf - PDF Generation, Powered by AWS Lambda

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Api2Pdf - PDF Generation, Powered by AWS Lambda API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-api2pdf.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-api2pdf.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://v2018.api2pdf.com`.
4. Authentication: API key (`HeaderApiKey`), API key (`QueryApiKey`).

## Operations (9)

- `chromeFromHtmlPost` — `POST /chrome/html`: Convert raw HTML to PDF
- `chromeFromUrlGET` — `GET /chrome/url`: Convert URL to PDF
- `chromeFromUrlPost` — `POST /chrome/url`: Convert URL to PDF
- `libreConvertPost` — `POST /libreoffice/convert`: Convert office document or image to PDF
- `mergePost` — `POST /merge`: Merge multiple PDFs together
- `wkhtmltopdfFromHtmlPost` — `POST /wkhtmltopdf/html`: Convert raw HTML to PDF
- `wkhtmltopdfFromUrlGET` — `GET /wkhtmltopdf/url`: Convert URL to PDF
- `wkhtmltopdfFromUrlPost` — `POST /wkhtmltopdf/url`: Convert URL to PDF
- `zebraGET` — `GET /zebra`: Generate bar codes and QR codes with ZXING.

## Verify

Run `bun test` inside `packages/apisguru-apis-api2pdf.com-1.0.0-openapi/`.
