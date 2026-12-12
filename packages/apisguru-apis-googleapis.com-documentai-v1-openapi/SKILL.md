---
name: apisguru-apis-googleapis-com-documentai-v1-openapi
description: Call the Cloud Document AI API API (version v1, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-documentai-v1-openapi. Use when a task mentions Cloud Document AI API or operations such as documentai.projects.locations.processors.humanReviewConfig.reviewDocument, documentai.projects.operations.get, documentai.projects.locations.processors.processorVersions.delete.
---

# Cloud Document AI API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Document AI API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-documentai-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-documentai-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://documentai.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (20)

- `documentai.projects.locations.processors.humanReviewConfig.reviewDocument` — `POST /v1/{humanReviewConfig}:reviewDocument`: Send a document for Human Review.
- `documentai.projects.operations.get` — `GET /v1/{name}`: Gets the latest state of a long-running operation.
- `documentai.projects.locations.processors.processorVersions.delete` — `DELETE /v1/{name}`: Deletes the processor version, all artifacts under the processor version will be deleted.
- `documentai.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `documentai.projects.locations.processors.processorVersions.batchProcess` — `POST /v1/{name}:batchProcess`: LRO endpoint to batch process many documents.
- `documentai.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `documentai.projects.locations.processors.processorVersions.deploy` — `POST /v1/{name}:deploy`: Deploys the processor version.
- `documentai.projects.locations.processors.disable` — `POST /v1/{name}:disable`: Disables a processor
- `documentai.projects.locations.processors.enable` — `POST /v1/{name}:enable`: Enables a processor
- `documentai.projects.locations.processors.processorVersions.process` — `POST /v1/{name}:process`: Processes a single document.
- `documentai.projects.locations.processors.processorVersions.undeploy` — `POST /v1/{name}:undeploy`: Undeploys the processor version.
- `documentai.projects.locations.processors.processorVersions.evaluations.list` — `GET /v1/{parent}/evaluations`: Retrieves a set of evaluations for a given processor version.
- `documentai.projects.locations.processorTypes.list` — `GET /v1/{parent}/processorTypes`: Lists the processor types that exist.
- `documentai.projects.locations.processors.processorVersions.list` — `GET /v1/{parent}/processorVersions`: Lists all versions of a processor.
- `documentai.projects.locations.processors.processorVersions.train` — `POST /v1/{parent}/processorVersions:train`: Trains a new processor version.
- `documentai.projects.locations.processors.list` — `GET /v1/{parent}/processors`: Lists all processors which belong to this project.
- `documentai.projects.locations.processors.create` — `POST /v1/{parent}/processors`: Creates a processor from the ProcessorType provided.
- `documentai.projects.locations.fetchProcessorTypes` — `GET /v1/{parent}:fetchProcessorTypes`: Fetches processor types.
- `documentai.projects.locations.processors.processorVersions.evaluateProcessorVersion` — `POST /v1/{processorVersion}:evaluateProcessorVersion`: Evaluates a ProcessorVersion against annotated documents, producing an Evaluation.
- `documentai.projects.locations.processors.setDefaultProcessorVersion` — `POST /v1/{processor}:setDefaultProcessorVersion`: Set the default (active) version of a Processor that will be used in ProcessDocument and…

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-documentai-v1-openapi/`.
