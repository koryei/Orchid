---
name: apisguru-apis-amazonaws-com-sqs-2012-11-05-openapi
description: Call the Amazon Simple Queue Service API (version 2012-11-05, 46 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-sqs-2012-11-05-openapi. Use when a task mentions Amazon Simple Queue Service or operations such as GETAddPermission, POSTAddPermission, GETCancelMessageMoveTask.
---

# Amazon Simple Queue Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Simple Queue Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-sqs-2012-11-05-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-sqs-2012-11-05-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://sqs.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 46 shown)

- `GETAddPermission` — `GET /{AccountNumber}/{QueueName}/#Action=AddPermission`: Adds a permission to a queue for a specific principal .
- `POSTAddPermission` — `POST /#Action=AddPermission`: Adds a permission to a queue for a specific principal .
- `GETCancelMessageMoveTask` — `GET /#Action=CancelMessageMoveTask`: Cancels a specified message movement task.
- `POSTCancelMessageMoveTask` — `POST /#Action=CancelMessageMoveTask`: Cancels a specified message movement task.
- `GETChangeMessageVisibility` — `GET /{AccountNumber}/{QueueName}/#Action=ChangeMessageVisibility`: Changes the visibility timeout of a specified message in a queue to a new value.
- `POSTChangeMessageVisibility` — `POST /#Action=ChangeMessageVisibility`: Changes the visibility timeout of a specified message in a queue to a new value.
- `GETChangeMessageVisibilityBatch` — `GET /{AccountNumber}/{QueueName}/#Action=ChangeMessageVisibilityBatch`: Changes the visibility timeout of multiple messages.
- `POSTChangeMessageVisibilityBatch` — `POST /#Action=ChangeMessageVisibilityBatch`: Changes the visibility timeout of multiple messages.
- `GETCreateQueue` — `GET /#Action=CreateQueue`: Creates a new standard or FIFO queue.
- `POSTCreateQueue` — `POST /#Action=CreateQueue`: Creates a new standard or FIFO queue.
- `GETDeleteMessage` — `GET /{AccountNumber}/{QueueName}/#Action=DeleteMessage`: Deletes the specified message from the specified queue.
- `POSTDeleteMessage` — `POST /#Action=DeleteMessage`: Deletes the specified message from the specified queue.
- `GETDeleteMessageBatch` — `GET /{AccountNumber}/{QueueName}/#Action=DeleteMessageBatch`: Deletes up to ten messages from the specified queue.
- `POSTDeleteMessageBatch` — `POST /#Action=DeleteMessageBatch`: Deletes up to ten messages from the specified queue.
- `GETDeleteQueue` — `GET /{AccountNumber}/{QueueName}/#Action=DeleteQueue`: Deletes the queue specified by the QueueUrl , regardless of the queue's contents.
- `POSTDeleteQueue` — `POST /#Action=DeleteQueue`: Deletes the queue specified by the QueueUrl , regardless of the queue's contents.
- `GETGetQueueAttributes` — `GET /{AccountNumber}/{QueueName}/#Action=GetQueueAttributes`: Gets attributes for the specified queue.
- `POSTGetQueueAttributes` — `POST /#Action=GetQueueAttributes`: Gets attributes for the specified queue.
- `GETGetQueueUrl` — `GET /#Action=GetQueueUrl`: Returns the URL of an existing Amazon SQS queue.
- `POSTGetQueueUrl` — `POST /#Action=GetQueueUrl`: Returns the URL of an existing Amazon SQS queue.
- `GETListDeadLetterSourceQueues` — `GET /{AccountNumber}/{QueueName}/#Action=ListDeadLetterSourceQueues`: Returns a list of your queues that have the RedrivePolicy queue attribute configured with a…
- `POSTListDeadLetterSourceQueues` — `POST /#Action=ListDeadLetterSourceQueues`: Returns a list of your queues that have the RedrivePolicy queue attribute configured with a…
- `GETListMessageMoveTasks` — `GET /#Action=ListMessageMoveTasks`: Gets the most recent message movement tasks (up to 10) under a specific source queue.
- `POSTListMessageMoveTasks` — `POST /#Action=ListMessageMoveTasks`: Gets the most recent message movement tasks (up to 10) under a specific source queue.
- `GETListQueueTags` — `GET /{AccountNumber}/{QueueName}/#Action=ListQueueTags`: List all cost allocation tags added to the specified Amazon SQS queue.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-sqs-2012-11-05-openapi/`.
