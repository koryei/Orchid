---
name: apisguru-apis-amazonaws-com-resource-explorer-2-2022-07-28-7c474
description: Call the AWS Resource Explorer API (version 2022-07-28, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-resource-explorer-2-2022-07-28-openapi. Use when a task mentions AWS Resource Explorer or operations such as AssociateDefaultView, BatchGetView, CreateIndex.
---

# AWS Resource Explorer

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Resource Explorer API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-resource-explorer-2-2022-07-28-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-resource-explorer-2-2022-07-28-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://resource-explorer-2.{region}.api.aws`.
4. Authentication: API key (`hmac`).

## Operations (19)

- `AssociateDefaultView` — `POST /AssociateDefaultView`: Sets the specified view as the default for the Amazon Web Services Region in which you call this…
- `BatchGetView` — `POST /BatchGetView`: Retrieves details about a list of views.
- `CreateIndex` — `POST /CreateIndex`: Turns on Amazon Web Services Resource Explorer in the Amazon Web Services Region in which you…
- `CreateView` — `POST /CreateView`: Creates a view that users can query by using the Search operation.
- `DeleteIndex` — `POST /DeleteIndex`: Deletes the specified index and turns off Amazon Web Services Resource Explorer in the specified…
- `DeleteView` — `POST /DeleteView`: Deletes the specified view.
- `DisassociateDefaultView` — `POST /DisassociateDefaultView`: After you call this operation, the affected Amazon Web Services Region no longer has a default view.
- `GetDefaultView` — `POST /GetDefaultView`: Retrieves the Amazon Resource Name (ARN) of the view that is the default for the Amazon Web…
- `GetIndex` — `POST /GetIndex`: Retrieves details about the Amazon Web Services Resource Explorer index in the Amazon Web Services…
- `GetView` — `POST /GetView`: Retrieves details of the specified view.
- `ListIndexes` — `POST /ListIndexes`: Retrieves a list of all of the indexes in Amazon Web Services Regions that are currently…
- `ListSupportedResourceTypes` — `POST /ListSupportedResourceTypes`: Retrieves a list of all resource types currently supported by Amazon Web Services Resource Explorer.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Lists the tags that are attached to the specified resource.
- `TagResource` — `POST /tags/{resourceArn}`: Adds one or more tag key and value pairs to an Amazon Web Services Resource Explorer view or index.
- `ListViews` — `POST /ListViews`: Lists the Amazon resource names (ARNs) of the views available in the Amazon Web Services Region in…
- `Search` — `POST /Search`: Searches for resources and displays details about all resources that match the specified criteria.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Removes one or more tag key and value pairs from an Amazon Web Services Resource Explorer view or…
- `UpdateIndexType` — `POST /UpdateIndexType`: Changes the type of the index from one of the following types to the other.
- `UpdateView` — `POST /UpdateView`: Modifies some of the details of a view.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-resource-explorer-2-2022-07-28-openapi/`.
