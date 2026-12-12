---
name: apisguru-apis-googleapis-com-speech-v1p1beta1-openapi
description: Call the Cloud Speech-to-Text API API (version v1p1beta1, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-speech-v1p1beta1-openapi. Use when a task mentions Cloud Speech-to-Text API or operations such as speech.operations.list, speech.operations.get, speech.speech.longrunningrecognize.
---

# Cloud Speech-to-Text API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Speech-to-Text API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-speech-v1p1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-speech-v1p1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://speech.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (11)

- `speech.operations.list` — `GET /v1p1beta1/operations`: Lists operations that match the specified filter in the request.
- `speech.operations.get` — `GET /v1p1beta1/operations/{name}`: Gets the latest state of a long-running operation.
- `speech.speech.longrunningrecognize` — `POST /v1p1beta1/speech:longrunningrecognize`: Performs asynchronous speech recognition: receive results via the google.longrunning.Operations…
- `speech.speech.recognize` — `POST /v1p1beta1/speech:recognize`: Performs synchronous speech recognition: receive results after all audio has been sent and…
- `speech.projects.locations.phraseSets.get` — `GET /v1p1beta1/{name}`: Get a phrase set.
- `speech.projects.locations.phraseSets.delete` — `DELETE /v1p1beta1/{name}`: Delete a phrase set.
- `speech.projects.locations.phraseSets.patch` — `PATCH /v1p1beta1/{name}`: Update a phrase set.
- `speech.projects.locations.customClasses.list` — `GET /v1p1beta1/{parent}/customClasses`: List custom classes.
- `speech.projects.locations.customClasses.create` — `POST /v1p1beta1/{parent}/customClasses`: Create a custom class.
- `speech.projects.locations.phraseSets.list` — `GET /v1p1beta1/{parent}/phraseSets`: List phrase sets.
- `speech.projects.locations.phraseSets.create` — `POST /v1p1beta1/{parent}/phraseSets`: Create a set of phrase hints.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-speech-v1p1beta1-openapi/`.
