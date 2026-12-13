---
name: apisguru-apis-googleapis-com-pubsublite-v1-openapi
description: Call the Pub/Sub Lite API API (version v1, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-pubsublite-v1-openapi. Use when a task mentions Pub/Sub Lite API or operations such as pubsublite.admin.projects.locations.topics.get, pubsublite.admin.projects.locations.topics.delete, pubsublite.admin.projects.locations.topics.patch.
---

# Pub/Sub Lite API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Pub/Sub Lite API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-pubsublite-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-pubsublite-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://pubsublite.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (20)

- `pubsublite.admin.projects.locations.topics.get` — `GET /v1/admin/{name}`: Returns the topic configuration.
- `pubsublite.admin.projects.locations.topics.delete` — `DELETE /v1/admin/{name}`: Deletes the specified topic.
- `pubsublite.admin.projects.locations.topics.patch` — `PATCH /v1/admin/{name}`: Updates properties of the specified topic.
- `pubsublite.admin.projects.locations.operations.list` — `GET /v1/admin/{name}/operations`: Lists operations that match the specified filter in the request.
- `pubsublite.admin.projects.locations.topics.getPartitions` — `GET /v1/admin/{name}/partitions`: Returns the partition information for the requested topic.
- `pubsublite.admin.projects.locations.topics.subscriptions.list` — `GET /v1/admin/{name}/subscriptions`: Lists the subscriptions attached to the specified topic.
- `pubsublite.admin.projects.locations.reservations.topics.list` — `GET /v1/admin/{name}/topics`: Lists the topics attached to the specified reservation.
- `pubsublite.admin.projects.locations.operations.cancel` — `POST /v1/admin/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `pubsublite.admin.projects.locations.subscriptions.seek` — `POST /v1/admin/{name}:seek`: Performs an out-of-band seek for a subscription to a specified target, which may be timestamps or…
- `pubsublite.admin.projects.locations.reservations.list` — `GET /v1/admin/{parent}/reservations`: Returns the list of reservations for the given project.
- `pubsublite.admin.projects.locations.reservations.create` — `POST /v1/admin/{parent}/reservations`: Creates a new reservation.
- `pubsublite.admin.projects.locations.subscriptions.list` — `GET /v1/admin/{parent}/subscriptions`: Returns the list of subscriptions for the given project.
- `pubsublite.admin.projects.locations.subscriptions.create` — `POST /v1/admin/{parent}/subscriptions`: Creates a new subscription.
- `pubsublite.admin.projects.locations.topics.list` — `GET /v1/admin/{parent}/topics`: Returns the list of topics for the given project.
- `pubsublite.admin.projects.locations.topics.create` — `POST /v1/admin/{parent}/topics`: Creates a new topic.
- `pubsublite.cursor.projects.locations.subscriptions.cursors.list` — `GET /v1/cursor/{parent}/cursors`: Returns all committed cursor information for a subscription.
- `pubsublite.cursor.projects.locations.subscriptions.commitCursor` — `POST /v1/cursor/{subscription}:commitCursor`: Updates the committed cursor.
- `pubsublite.topicStats.projects.locations.topics.computeHeadCursor` — `POST /v1/topicStats/{topic}:computeHeadCursor`: Compute the head cursor for the partition.
- `pubsublite.topicStats.projects.locations.topics.computeMessageStats` — `POST /v1/topicStats/{topic}:computeMessageStats`: Compute statistics about a range of messages in a given topic and partition.
- `pubsublite.topicStats.projects.locations.topics.computeTimeCursor` — `POST /v1/topicStats/{topic}:computeTimeCursor`: Compute the corresponding cursor for a publish or event time in a topic partition.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-pubsublite-v1-openapi/`.
