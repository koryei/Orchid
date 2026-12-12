---
name: apisguru-apis-googleapis-com-discoveryengine-v1alpha-openapi
description: Call the Discovery Engine API API (version v1alpha, 44 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-discoveryengine-v1alpha-openapi. Use when a task mentions Discovery Engine API or operations such as discoveryengine.projects.locations.dataStores.completeQuery, discoveryengine.projects.locations.collections.dataStores.trainCustomModel, discoveryengine.locations.lookupWidgetConfig.
---

# Discovery Engine API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Discovery Engine API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-discoveryengine-v1alpha-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-discoveryengine-v1alpha-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://discoveryengine.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 44 shown)

- `discoveryengine.projects.locations.dataStores.completeQuery` — `GET /v1alpha/{dataStore}:completeQuery`: Completes the specified user input with keyword suggestions.
- `discoveryengine.projects.locations.collections.dataStores.trainCustomModel` — `POST /v1alpha/{dataStore}:trainCustomModel`: Trains a custom model.
- `discoveryengine.locations.lookupWidgetConfig` — `POST /v1alpha/{location}/lookupWidgetConfig`: Gets the Widget Config using the uuid.
- `discoveryengine.locations.widgetCompleteQuery` — `POST /v1alpha/{location}/widgetCompleteQuery`: Performs a user input completion with keyword suggestion.
- `discoveryengine.locations.widgetConverseConversation` — `POST /v1alpha/{location}/widgetConverseConversation`: Converse a conversation with Widget.
- `discoveryengine.locations.widgetSearch` — `POST /v1alpha/{location}/widgetSearch`: Performs a search.
- `discoveryengine.projects.locations.estimateDataSize` — `POST /v1alpha/{location}:estimateDataSize`: Estimates the data size to be used by a customer.
- `discoveryengine.projects.operations.get` — `GET /v1alpha/{name}`: Gets the latest state of a long-running operation.
- `discoveryengine.projects.locations.dataStores.siteSearchEngine.targetSites.delete` — `DELETE /v1alpha/{name}`: Deletes a TargetSite.
- `discoveryengine.projects.locations.dataStores.siteSearchEngine.targetSites.patch` — `PATCH /v1alpha/{name}`: Updates a TargetSite.
- `discoveryengine.projects.operations.list` — `GET /v1alpha/{name}/operations`: Lists operations that match the specified filter in the request.
- `discoveryengine.projects.locations.dataStores.conversations.converse` — `POST /v1alpha/{name}:converse`: Converses a conversation.
- `discoveryengine.projects.locations.collections.engines.pause` — `POST /v1alpha/{name}:pause`: Pauses the training of an existing engine.
- `discoveryengine.projects.locations.collections.engines.resume` — `POST /v1alpha/{name}:resume`: Resumes the training of an existing engine.
- `discoveryengine.projects.locations.collections.engines.tune` — `POST /v1alpha/{name}:tune`: Tunes an existing engine.
- `discoveryengine.projects.locations.dataStores.conversations.list` — `GET /v1alpha/{parent}/conversations`: Lists all Conversations by their parent DataStore.
- `discoveryengine.projects.locations.dataStores.conversations.create` — `POST /v1alpha/{parent}/conversations`: Creates a Conversation.
- `discoveryengine.projects.locations.dataStores.list` — `GET /v1alpha/{parent}/dataStores`: Lists all the DataStores associated with the project.
- `discoveryengine.projects.locations.dataStores.create` — `POST /v1alpha/{parent}/dataStores`: Creates a DataStore.
- `discoveryengine.projects.locations.dataStores.branches.documents.list` — `GET /v1alpha/{parent}/documents`: Gets a list of Documents.
- `discoveryengine.projects.locations.dataStores.branches.documents.create` — `POST /v1alpha/{parent}/documents`: Creates a Document.
- `discoveryengine.projects.locations.dataStores.branches.documents.import` — `POST /v1alpha/{parent}/documents:import`: Bulk import of multiple Documents.
- `discoveryengine.projects.locations.dataStores.branches.documents.purge` — `POST /v1alpha/{parent}/documents:purge`: Permanently deletes all selected Documents in a branch.
- `discoveryengine.projects.locations.collections.engines.list` — `GET /v1alpha/{parent}/engines`: Lists all the Engines associated with the project.
- `discoveryengine.projects.locations.collections.engines.create` — `POST /v1alpha/{parent}/engines`: Creates a Engine.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-discoveryengine-v1alpha-openapi/`.
