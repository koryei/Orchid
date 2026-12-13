---
name: apisguru-apis-googleapis-com-pubsub-v1-openapi
description: Call the Cloud Pub/Sub API API (version v1, 33 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-pubsub-v1-openapi. Use when a task mentions Cloud Pub/Sub API or operations such as pubsub.projects.schemas.get, pubsub.projects.topics.create, pubsub.projects.schemas.delete.
---

# Cloud Pub/Sub API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Pub/Sub API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-pubsub-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-pubsub-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://pubsub.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 33 shown)

- `pubsub.projects.schemas.get` — `GET /v1/{name}`: Gets a schema.
- `pubsub.projects.topics.create` — `PUT /v1/{name}`: Creates the given topic with the given name.
- `pubsub.projects.schemas.delete` — `DELETE /v1/{name}`: Deletes a schema.
- `pubsub.projects.topics.patch` — `PATCH /v1/{name}`: Updates an existing topic by updating the fields specified in the update mask.
- `pubsub.projects.schemas.commit` — `POST /v1/{name}:commit`: Commits a new schema revision to an existing schema.
- `pubsub.projects.schemas.deleteRevision` — `DELETE /v1/{name}:deleteRevision`: Deletes a specific schema revision.
- `pubsub.projects.schemas.listRevisions` — `GET /v1/{name}:listRevisions`: Lists all schema revisions for the named schema.
- `pubsub.projects.schemas.rollback` — `POST /v1/{name}:rollback`: Creates a new schema revision that is a copy of the provided revisionid.
- `pubsub.projects.schemas.list` — `GET /v1/{parent}/schemas`: Lists schemas in a project.
- `pubsub.projects.schemas.create` — `POST /v1/{parent}/schemas`: Creates a schema.
- `pubsub.projects.schemas.validate` — `POST /v1/{parent}/schemas:validate`: Validates a schema.
- `pubsub.projects.schemas.validateMessage` — `POST /v1/{parent}/schemas:validateMessage`: Validates a message against a schema.
- `pubsub.projects.snapshots.list` — `GET /v1/{project}/snapshots`: Lists the existing snapshots.
- `pubsub.projects.subscriptions.list` — `GET /v1/{project}/subscriptions`: Lists matching subscriptions.
- `pubsub.projects.topics.list` — `GET /v1/{project}/topics`: Lists matching topics.
- `pubsub.projects.topics.getIamPolicy` — `GET /v1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `pubsub.projects.topics.setIamPolicy` — `POST /v1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `pubsub.projects.topics.testIamPermissions` — `POST /v1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.
- `pubsub.projects.snapshots.get` — `GET /v1/{snapshot}`: Gets the configuration details of a snapshot.
- `pubsub.projects.snapshots.delete` — `DELETE /v1/{snapshot}`: Removes an existing snapshot.
- `pubsub.projects.subscriptions.get` — `GET /v1/{subscription}`: Gets the configuration details of a subscription.
- `pubsub.projects.subscriptions.delete` — `DELETE /v1/{subscription}`: Deletes an existing subscription.
- `pubsub.projects.subscriptions.acknowledge` — `POST /v1/{subscription}:acknowledge`: Acknowledges the messages associated with the ackids in the AcknowledgeRequest.
- `pubsub.projects.subscriptions.detach` — `POST /v1/{subscription}:detach`: Detaches a subscription from this topic.
- `pubsub.projects.subscriptions.modifyAckDeadline` — `POST /v1/{subscription}:modifyAckDeadline`: Modifies the ack deadline for a specific message.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-pubsub-v1-openapi/`.
