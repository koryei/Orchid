---
name: apisguru-apis-apache-org-qakka-v1-openapi
description: Call the Qakka API (version v1, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apache.org-qakka-v1-openapi. Use when a task mentions Qakka or operations such as getListOfQueues, createQueue, deleteQueue.
---

# Qakka

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Qakka API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apache.org-qakka-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apache.org-qakka-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apache.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (10)

- `getListOfQueues` — `GET /queues`: Get list of all Queues.
- `createQueue` — `POST /queues`: Create new queue.
- `deleteQueue` — `DELETE /queues/{queueName}`: Delete Queue.
- `getQueueConfig` — `GET /queues/{queueName}/config`: Get Queue config.
- `updateQueueConfig` — `PUT /queues/{queueName}/config`: Update Queue configuration.
- `getMessageData` — `GET /queues/{queueName}/data/{queueMessageId}`: Get data associated with a Queue Message.
- `getNextMessages` — `GET /queues/{queueName}/messages`: Get next Queue Messages from a Queue
- `sendMessageBinary` — `POST /queues/{queueName}/messages`: Send Queue Message with a binary data (blob) payload.
- `ackMessage` — `DELETE /queues/{queueName}/messages/{queueMessageId}`: Acknowledge that Queue Message has been processed.
- `status` — `GET /status`: Status of webapp.

## Verify

Run `bun test` inside `packages/apisguru-apis-apache.org-qakka-v1-openapi/`.
