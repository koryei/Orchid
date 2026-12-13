---
name: apisguru-apis-formapi-io-v1-openapi
description: Call the API v1 API (version v1, 35 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-formapi.io-v1-openapi. Use when a task mentions API v1 or operations such as testAuthentication, listCombinedSubmissions, combineSubmissions.
---

# API v1

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the API v1 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-formapi.io-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-formapi.io-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.docspring.com/api/v1`.
4. Authentication: HTTP Basic (`apitokenbasic`).

## Operations (25 of 35 shown)

- `testAuthentication` — `GET /authentication`: Test Authentication
- `listCombinedSubmissions` — `GET /combined_submissions`: Get a list of all combined submissions
- `combineSubmissions` — `POST /combined_submissions`: Merge generated PDFs together
- `getCombinedSubmission` — `GET /combined_submissions/{combined_submission_id}`: Check the status of a combined submission (merged PDFs)
- `expireCombinedSubmission` — `DELETE /combined_submissions/{combined_submission_id}`: Expire a combined submission
- `combinePdfs` — `POST /combined_submissions?v=2`: Merge submission PDFs, template PDFs, or custom files
- `createCustomFileFromUpload` — `POST /custom_files`: Create a new custom file from a cached presign upload
- `getDataRequest` — `GET /data_requests/{data_request_id}`: Look up a submission data request
- `updateDataRequest` — `PUT /data_requests/{data_request_id}`: Update a submission data request
- `createDataRequestToken` — `POST /data_requests/{data_request_id}/tokens`: Creates a new data request token for form authentication
- `listFolders` — `GET /folders/`: Get a list of all folders
- `createFolder` — `POST /folders/`: Create a folder
- `deleteFolder` — `DELETE /folders/{folder_id}`: Delete a folder
- `moveFolderToFolder` — `POST /folders/{folder_id}/move`: Move a folder
- `renameFolder` — `POST /folders/{folder_id}/rename`: Rename a folder
- `listSubmissions` — `GET /submissions`: List all submissions
- `batchGeneratePdfs` — `POST /submissions/batches`: Generates multiple PDFs
- `getSubmissionBatch` — `GET /submissions/batches/{submission_batch_id}`: Check the status of a submission batch job
- `getSubmission` — `GET /submissions/{submission_id}`: Check the status of a PDF
- `expireSubmission` — `DELETE /submissions/{submission_id}`: Expire a PDF submission
- `listTemplates` — `GET /templates`: Get a list of all templates
- `createPDFTemplate` — `POST /templates`: Create a new PDF template with a form POST file upload
- `getTemplate` — `GET /templates/{template_id}`: Check the status of an uploaded template
- `updateTemplate` — `PUT /templates/{template_id}`: Update a Template
- `addFieldsToTemplate` — `PUT /templates/{template_id}/add_fields`: Add new fields to a Template

## Verify

Run `bun test` inside `packages/apisguru-apis-formapi.io-v1-openapi/`.
