---
name: apisguru-apis-googleapis-com-translate-v3beta1-openapi
description: Call the Cloud Translation API API (version v3beta1, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-translate-v3beta1-openapi. Use when a task mentions Cloud Translation API or operations such as translate.projects.locations.operations.get, translate.projects.locations.operations.delete, translate.projects.locations.list.
---

# Cloud Translation API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Translation API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-translate-v3beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-translate-v3beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://translation.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (14)

- `translate.projects.locations.operations.get` — `GET /v3beta1/{name}`: Gets the latest state of a long-running operation.
- `translate.projects.locations.operations.delete` — `DELETE /v3beta1/{name}`: Deletes a long-running operation.
- `translate.projects.locations.list` — `GET /v3beta1/{name}/locations`: Lists information about the supported locations for this service.
- `translate.projects.locations.operations.list` — `GET /v3beta1/{name}/operations`: Lists operations that match the specified filter in the request.
- `translate.projects.locations.operations.cancel` — `POST /v3beta1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `translate.projects.locations.operations.wait` — `POST /v3beta1/{name}:wait`: Waits until the specified long-running operation is done or reaches at most a specified timeout…
- `translate.projects.locations.glossaries.list` — `GET /v3beta1/{parent}/glossaries`: Lists glossaries in a project.
- `translate.projects.locations.glossaries.create` — `POST /v3beta1/{parent}/glossaries`: Creates a glossary and returns the long-running operation.
- `translate.projects.locations.getSupportedLanguages` — `GET /v3beta1/{parent}/supportedLanguages`: Returns a list of supported languages for translation.
- `translate.projects.locations.batchTranslateDocument` — `POST /v3beta1/{parent}:batchTranslateDocument`: Translates a large volume of document in asynchronous batch mode.
- `translate.projects.locations.batchTranslateText` — `POST /v3beta1/{parent}:batchTranslateText`: Translates a large volume of text in asynchronous batch mode.
- `translate.projects.locations.detectLanguage` — `POST /v3beta1/{parent}:detectLanguage`: Detects the language of text within a request.
- `translate.projects.locations.translateDocument` — `POST /v3beta1/{parent}:translateDocument`: Translates documents in synchronous mode.
- `translate.projects.locations.translateText` — `POST /v3beta1/{parent}:translateText`: Translates input text and returns translated text.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-translate-v3beta1-openapi/`.
