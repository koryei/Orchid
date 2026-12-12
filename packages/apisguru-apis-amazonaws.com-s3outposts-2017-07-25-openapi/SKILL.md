---
name: apisguru-apis-amazonaws-com-s3outposts-2017-07-25-openapi
description: Call the Amazon S3 on Outposts API (version 2017-07-25, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-s3outposts-2017-07-25-openapi. Use when a task mentions Amazon S3 on Outposts or operations such as CreateEndpoint, DeleteEndpoint, ListEndpoints.
---

# Amazon S3 on Outposts

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon S3 on Outposts API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-s3outposts-2017-07-25-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-s3outposts-2017-07-25-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://s3-outposts.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (5)

- `CreateEndpoint` — `POST /S3Outposts/CreateEndpoint`: Creates an endpoint and associates it with the specified Outpost.
- `DeleteEndpoint` — `DELETE /S3Outposts/DeleteEndpoint#endpointId&outpostId`: Deletes an endpoint.
- `ListEndpoints` — `GET /S3Outposts/ListEndpoints`: Lists endpoints associated with the specified Outpost.
- `ListOutpostsWithS3` — `GET /S3Outposts/ListOutpostsWithS3`: Lists the Outposts with S3 on Outposts capacity for your Amazon Web Services account.
- `ListSharedEndpoints` — `GET /S3Outposts/ListSharedEndpoints#outpostId`: Lists all endpoints associated with an Outpost that has been shared by Amazon Web Services…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-s3outposts-2017-07-25-openapi/`.
