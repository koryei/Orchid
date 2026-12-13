---
name: apisguru-apis-amazonaws-com-marketplace-catalog-2018-09-17-5d988
description: Call the AWS Marketplace Catalog Service API (version 2018-09-17, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-marketplace-catalog-2018-09-17-openapi. Use when a task mentions AWS Marketplace Catalog Service or operations such as CancelChangeSet, DeleteResourcePolicy, DescribeChangeSet.
---

# AWS Marketplace Catalog Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Marketplace Catalog Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-marketplace-catalog-2018-09-17-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-marketplace-catalog-2018-09-17-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://catalog.marketplace.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (12)

- `CancelChangeSet` — `PATCH /CancelChangeSet#catalog&changeSetId`: Used to cancel an open change request.
- `DeleteResourcePolicy` — `DELETE /DeleteResourcePolicy#resourceArn`: Deletes a resource-based policy on an Entity that is identified by its resource ARN.
- `DescribeChangeSet` — `GET /DescribeChangeSet#catalog&changeSetId`: Provides information about a given change set.
- `DescribeEntity` — `GET /DescribeEntity#catalog&entityId`: Returns the metadata and content of the entity.
- `GetResourcePolicy` — `GET /GetResourcePolicy#resourceArn`: Gets a resource-based policy of an Entity that is identified by its resource ARN.
- `ListChangeSets` — `POST /ListChangeSets`: Returns the list of change sets owned by the account being used to make the call.
- `ListEntities` — `POST /ListEntities`: Provides the list of entities of a given type.
- `ListTagsForResource` — `POST /ListTagsForResource`: Lists all tags that have been added to a resource (either an entity or change set ).
- `PutResourcePolicy` — `POST /PutResourcePolicy`: Attaches a resource-based policy to an Entity.
- `StartChangeSet` — `POST /StartChangeSet`: Allows you to request changes for your entities.
- `TagResource` — `POST /TagResource`: Tags a resource (either an entity or change set ).
- `UntagResource` — `POST /UntagResource`: Removes a tag or list of tags from a resource (either an entity or change set ).

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-marketplace-catalog-2018-09-17-openapi/`.
