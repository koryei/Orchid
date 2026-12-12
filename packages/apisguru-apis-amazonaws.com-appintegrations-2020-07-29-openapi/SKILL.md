---
name: apisguru-apis-amazonaws-com-appintegrations-2020-07-29-openapi
description: Call the Amazon AppIntegrations Service API (version 2020-07-29, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-appintegrations-2020-07-29-openapi. Use when a task mentions Amazon AppIntegrations Service or operations such as ListDataIntegrations, CreateDataIntegration, ListEventIntegrations.
---

# Amazon AppIntegrations Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon AppIntegrations Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-appintegrations-2020-07-29-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-appintegrations-2020-07-29-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://app-integrations.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (15)

- `ListDataIntegrations` — `GET /dataIntegrations`: Returns a paginated list of DataIntegrations in the account.
- `CreateDataIntegration` — `POST /dataIntegrations`: Creates and persists a DataIntegration resource.
- `ListEventIntegrations` — `GET /eventIntegrations`: Returns a paginated list of event integrations in the account.
- `CreateEventIntegration` — `POST /eventIntegrations`: Creates an EventIntegration, given a specified name, description, and a reference to an Amazon…
- `GetDataIntegration` — `GET /dataIntegrations/{Identifier}`: Returns information about the DataIntegration.
- `DeleteDataIntegration` — `DELETE /dataIntegrations/{Identifier}`: Deletes the DataIntegration.
- `UpdateDataIntegration` — `PATCH /dataIntegrations/{Identifier}`: Updates the description of a DataIntegration.
- `GetEventIntegration` — `GET /eventIntegrations/{Name}`: Returns information about the event integration.
- `DeleteEventIntegration` — `DELETE /eventIntegrations/{Name}`: Deletes the specified existing event integration.
- `UpdateEventIntegration` — `PATCH /eventIntegrations/{Name}`: Updates the description of an event integration.
- `ListDataIntegrationAssociations` — `GET /dataIntegrations/{Identifier}/associations`: Returns a paginated list of DataIntegration associations in the account.
- `ListEventIntegrationAssociations` — `GET /eventIntegrations/{Name}/associations`: Returns a paginated list of event integration associations in the account.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Lists the tags for the specified resource.
- `TagResource` — `POST /tags/{resourceArn}`: Adds the specified tags to the specified resource.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Removes the specified tags from the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-appintegrations-2020-07-29-openapi/`.
