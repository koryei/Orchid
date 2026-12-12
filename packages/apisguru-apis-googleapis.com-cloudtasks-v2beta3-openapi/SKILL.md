---
name: apisguru-apis-googleapis-com-cloudtasks-v2beta3-openapi
description: Call the Cloud Tasks API API (version v2beta3, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudtasks-v2beta3-openapi. Use when a task mentions Cloud Tasks API or operations such as cloudtasks.projects.locations.queues.tasks.get, cloudtasks.projects.locations.queues.tasks.delete, cloudtasks.projects.locations.queues.patch.
---

# Cloud Tasks API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Tasks API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudtasks-v2beta3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudtasks-v2beta3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudtasks.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (16)

- `cloudtasks.projects.locations.queues.tasks.get` — `GET /v2beta3/{name}`: Gets a task.
- `cloudtasks.projects.locations.queues.tasks.delete` — `DELETE /v2beta3/{name}`: Deletes a task.
- `cloudtasks.projects.locations.queues.patch` — `PATCH /v2beta3/{name}`: Updates a queue.
- `cloudtasks.projects.locations.list` — `GET /v2beta3/{name}/locations`: Lists information about the supported locations for this service.
- `cloudtasks.projects.locations.queues.pause` — `POST /v2beta3/{name}:pause`: Pauses the queue.
- `cloudtasks.projects.locations.queues.purge` — `POST /v2beta3/{name}:purge`: Purges a queue by deleting all of its tasks.
- `cloudtasks.projects.locations.queues.resume` — `POST /v2beta3/{name}:resume`: Resume a queue.
- `cloudtasks.projects.locations.queues.tasks.run` — `POST /v2beta3/{name}:run`: Forces a task to run now.
- `cloudtasks.projects.locations.queues.list` — `GET /v2beta3/{parent}/queues`: Lists queues.
- `cloudtasks.projects.locations.queues.create` — `POST /v2beta3/{parent}/queues`: Creates a queue.
- `cloudtasks.projects.locations.queues.tasks.list` — `GET /v2beta3/{parent}/tasks`: Lists the tasks in a queue.
- `cloudtasks.projects.locations.queues.tasks.create` — `POST /v2beta3/{parent}/tasks`: Creates a task and adds it to a queue.
- `cloudtasks.projects.locations.queues.tasks.buffer` — `POST /v2beta3/{queue}/tasks/{taskId}:buffer`: Creates and buffers a new task without the need to explicitly define a Task message.
- `cloudtasks.projects.locations.queues.getIamPolicy` — `POST /v2beta3/{resource}:getIamPolicy`: Gets the access control policy for a Queue.
- `cloudtasks.projects.locations.queues.setIamPolicy` — `POST /v2beta3/{resource}:setIamPolicy`: Sets the access control policy for a Queue.
- `cloudtasks.projects.locations.queues.testIamPermissions` — `POST /v2beta3/{resource}:testIamPermissions`: Returns permissions that a caller has on a Queue.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudtasks-v2beta3-openapi/`.
