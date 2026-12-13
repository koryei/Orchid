---
name: apisguru-apis-amazonaws-com-mediastore-data-2017-09-01-openapi
description: Call the AWS Elemental MediaStore Data Plane API (version 2017-09-01, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-mediastore-data-2017-09-01-openapi. Use when a task mentions AWS Elemental MediaStore Data Plane or operations such as GetObject, PutObject, DeleteObject.
---

# AWS Elemental MediaStore Data Plane

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Elemental MediaStore Data Plane API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-mediastore-data-2017-09-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-mediastore-data-2017-09-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://data.mediastore.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (5)

- `GetObject` — `GET /{Path}`: Downloads the object at the specified path.
- `PutObject` — `PUT /{Path}`: Uploads an object to the specified path.
- `DeleteObject` — `DELETE /{Path}`: Deletes an object at the specified path.
- `DescribeObject` — `HEAD /{Path}`: Gets the headers for an object at the specified path.
- `ListItems` — `GET /`: Provides a list of metadata entries about folders and objects in the specified folder.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-mediastore-data-2017-09-01-openapi/`.
