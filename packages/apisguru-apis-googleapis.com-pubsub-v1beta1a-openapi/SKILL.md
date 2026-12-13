---
name: apisguru-apis-googleapis-com-pubsub-v1beta1a-openapi
description: Call the Cloud Pub/Sub API API (version v1beta1a, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-pubsub-v1beta1a-openapi. Use when a task mentions Cloud Pub/Sub API or operations such as pubsub.subscriptions.list, pubsub.subscriptions.create, pubsub.subscriptions.acknowledge.
---

# Cloud Pub/Sub API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Pub/Sub API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-pubsub-v1beta1a-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-pubsub-v1beta1a-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://pubsub.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (15)

- `pubsub.subscriptions.list` — `GET /v1beta1a/subscriptions`: Lists matching subscriptions.
- `pubsub.subscriptions.create` — `POST /v1beta1a/subscriptions`: Creates a subscription on a given topic for a given subscriber.
- `pubsub.subscriptions.acknowledge` — `POST /v1beta1a/subscriptions/acknowledge`: Acknowledges a particular received message: the Pub/Sub system can remove the given message from…
- `pubsub.subscriptions.modifyAckDeadline` — `POST /v1beta1a/subscriptions/modifyAckDeadline`: Modifies the Ack deadline for a message received from a pull request.
- `pubsub.subscriptions.modifyPushConfig` — `POST /v1beta1a/subscriptions/modifyPushConfig`: Modifies the PushConfig for a specified subscription.
- `pubsub.subscriptions.pull` — `POST /v1beta1a/subscriptions/pull`: Pulls a single message from the server.
- `pubsub.subscriptions.pullBatch` — `POST /v1beta1a/subscriptions/pullBatch`: Pulls messages from the server.
- `pubsub.subscriptions.get` — `GET /v1beta1a/subscriptions/{subscription}`: Gets the configuration details of a subscription.
- `pubsub.subscriptions.delete` — `DELETE /v1beta1a/subscriptions/{subscription}`: Deletes an existing subscription.
- `pubsub.topics.list` — `GET /v1beta1a/topics`: Lists matching topics.
- `pubsub.topics.create` — `POST /v1beta1a/topics`: Creates the given topic with the given name.
- `pubsub.topics.publish` — `POST /v1beta1a/topics/publish`: Adds a message to the topic.
- `pubsub.topics.publishBatch` — `POST /v1beta1a/topics/publishBatch`: Adds one or more messages to the topic.
- `pubsub.topics.get` — `GET /v1beta1a/topics/{topic}`: Gets the configuration of a topic.
- `pubsub.topics.delete` — `DELETE /v1beta1a/topics/{topic}`: Deletes the topic with the given name.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-pubsub-v1beta1a-openapi/`.
