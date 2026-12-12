---
name: apisguru-apis-restful4up-local-1-0-0-openapi
description: Call the RESTful4Up API (version 1.0.0, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-restful4up.local-1.0.0-openapi. Use when a task mentions RESTful4Up or operations such as applyYaraRules, clean, emulationOutput.
---

# RESTful4Up

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the RESTful4Up API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-restful4up.local-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-restful4up.local-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://restful4up.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (5)

- `applyYaraRules` — `POST /apply-yara-rules`: apply given YARA rules to the given executable.
- `clean` — `HEAD /clean`: clean up the uploaded files
- `emulationOutput` — `POST /emulation-output`: try to get the emulation output after unpacking the file
- `generatePartialYaraRule` — `POST /generate-partial-yara-rules`: generate partial YARA rules for give executable.
- `unpack` — `POST /unpack`: try to unpack the given file

## Verify

Run `bun test` inside `packages/apisguru-apis-restful4up.local-1.0.0-openapi/`.
