---
name: apisguru-apis-va-gov-benefits-1-0-0-openapi
description: Call the Benefits Intake API (version 1.0.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-va.gov-benefits-1.0.0-openapi. Use when a task mentions Benefits Intake or operations such as putBenefitsDocumentUpload, postBenefitsDocumentUpload, getBenefitsDocumentUploadStatusReport.
---

# Benefits Intake

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Benefits Intake API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-va.gov-benefits-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-va.gov-benefits-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://sandbox-api.va.gov/services/vbadocuments/{version}`.
4. Authentication: API key (`apikey`).

## Operations (6)

- `putBenefitsDocumentUpload` — `PUT /path`: Accepts document upload.
- `postBenefitsDocumentUpload` — `POST /uploads`: Get a location for subsequent document upload PUT request
- `getBenefitsDocumentUploadStatusReport` — `POST /uploads/report`: Get a bulk status report for a list of previous uploads
- `postBenefitsDocumentUploadValidateDocument` — `POST /uploads/validate_document`: Validate an individual document against system file requirements
- `getBenefitsDocumentUploadStatus` — `GET /uploads/{id}`: Get status for a previous benefits document upload
- `getBenefitsDocumentUploadDownload` — `GET /uploads/{id}/download`: Download zip of "what the server sees"

## Verify

Run `bun test` inside `packages/apisguru-apis-va.gov-benefits-1.0.0-openapi/`.
