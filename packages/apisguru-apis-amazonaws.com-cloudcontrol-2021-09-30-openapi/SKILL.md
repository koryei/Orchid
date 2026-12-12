---
name: apisguru-apis-amazonaws-com-cloudcontrol-2021-09-30-openapi
description: Call the AWS Cloud Control API API (version 2021-09-30, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-cloudcontrol-2021-09-30-openapi. Use when a task mentions AWS Cloud Control API or operations such as CancelResourceRequest, CreateResource, DeleteResource.
---

# AWS Cloud Control API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Cloud Control API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-cloudcontrol-2021-09-30-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-cloudcontrol-2021-09-30-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://cloudcontrolapi.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (8)

- `CancelResourceRequest` — `POST /#X-Amz-Target=CloudApiService.CancelResourceRequest`: Cancels the specified resource operation request.
- `CreateResource` — `POST /#X-Amz-Target=CloudApiService.CreateResource`: Creates the specified resource.
- `DeleteResource` — `POST /#X-Amz-Target=CloudApiService.DeleteResource`: Deletes the specified resource.
- `GetResource` — `POST /#X-Amz-Target=CloudApiService.GetResource`: Returns information about the current state of the specified resource.
- `GetResourceRequestStatus` — `POST /#X-Amz-Target=CloudApiService.GetResourceRequestStatus`: Returns the current status of a resource operation request.
- `ListResourceRequests` — `POST /#X-Amz-Target=CloudApiService.ListResourceRequests`: Returns existing resource operation requests.
- `ListResources` — `POST /#X-Amz-Target=CloudApiService.ListResources`: Returns information about the specified resources.
- `UpdateResource` — `POST /#X-Amz-Target=CloudApiService.UpdateResource`: Updates the specified property values in the resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-cloudcontrol-2021-09-30-openapi/`.
