---
name: apisguru-apis-googleapis-com-cloudsearch-v1-openapi
description: Call the Cloud Search API API (version v1, 44 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudsearch-v1-openapi. Use when a task mentions Cloud Search API or operations such as cloudsearch.debug.datasources.items.searchByViewUrl, cloudsearch.debug.datasources.items.checkAccess, cloudsearch.debug.identitysources.items.listForunmappedidentity.
---

# Cloud Search API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Search API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudsearch-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudsearch-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudsearch.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 44 shown)

- `cloudsearch.debug.datasources.items.searchByViewUrl` — `POST /v1/debug/{name}/items:searchByViewUrl`: Fetches the item whose viewUrl exactly matches that of the URL provided in the request.
- `cloudsearch.debug.datasources.items.checkAccess` — `POST /v1/debug/{name}:checkAccess`: Checks whether an item is accessible by specified principal.
- `cloudsearch.debug.identitysources.items.listForunmappedidentity` — `GET /v1/debug/{parent}/items:forunmappedidentity`: Lists names of items associated with an unmapped identity.
- `cloudsearch.debug.identitysources.unmappedids.list` — `GET /v1/debug/{parent}/unmappedids`: Lists unmapped user identities for an identity source.
- `cloudsearch.indexing.datasources.items.get` — `GET /v1/indexing/{name}`: Gets Item resource by item name.
- `cloudsearch.indexing.datasources.items.delete` — `DELETE /v1/indexing/{name}`: Deletes Item resource for the specified resource name.
- `cloudsearch.indexing.datasources.items.list` — `GET /v1/indexing/{name}/items`: Lists all or a subset of Item resources.
- `cloudsearch.indexing.datasources.items.deleteQueueItems` — `POST /v1/indexing/{name}/items:deleteQueueItems`: Deletes all items in a queue.
- `cloudsearch.indexing.datasources.items.poll` — `POST /v1/indexing/{name}/items:poll`: Polls for unreserved items from the indexing queue and marks a set as reserved, starting with…
- `cloudsearch.indexing.datasources.items.unreserve` — `POST /v1/indexing/{name}/items:unreserve`: Unreserves all items from a queue, making them all eligible to be polled.
- `cloudsearch.indexing.datasources.getSchema` — `GET /v1/indexing/{name}/schema`: Gets the schema of a data source.
- `cloudsearch.indexing.datasources.updateSchema` — `PUT /v1/indexing/{name}/schema`: Updates the schema of a data source.
- `cloudsearch.indexing.datasources.deleteSchema` — `DELETE /v1/indexing/{name}/schema`: Deletes the schema of a data source.
- `cloudsearch.indexing.datasources.items.index` — `POST /v1/indexing/{name}:index`: Updates Item ACL, metadata, and content.
- `cloudsearch.indexing.datasources.items.push` — `POST /v1/indexing/{name}:push`: Pushes an item onto a queue for later polling and updating.
- `cloudsearch.indexing.datasources.items.upload` — `POST /v1/indexing/{name}:upload`: Creates an upload session for uploading item content.
- `cloudsearch.media.upload` — `POST /v1/media/{resourceName}`: Uploads media for indexing.
- `cloudsearch.query.search` — `POST /v1/query/search`: The Cloud Search Query API provides the search method, which returns the most relevant results…
- `cloudsearch.query.sources.list` — `GET /v1/query/sources`: Returns list of sources that user can use for Search and Suggest APIs.
- `cloudsearch.query.suggest` — `POST /v1/query/suggest`: Provides suggestions for autocompleting the query.
- `cloudsearch.query.removeActivity` — `POST /v1/query:removeActivity`: Provides functionality to remove logged activity for a user.
- `cloudsearch.settings.getCustomer` — `GET /v1/settings/customer`: Get customer settings.
- `cloudsearch.settings.updateCustomer` — `PATCH /v1/settings/customer`: Update customer settings.
- `cloudsearch.settings.datasources.list` — `GET /v1/settings/datasources`: Lists datasources.
- `cloudsearch.settings.datasources.create` — `POST /v1/settings/datasources`: Creates a datasource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudsearch-v1-openapi/`.
