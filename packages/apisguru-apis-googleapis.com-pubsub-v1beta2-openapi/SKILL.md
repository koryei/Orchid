---
name: apisguru-apis-googleapis-com-pubsub-v1beta2-openapi
description: Call the Cloud Pub/Sub API API (version v1beta2, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-pubsub-v1beta2-openapi. Use when a task mentions Cloud Pub/Sub API or operations such as pubsub.projects.topics.create, pubsub.projects.subscriptions.list, pubsub.projects.topics.list.
---

# Cloud Pub/Sub API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Pub/Sub API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-pubsub-v1beta2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-pubsub-v1beta2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://pubsub.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (16)

- `pubsub.projects.topics.create` — `PUT /v1beta2/{name}`: Creates the given topic with the given name.
- `pubsub.projects.subscriptions.list` — `GET /v1beta2/{project}/subscriptions`: Lists matching subscriptions.
- `pubsub.projects.topics.list` — `GET /v1beta2/{project}/topics`: Lists matching topics.
- `pubsub.projects.topics.getIamPolicy` — `GET /v1beta2/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `pubsub.projects.topics.setIamPolicy` — `POST /v1beta2/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `pubsub.projects.topics.testIamPermissions` — `POST /v1beta2/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.
- `pubsub.projects.subscriptions.get` — `GET /v1beta2/{subscription}`: Gets the configuration details of a subscription.
- `pubsub.projects.subscriptions.delete` — `DELETE /v1beta2/{subscription}`: Deletes an existing subscription.
- `pubsub.projects.subscriptions.acknowledge` — `POST /v1beta2/{subscription}:acknowledge`: Acknowledges the messages associated with the ackids in the AcknowledgeRequest.
- `pubsub.projects.subscriptions.modifyAckDeadline` — `POST /v1beta2/{subscription}:modifyAckDeadline`: Modifies the ack deadline for a specific message.
- `pubsub.projects.subscriptions.modifyPushConfig` — `POST /v1beta2/{subscription}:modifyPushConfig`: Modifies the PushConfig for a specified subscription.
- `pubsub.projects.subscriptions.pull` — `POST /v1beta2/{subscription}:pull`: Pulls messages from the server.
- `pubsub.projects.topics.get` — `GET /v1beta2/{topic}`: Gets the configuration of a topic.
- `pubsub.projects.topics.delete` — `DELETE /v1beta2/{topic}`: Deletes the topic with the given name.
- `pubsub.projects.topics.subscriptions.list` — `GET /v1beta2/{topic}/subscriptions`: Lists the name of the subscriptions for this topic.
- `pubsub.projects.topics.publish` — `POST /v1beta2/{topic}:publish`: Adds one or more messages to the topic.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-pubsub-v1beta2-openapi/`.
