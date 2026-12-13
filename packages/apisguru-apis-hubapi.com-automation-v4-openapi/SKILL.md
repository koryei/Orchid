---
name: apisguru-apis-hubapi-com-automation-v4-openapi
description: Call the Automation Actions V4 API (version v4, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-hubapi.com-automation-v4-openapi. Use when a task mentions Automation Actions V4 or operations such as post-/automation/v4/actions/callbacks/completecompleteBatch, post-/automation/v4/actions/callbacks/{callbackId}/completecomplete, get-/automation/v4/actions/{appId}getPage.
---

# Automation Actions V4

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Automation Actions V4 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-hubapi.com-automation-v4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-hubapi.com-automation-v4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.hubapi.com`.
4. Authentication: API key (`developerhapikey`), OAuth 2.0 (`oauth2legacy`), API key (`privateappslegacy`).

## Operations (16)

- `post-/automation/v4/actions/callbacks/completecompleteBatch` — `POST /automation/v4/actions/callbacks/complete`: Completes a batch of callbacks
- `post-/automation/v4/actions/callbacks/{callbackId}/completecomplete` — `POST /automation/v4/actions/callbacks/{callbackId}/complete`: Completes a single callback
- `get-/automation/v4/actions/{appId}getPage` — `GET /automation/v4/actions/{appId}`: Get paged extension definitions
- `post-/automation/v4/actions/{appId}create` — `POST /automation/v4/actions/{appId}`: Create a new extension definition
- `get-/automation/v4/actions/{appId}/{definitionId}getById` — `GET /automation/v4/actions/{appId}/{definitionId}`: Get extension definition by Id
- `delete-/automation/v4/actions/{appId}/{definitionId}archive` — `DELETE /automation/v4/actions/{appId}/{definitionId}`: Archive an extension definition
- `patch-/automation/v4/actions/{appId}/{definitionId}update` — `PATCH /automation/v4/actions/{appId}/{definitionId}`: Patch an existing extension definition
- `get-/automation/v4/actions/{appId}/{definitionId}/functionsgetPage` — `GET /automation/v4/actions/{appId}/{definitionId}/functions`: Get all functions for a given definition
- `get-/automation/v4/actions/{appId}/{definitionId}/functions/{functionType}getByFunctionType` — `GET /automation/v4/actions/{appId}/{definitionId}/functions/{functionType}`: Get all functions by a type for a given definition
- `put-/automation/v4/actions/{appId}/{definitionId}/functions/{functionType}createOrReplaceByFunction…` — `PUT /automation/v4/actions/{appId}/{definitionId}/functions/{functionType}`: Insert a function for a definition
- `delete-/automation/v4/actions/{appId}/{definitionId}/functions/{functionType}archiveByFunctionType` — `DELETE /automation/v4/actions/{appId}/{definitionId}/functions/{functionType}`: Delete a function for a definition
- `get-/automation/v4/actions/{appId}/{definitionId}/functions/{functionType}/{functionId}getById` — `GET /automation/v4/actions/{appId}/{definitionId}/functions/{functionType}/{functionId}`: Get a function for a given definition
- `put-/automation/v4/actions/{appId}/{definitionId}/functions/{functionType}/{functionId}createOrRepl…` — `PUT /automation/v4/actions/{appId}/{definitionId}/functions/{functionType}/{functionId}`: Insert a function for a definition
- `delete-/automation/v4/actions/{appId}/{definitionId}/functions/{functionType}/{functionId}archive` — `DELETE /automation/v4/actions/{appId}/{definitionId}/functions/{functionType}/{functionId}`: Archive a function for a definition
- `get-/automation/v4/actions/{appId}/{definitionId}/revisionsgetPage` — `GET /automation/v4/actions/{appId}/{definitionId}/revisions`: Get all revisions for a given definition
- `get-/automation/v4/actions/{appId}/{definitionId}/revisions/{revisionId}getById` — `GET /automation/v4/actions/{appId}/{definitionId}/revisions/{revisionId}`: Gets a revision for a given definition by revision id

## Verify

Run `bun test` inside `packages/apisguru-apis-hubapi.com-automation-v4-openapi/`.
