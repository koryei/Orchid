---
name: apisguru-apis-googleapis-com-webrisk-v1-openapi
description: Call the Web Risk API API (version v1, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-webrisk-v1-openapi. Use when a task mentions Web Risk API or operations such as webrisk.hashes.search, webrisk.threatLists.computeDiff, webrisk.uris.search.
---

# Web Risk API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Web Risk API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-webrisk-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-webrisk-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://webrisk.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (8)

- `webrisk.hashes.search` — `GET /v1/hashes:search`: Gets the full hashes that match the requested hash prefix.
- `webrisk.threatLists.computeDiff` — `GET /v1/threatLists:computeDiff`: Gets the most recent threat list diffs.
- `webrisk.uris.search` — `GET /v1/uris:search`: This method is used to check whether a URI is on a given threatList.
- `webrisk.projects.operations.get` — `GET /v1/{name}`: Gets the latest state of a long-running operation.
- `webrisk.projects.operations.delete` — `DELETE /v1/{name}`: Deletes a long-running operation.
- `webrisk.projects.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `webrisk.projects.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `webrisk.projects.submissions.create` — `POST /v1/{parent}/submissions`: Creates a Submission of a URI suspected of containing phishing content to be reviewed.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-webrisk-v1-openapi/`.
