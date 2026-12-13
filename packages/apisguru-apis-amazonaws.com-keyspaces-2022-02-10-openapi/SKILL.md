---
name: apisguru-apis-amazonaws-com-keyspaces-2022-02-10-openapi
description: Call the Amazon Keyspaces API (version 2022-02-10, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-keyspaces-2022-02-10-openapi. Use when a task mentions Amazon Keyspaces or operations such as CreateKeyspace, CreateTable, DeleteKeyspace.
---

# Amazon Keyspaces

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Keyspaces API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-keyspaces-2022-02-10-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-keyspaces-2022-02-10-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://cassandra.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (13)

- `CreateKeyspace` — `POST /#X-Amz-Target=KeyspacesService.CreateKeyspace`: The CreateKeyspace operation adds a new keyspace to your account.
- `CreateTable` — `POST /#X-Amz-Target=KeyspacesService.CreateTable`: The CreateTable operation adds a new table to the specified keyspace.
- `DeleteKeyspace` — `POST /#X-Amz-Target=KeyspacesService.DeleteKeyspace`: The DeleteKeyspace operation deletes a keyspace and all of its tables.
- `DeleteTable` — `POST /#X-Amz-Target=KeyspacesService.DeleteTable`: The DeleteTable operation deletes a table and all of its data.
- `GetKeyspace` — `POST /#X-Amz-Target=KeyspacesService.GetKeyspace`: Returns the name and the Amazon Resource Name (ARN) of the specified table.
- `GetTable` — `POST /#X-Amz-Target=KeyspacesService.GetTable`: Returns information about the table, including the table's name and current status, the keyspace…
- `ListKeyspaces` — `POST /#X-Amz-Target=KeyspacesService.ListKeyspaces`: Returns a list of keyspaces.
- `ListTables` — `POST /#X-Amz-Target=KeyspacesService.ListTables`: Returns a list of tables for a specified keyspace.
- `ListTagsForResource` — `POST /#X-Amz-Target=KeyspacesService.ListTagsForResource`: Returns a list of all tags associated with the specified Amazon Keyspaces resource.
- `RestoreTable` — `POST /#X-Amz-Target=KeyspacesService.RestoreTable`: Restores the specified table to the specified point in time within the earliestrestorabletimestamp…
- `TagResource` — `POST /#X-Amz-Target=KeyspacesService.TagResource`: Associates a set of tags with a Amazon Keyspaces resource.
- `UntagResource` — `POST /#X-Amz-Target=KeyspacesService.UntagResource`: Removes the association of tags from a Amazon Keyspaces resource.
- `UpdateTable` — `POST /#X-Amz-Target=KeyspacesService.UpdateTable`: Adds new columns to the table or updates one of the table's settings, for example capacity mode…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-keyspaces-2022-02-10-openapi/`.
