---
name: apisguru-apis-amazonaws-com-mediastore-2017-09-01-openapi
description: Call the AWS Elemental MediaStore API (version 2017-09-01, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-mediastore-2017-09-01-openapi. Use when a task mentions AWS Elemental MediaStore or operations such as CreateContainer, DeleteContainer, DeleteContainerPolicy.
---

# AWS Elemental MediaStore

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Elemental MediaStore API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-mediastore-2017-09-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-mediastore-2017-09-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://mediastore.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (21)

- `CreateContainer` — `POST /#X-Amz-Target=MediaStore_20170901.CreateContainer`: Creates a storage container to hold objects.
- `DeleteContainer` — `POST /#X-Amz-Target=MediaStore_20170901.DeleteContainer`: Deletes the specified container.
- `DeleteContainerPolicy` — `POST /#X-Amz-Target=MediaStore_20170901.DeleteContainerPolicy`: Deletes the access policy that is associated with the specified container.
- `DeleteCorsPolicy` — `POST /#X-Amz-Target=MediaStore_20170901.DeleteCorsPolicy`: Deletes the cross-origin resource sharing (CORS) configuration information that is set for the…
- `DeleteLifecyclePolicy` — `POST /#X-Amz-Target=MediaStore_20170901.DeleteLifecyclePolicy`: Removes an object lifecycle policy from a container.
- `DeleteMetricPolicy` — `POST /#X-Amz-Target=MediaStore_20170901.DeleteMetricPolicy`: Deletes the metric policy that is associated with the specified container.
- `DescribeContainer` — `POST /#X-Amz-Target=MediaStore_20170901.DescribeContainer`: Retrieves the properties of the requested container.
- `GetContainerPolicy` — `POST /#X-Amz-Target=MediaStore_20170901.GetContainerPolicy`: Retrieves the access policy for the specified container.
- `GetCorsPolicy` — `POST /#X-Amz-Target=MediaStore_20170901.GetCorsPolicy`: Returns the cross-origin resource sharing (CORS) configuration information that is set for the…
- `GetLifecyclePolicy` — `POST /#X-Amz-Target=MediaStore_20170901.GetLifecyclePolicy`: Retrieves the object lifecycle policy that is assigned to a container.
- `GetMetricPolicy` — `POST /#X-Amz-Target=MediaStore_20170901.GetMetricPolicy`: Returns the metric policy for the specified container.
- `ListContainers` — `POST /#X-Amz-Target=MediaStore_20170901.ListContainers`: Lists the properties of all containers in AWS Elemental MediaStore.
- `ListTagsForResource` — `POST /#X-Amz-Target=MediaStore_20170901.ListTagsForResource`: Returns a list of the tags assigned to the specified container.
- `PutContainerPolicy` — `POST /#X-Amz-Target=MediaStore_20170901.PutContainerPolicy`: Creates an access policy for the specified container to restrict the users and clients that can…
- `PutCorsPolicy` — `POST /#X-Amz-Target=MediaStore_20170901.PutCorsPolicy`: Sets the cross-origin resource sharing (CORS) configuration on a container so that the container…
- `PutLifecyclePolicy` — `POST /#X-Amz-Target=MediaStore_20170901.PutLifecyclePolicy`: Writes an object lifecycle policy to a container.
- `PutMetricPolicy` — `POST /#X-Amz-Target=MediaStore_20170901.PutMetricPolicy`: The metric policy that you want to add to the container.
- `StartAccessLogging` — `POST /#X-Amz-Target=MediaStore_20170901.StartAccessLogging`: Starts access logging on the specified container.
- `StopAccessLogging` — `POST /#X-Amz-Target=MediaStore_20170901.StopAccessLogging`: Stops access logging on the specified container.
- `TagResource` — `POST /#X-Amz-Target=MediaStore_20170901.TagResource`: Adds tags to the specified AWS Elemental MediaStore container.
- `UntagResource` — `POST /#X-Amz-Target=MediaStore_20170901.UntagResource`: Removes tags from the specified container.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-mediastore-2017-09-01-openapi/`.
