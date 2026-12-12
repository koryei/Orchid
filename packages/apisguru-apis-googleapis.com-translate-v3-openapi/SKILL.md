---
name: apisguru-apis-googleapis-com-translate-v3-openapi
description: Call the Cloud Translation API API (version v3, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-translate-v3-openapi. Use when a task mentions Cloud Translation API or operations such as translate.projects.locations.datasets.exportData, translate.projects.locations.datasets.importData, translate.projects.locations.operations.get.
---

# Cloud Translation API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Translation API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-translate-v3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-translate-v3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://translation.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 31 shown)

- `translate.projects.locations.datasets.exportData` — `POST /v3/{dataset}:exportData`: Exports dataset's data to the provided output location.
- `translate.projects.locations.datasets.importData` — `POST /v3/{dataset}:importData`: Import sentence pairs into translation Dataset.
- `translate.projects.locations.operations.get` — `GET /v3/{name}`: Gets the latest state of a long-running operation.
- `translate.projects.locations.operations.delete` — `DELETE /v3/{name}`: Deletes a long-running operation.
- `translate.projects.locations.glossaries.glossaryEntries.patch` — `PATCH /v3/{name}`: Updates a glossary entry.
- `translate.projects.locations.list` — `GET /v3/{name}/locations`: Lists information about the supported locations for this service.
- `translate.projects.locations.operations.list` — `GET /v3/{name}/operations`: Lists operations that match the specified filter in the request.
- `translate.projects.locations.operations.cancel` — `POST /v3/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `translate.projects.locations.operations.wait` — `POST /v3/{name}:wait`: Waits until the specified long-running operation is done or reaches at most a specified timeout…
- `translate.projects.locations.adaptiveMtDatasets.list` — `GET /v3/{parent}/adaptiveMtDatasets`: Lists all Adaptive MT datasets for which the caller has read permission.
- `translate.projects.locations.adaptiveMtDatasets.create` — `POST /v3/{parent}/adaptiveMtDatasets`: Creates an Adaptive MT dataset.
- `translate.projects.locations.adaptiveMtDatasets.adaptiveMtFiles.list` — `GET /v3/{parent}/adaptiveMtFiles`: Lists all AdaptiveMtFiles associated to an AdaptiveMtDataset.
- `translate.projects.locations.adaptiveMtDatasets.adaptiveMtSentences.list` — `GET /v3/{parent}/adaptiveMtSentences`: Lists all AdaptiveMtSentences under a given file/dataset.
- `translate.projects.locations.datasets.list` — `GET /v3/{parent}/datasets`: Lists datasets.
- `translate.projects.locations.datasets.create` — `POST /v3/{parent}/datasets`: Creates a Dataset.
- `translate.projects.locations.datasets.examples.list` — `GET /v3/{parent}/examples`: Lists sentence pairs in the dataset.
- `translate.projects.locations.glossaries.list` — `GET /v3/{parent}/glossaries`: Lists glossaries in a project.
- `translate.projects.locations.glossaries.create` — `POST /v3/{parent}/glossaries`: Creates a glossary and returns the long-running operation.
- `translate.projects.locations.glossaries.glossaryEntries.list` — `GET /v3/{parent}/glossaryEntries`: List the entries for the glossary.
- `translate.projects.locations.glossaries.glossaryEntries.create` — `POST /v3/{parent}/glossaryEntries`: Creates a glossary entry.
- `translate.projects.locations.models.list` — `GET /v3/{parent}/models`: Lists models.
- `translate.projects.locations.models.create` — `POST /v3/{parent}/models`: Creates a Model.
- `translate.projects.locations.getSupportedLanguages` — `GET /v3/{parent}/supportedLanguages`: Returns a list of supported languages for translation.
- `translate.projects.locations.adaptiveMtTranslate` — `POST /v3/{parent}:adaptiveMtTranslate`: Translate text using Adaptive MT.
- `translate.projects.locations.batchTranslateDocument` — `POST /v3/{parent}:batchTranslateDocument`: Translates a large volume of document in asynchronous batch mode.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-translate-v3-openapi/`.
