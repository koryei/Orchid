---
name: apisguru-apis-googleapis-com-mybusinessqanda-v1-openapi
description: Call the My Business Q&A API API (version v1, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-mybusinessqanda-v1-openapi. Use when a task mentions My Business Q&A API or operations such as mybusinessqanda.locations.questions.delete, mybusinessqanda.locations.questions.patch, mybusinessqanda.locations.questions.answers.delete.
---

# My Business Q&A API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the My Business Q&A API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-mybusinessqanda-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-mybusinessqanda-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://mybusinessqanda.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (7)

- `mybusinessqanda.locations.questions.delete` — `DELETE /v1/{name}`: Deletes a specific question written by the current user.
- `mybusinessqanda.locations.questions.patch` — `PATCH /v1/{name}`: Updates a specific question written by the current user.
- `mybusinessqanda.locations.questions.answers.delete` — `DELETE /v1/{name}/answers:delete`: Deletes the answer written by the current user to a question.
- `mybusinessqanda.locations.questions.list` — `GET /v1/{parent}`: Returns the paginated list of questions and some of its answers for a specified location.
- `mybusinessqanda.locations.questions.create` — `POST /v1/{parent}`: Adds a question for the specified location.
- `mybusinessqanda.locations.questions.answers.list` — `GET /v1/{parent}/answers`: Returns the paginated list of answers for a specified question.
- `mybusinessqanda.locations.questions.answers.upsert` — `POST /v1/{parent}/answers:upsert`: Creates an answer or updates the existing answer written by the user for the specified question.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-mybusinessqanda-v1-openapi/`.
