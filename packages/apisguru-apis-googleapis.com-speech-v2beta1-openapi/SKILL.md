---
name: apisguru-apis-googleapis-com-speech-v2beta1-openapi
description: Call the Cloud Speech-to-Text API API (version v2beta1, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-speech-v2beta1-openapi. Use when a task mentions Cloud Speech-to-Text API or operations such as speech.projects.locations.operations.get, speech.projects.locations.operations.list.
---

# Cloud Speech-to-Text API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Speech-to-Text API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-speech-v2beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-speech-v2beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://speech.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (2)

- `speech.projects.locations.operations.get` — `GET /v2beta1/{name}`: Gets the latest state of a long-running operation.
- `speech.projects.locations.operations.list` — `GET /v2beta1/{name}/operations`: Lists operations that match the specified filter in the request.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-speech-v2beta1-openapi/`.
