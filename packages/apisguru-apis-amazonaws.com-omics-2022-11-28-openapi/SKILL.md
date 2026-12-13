---
name: apisguru-apis-amazonaws-com-omics-2022-11-28-openapi
description: Call the Amazon Omics API (version 2022-11-28, 72 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-omics-2022-11-28-openapi. Use when a task mentions Amazon Omics or operations such as AbortMultipartReadSetUpload, BatchDeleteReadSet, GetAnnotationImportJob.
---

# Amazon Omics

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Omics API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-omics-2022-11-28-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-omics-2022-11-28-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://omics.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 72 shown)

- `AbortMultipartReadSetUpload` — `DELETE /sequencestore/{sequenceStoreId}/upload/{uploadId}/abort`: Stops a multipart upload.
- `BatchDeleteReadSet` — `POST /sequencestore/{sequenceStoreId}/readset/batch/delete`: Deletes one or more read sets.
- `GetAnnotationImportJob` — `GET /import/annotation/{jobId}`: Gets information about an annotation import job.
- `CancelAnnotationImportJob` — `DELETE /import/annotation/{jobId}`: Cancels an annotation import job.
- `CancelRun` — `POST /run/{id}/cancel`: Cancels a run.
- `GetVariantImportJob` — `GET /import/variant/{jobId}`: Gets information about a variant import job.
- `CancelVariantImportJob` — `DELETE /import/variant/{jobId}`: Cancels a variant import job.
- `CompleteMultipartReadSetUpload` — `POST /sequencestore/{sequenceStoreId}/upload/{uploadId}/complete`: Concludes a multipart upload once you have uploaded all the components.
- `CreateAnnotationStore` — `POST /annotationStore`: Creates an annotation store.
- `CreateMultipartReadSetUpload` — `POST /sequencestore/{sequenceStoreId}/upload`: Begins a multipart read set upload.
- `CreateReferenceStore` — `POST /referencestore`: Creates a reference store.
- `ListRunGroups` — `GET /runGroup`: Retrieves a list of run groups.
- `CreateRunGroup` — `POST /runGroup`: Creates a run group.
- `CreateSequenceStore` — `POST /sequencestore`: Creates a sequence store.
- `CreateVariantStore` — `POST /variantStore`: Creates a variant store.
- `ListWorkflows` — `GET /workflow`: Retrieves a list of workflows.
- `CreateWorkflow` — `POST /workflow`: Creates a workflow.
- `GetAnnotationStore` — `GET /annotationStore/{name}`: Gets information about an annotation store.
- `UpdateAnnotationStore` — `POST /annotationStore/{name}`: Updates an annotation store.
- `DeleteAnnotationStore` — `DELETE /annotationStore/{name}`: Deletes an annotation store.
- `DeleteReference` — `DELETE /referencestore/{referenceStoreId}/reference/{id}`: Deletes a genome reference.
- `GetReferenceStore` — `GET /referencestore/{id}`: Gets information about a reference store.
- `DeleteReferenceStore` — `DELETE /referencestore/{id}`: Deletes a genome reference store.
- `GetRun` — `GET /run/{id}`: Gets information about a workflow run.
- `DeleteRun` — `DELETE /run/{id}`: Deletes a workflow run.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-omics-2022-11-28-openapi/`.
