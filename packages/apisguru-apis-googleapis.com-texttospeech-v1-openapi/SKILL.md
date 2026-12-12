---
name: apisguru-apis-googleapis-com-texttospeech-v1-openapi
description: Call the Cloud Text-to-Speech API API (version v1, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-texttospeech-v1-openapi. Use when a task mentions Cloud Text-to-Speech API or operations such as texttospeech.text.synthesize, texttospeech.voices.list, texttospeech.projects.locations.operations.get.
---

# Cloud Text-to-Speech API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Text-to-Speech API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-texttospeech-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-texttospeech-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://texttospeech.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (7)

- `texttospeech.text.synthesize` — `POST /v1/text:synthesize`: Synthesizes speech synchronously: receive results after all text input has been processed.
- `texttospeech.voices.list` — `GET /v1/voices`: Returns a list of Voice supported for synthesis.
- `texttospeech.projects.locations.operations.get` — `GET /v1/{name}`: Gets the latest state of a long-running operation.
- `texttospeech.operations.delete` — `DELETE /v1/{name}`: Deletes a long-running operation.
- `texttospeech.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `texttospeech.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `texttospeech.projects.locations.synthesizeLongAudio` — `POST /v1/{parent}:synthesizeLongAudio`: Synthesizes long form text asynchronously.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-texttospeech-v1-openapi/`.
