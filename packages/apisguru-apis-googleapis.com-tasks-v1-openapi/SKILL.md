---
name: apisguru-apis-googleapis-com-tasks-v1-openapi
description: Call the Google Tasks API API (version v1, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-tasks-v1-openapi. Use when a task mentions Google Tasks API or operations such as tasks.tasks.clear, tasks.tasks.list, tasks.tasks.insert.
---

# Google Tasks API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Tasks API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-tasks-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-tasks-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://tasks.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (14)

- `tasks.tasks.clear` — `POST /tasks/v1/lists/{tasklist}/clear`: Clears all completed tasks from the specified task list.
- `tasks.tasks.list` — `GET /tasks/v1/lists/{tasklist}/tasks`: Returns all tasks in the specified task list.
- `tasks.tasks.insert` — `POST /tasks/v1/lists/{tasklist}/tasks`: Creates a new task on the specified task list.
- `tasks.tasks.get` — `GET /tasks/v1/lists/{tasklist}/tasks/{task}`: Returns the specified task.
- `tasks.tasks.update` — `PUT /tasks/v1/lists/{tasklist}/tasks/{task}`: Updates the specified task.
- `tasks.tasks.delete` — `DELETE /tasks/v1/lists/{tasklist}/tasks/{task}`: Deletes the specified task from the task list.
- `tasks.tasks.patch` — `PATCH /tasks/v1/lists/{tasklist}/tasks/{task}`: Updates the specified task.
- `tasks.tasks.move` — `POST /tasks/v1/lists/{tasklist}/tasks/{task}/move`: Moves the specified task to another position in the task list.
- `tasks.tasklists.list` — `GET /tasks/v1/users/@me/lists`: Returns all the authenticated user's task lists.
- `tasks.tasklists.insert` — `POST /tasks/v1/users/@me/lists`: Creates a new task list and adds it to the authenticated user's task lists.
- `tasks.tasklists.get` — `GET /tasks/v1/users/@me/lists/{tasklist}`: Returns the authenticated user's specified task list.
- `tasks.tasklists.update` — `PUT /tasks/v1/users/@me/lists/{tasklist}`: Updates the authenticated user's specified task list.
- `tasks.tasklists.delete` — `DELETE /tasks/v1/users/@me/lists/{tasklist}`: Deletes the authenticated user's specified task list.
- `tasks.tasklists.patch` — `PATCH /tasks/v1/users/@me/lists/{tasklist}`: Updates the authenticated user's specified task list.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-tasks-v1-openapi/`.
