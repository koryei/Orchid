---
name: apisguru-apis-googleapis-com-documentai-v1beta3-openapi
description: Call the Cloud Document AI API API (version v1beta3, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-documentai-v1beta3-openapi. Use when a task mentions Cloud Document AI API or operations such as documentai.projects.locations.processors.dataset.batchDeleteDocuments, documentai.projects.locations.processors.dataset.getDocument, documentai.projects.locations.processors.dataset.importDocuments.
---

# Cloud Document AI API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Document AI API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-documentai-v1beta3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-documentai-v1beta3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://documentai.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 26 shown)

- `documentai.projects.locations.processors.dataset.batchDeleteDocuments` — `POST /v1beta3/{dataset}:batchDeleteDocuments`: Deletes a set of documents.
- `documentai.projects.locations.processors.dataset.getDocument` — `GET /v1beta3/{dataset}:getDocument`: Returns relevant fields present in the requested document.
- `documentai.projects.locations.processors.dataset.importDocuments` — `POST /v1beta3/{dataset}:importDocuments`: Import documents into a dataset.
- `documentai.projects.locations.processors.dataset.listDocuments` — `POST /v1beta3/{dataset}:listDocuments`: Returns a list of documents present in the dataset.
- `documentai.projects.locations.processors.humanReviewConfig.reviewDocument` — `POST /v1beta3/{humanReviewConfig}:reviewDocument`: Send a document for Human Review.
- `documentai.projects.locations.processorTypes.get` — `GET /v1beta3/{name}`: Gets a processor type detail.
- `documentai.projects.locations.processors.processorVersions.delete` — `DELETE /v1beta3/{name}`: Deletes the processor version, all artifacts under the processor version will be deleted.
- `documentai.projects.locations.processors.dataset.updateDatasetSchema` — `PATCH /v1beta3/{name}`: Updates a DatasetSchema.
- `documentai.projects.locations.list` — `GET /v1beta3/{name}/locations`: Lists information about the supported locations for this service.
- `documentai.projects.locations.processors.processorVersions.batchProcess` — `POST /v1beta3/{name}:batchProcess`: LRO endpoint to batch process many documents.
- `documentai.projects.locations.operations.cancel` — `POST /v1beta3/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `documentai.projects.locations.processors.processorVersions.deploy` — `POST /v1beta3/{name}:deploy`: Deploys the processor version.
- `documentai.projects.locations.processors.disable` — `POST /v1beta3/{name}:disable`: Disables a processor
- `documentai.projects.locations.processors.enable` — `POST /v1beta3/{name}:enable`: Enables a processor
- `documentai.projects.locations.processors.processorVersions.process` — `POST /v1beta3/{name}:process`: Processes a single document.
- `documentai.projects.locations.processors.processorVersions.undeploy` — `POST /v1beta3/{name}:undeploy`: Undeploys the processor version.
- `documentai.projects.locations.processors.processorVersions.evaluations.list` — `GET /v1beta3/{parent}/evaluations`: Retrieves a set of evaluations for a given processor version.
- `documentai.projects.locations.processorTypes.list` — `GET /v1beta3/{parent}/processorTypes`: Lists the processor types that exist.
- `documentai.projects.locations.processors.processorVersions.list` — `GET /v1beta3/{parent}/processorVersions`: Lists all versions of a processor.
- `documentai.projects.locations.processors.processorVersions.importProcessorVersion` — `POST /v1beta3/{parent}/processorVersions:importProcessorVersion`: Imports a processor version from source processor version.
- `documentai.projects.locations.processors.processorVersions.train` — `POST /v1beta3/{parent}/processorVersions:train`: Trains a new processor version.
- `documentai.projects.locations.processors.list` — `GET /v1beta3/{parent}/processors`: Lists all processors which belong to this project.
- `documentai.projects.locations.processors.create` — `POST /v1beta3/{parent}/processors`: Creates a processor from the ProcessorType provided.
- `documentai.projects.locations.fetchProcessorTypes` — `GET /v1beta3/{parent}:fetchProcessorTypes`: Fetches processor types.
- `documentai.projects.locations.processors.processorVersions.evaluateProcessorVersion` — `POST /v1beta3/{processorVersion}:evaluateProcessorVersion`: Evaluates a ProcessorVersion against annotated documents, producing an Evaluation.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-documentai-v1beta3-openapi/`.
