---
name: apisguru-apis-amazonaws-com-iotfleethub-2020-11-03-openapi
description: Call the AWS IoT Fleet Hub API (version 2020-11-03, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-iotfleethub-2020-11-03-openapi. Use when a task mentions AWS IoT Fleet Hub or operations such as ListApplications, CreateApplication, DescribeApplication.
---

# AWS IoT Fleet Hub

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS IoT Fleet Hub API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-iotfleethub-2020-11-03-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-iotfleethub-2020-11-03-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.fleethub.iot.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (8)

- `ListApplications` — `GET /applications`: Gets a list of Fleet Hub for AWS IoT Device Management web applications for the current account.
- `CreateApplication` — `POST /applications`: Creates a Fleet Hub for AWS IoT Device Management web application.
- `DescribeApplication` — `GET /applications/{applicationId}`: Gets information about a Fleet Hub for AWS IoT Device Management web application.
- `DeleteApplication` — `DELETE /applications/{applicationId}`: Deletes a Fleet Hub for AWS IoT Device Management web application.
- `UpdateApplication` — `PATCH /applications/{applicationId}`: Updates information about a Fleet Hub for a AWS IoT Device Management web application.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Lists the tags for the specified resource.
- `TagResource` — `POST /tags/{resourceArn}`: Adds to or modifies the tags of the specified resource.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Removes the specified tags (metadata) from the resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-iotfleethub-2020-11-03-openapi/`.
