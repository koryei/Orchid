---
name: apisguru-apis-googleapis-com-cloudtasks-v2beta2-openapi
description: Call the Cloud Tasks API API (version v2beta2, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudtasks-v2beta2-openapi. Use when a task mentions Cloud Tasks API or operations such as cloudtasks.api.queue.update, cloudtasks.projects.locations.queues.tasks.get, cloudtasks.projects.locations.queues.tasks.delete.
---

# Cloud Tasks API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Tasks API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudtasks-v2beta2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudtasks-v2beta2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudtasks.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (21)

- `cloudtasks.api.queue.update` — `POST /api/queue/update`: Update queue list by uploading a queue.yaml file.
- `cloudtasks.projects.locations.queues.tasks.get` — `GET /v2beta2/{name}`: Gets a task.
- `cloudtasks.projects.locations.queues.tasks.delete` — `DELETE /v2beta2/{name}`: Deletes a task.
- `cloudtasks.projects.locations.queues.patch` — `PATCH /v2beta2/{name}`: Updates a queue.
- `cloudtasks.projects.locations.list` — `GET /v2beta2/{name}/locations`: Lists information about the supported locations for this service.
- `cloudtasks.projects.locations.queues.tasks.acknowledge` — `POST /v2beta2/{name}:acknowledge`: Acknowledges a pull task.
- `cloudtasks.projects.locations.queues.tasks.cancelLease` — `POST /v2beta2/{name}:cancelLease`: Cancel a pull task's lease.
- `cloudtasks.projects.locations.queues.pause` — `POST /v2beta2/{name}:pause`: Pauses the queue.
- `cloudtasks.projects.locations.queues.purge` — `POST /v2beta2/{name}:purge`: Purges a queue by deleting all of its tasks.
- `cloudtasks.projects.locations.queues.tasks.renewLease` — `POST /v2beta2/{name}:renewLease`: Renew the current lease of a pull task.
- `cloudtasks.projects.locations.queues.resume` — `POST /v2beta2/{name}:resume`: Resume a queue.
- `cloudtasks.projects.locations.queues.tasks.run` — `POST /v2beta2/{name}:run`: Forces a task to run now.
- `cloudtasks.projects.locations.queues.list` — `GET /v2beta2/{parent}/queues`: Lists queues.
- `cloudtasks.projects.locations.queues.create` — `POST /v2beta2/{parent}/queues`: Creates a queue.
- `cloudtasks.projects.locations.queues.tasks.list` — `GET /v2beta2/{parent}/tasks`: Lists the tasks in a queue.
- `cloudtasks.projects.locations.queues.tasks.create` — `POST /v2beta2/{parent}/tasks`: Creates a task and adds it to a queue.
- `cloudtasks.projects.locations.queues.tasks.lease` — `POST /v2beta2/{parent}/tasks:lease`: Leases tasks from a pull queue for leaseduration.
- `cloudtasks.projects.locations.queues.tasks.buffer` — `POST /v2beta2/{queue}/tasks/{taskId}:buffer`: Creates and buffers a new task without the need to explicitly define a Task message.
- `cloudtasks.projects.locations.queues.getIamPolicy` — `POST /v2beta2/{resource}:getIamPolicy`: Gets the access control policy for a Queue.
- `cloudtasks.projects.locations.queues.setIamPolicy` — `POST /v2beta2/{resource}:setIamPolicy`: Sets the access control policy for a Queue.
- `cloudtasks.projects.locations.queues.testIamPermissions` — `POST /v2beta2/{resource}:testIamPermissions`: Returns permissions that a caller has on a Queue.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudtasks-v2beta2-openapi/`.
