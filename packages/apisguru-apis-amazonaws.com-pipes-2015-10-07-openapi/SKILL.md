---
name: apisguru-apis-amazonaws-com-pipes-2015-10-07-openapi
description: Call the Amazon EventBridge Pipes API (version 2015-10-07, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-pipes-2015-10-07-openapi. Use when a task mentions Amazon EventBridge Pipes or operations such as DescribePipe, UpdatePipe, CreatePipe.
---

# Amazon EventBridge Pipes

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon EventBridge Pipes API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-pipes-2015-10-07-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-pipes-2015-10-07-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://pipes.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (10)

- `DescribePipe` — `GET /v1/pipes/{Name}`: Get the information about an existing pipe.
- `UpdatePipe` — `PUT /v1/pipes/{Name}`: Update an existing pipe.
- `CreatePipe` — `POST /v1/pipes/{Name}`: Create a pipe.
- `DeletePipe` — `DELETE /v1/pipes/{Name}`: Delete an existing pipe.
- `ListPipes` — `GET /v1/pipes`: Get the pipes associated with this account.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Displays the tags associated with a pipe.
- `TagResource` — `POST /tags/{resourceArn}`: Assigns one or more tags (key-value pairs) to the specified pipe.
- `StartPipe` — `POST /v1/pipes/{Name}/start`: Start an existing pipe.
- `StopPipe` — `POST /v1/pipes/{Name}/stop`: Stop an existing pipe.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Removes one or more tags from the specified pipes.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-pipes-2015-10-07-openapi/`.
