---
name: apisguru-apis-vtex-local-vtex-do-api-1-0-openapi
description: Call the VTEX Do API API (version 1.0, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-vtex-do-api-1.0-openapi. Use when a task mentions VTEX Do API or operations such as GetNotesbyorderId, NewNote, GetNote.
---

# VTEX Do API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the VTEX Do API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-vtex-do-api-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-vtex-do-api-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (8)

- `GetNotesbyorderId` — `GET /notes`: Get Notes by orderId
- `NewNote` — `POST /notes`: Create Note
- `GetNote` — `GET /notes/{noteId}`: Retrieve Note
- `Listtasksbyassignee` — `GET /tasks`: List tasks
- `NewTask` — `POST /tasks`: Create Task
- `GetTask` — `GET /tasks/{taskId}`: Retrieve Task
- `EditTask` — `PUT /tasks/{taskId}`: Update Task
- `AddComment` — `POST /tasks/{taskId}/comments`: Add Comment on a Task

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-vtex-do-api-1.0-openapi/`.
