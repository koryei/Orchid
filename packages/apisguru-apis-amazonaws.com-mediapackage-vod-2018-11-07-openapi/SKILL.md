---
name: apisguru-apis-amazonaws-com-mediapackage-vod-2018-11-07-openapi
description: Call the AWS Elemental MediaPackage VOD API (version 2018-11-07, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-mediapackage-vod-2018-11-07-openapi. Use when a task mentions AWS Elemental MediaPackage VOD or operations such as ConfigureLogs, ListAssets, CreateAsset.
---

# AWS Elemental MediaPackage VOD

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Elemental MediaPackage VOD API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-mediapackage-vod-2018-11-07-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-mediapackage-vod-2018-11-07-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://mediapackage-vod.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (17)

- `ConfigureLogs` — `PUT /packaging_groups/{id}/configure_logs`: Changes the packaging group's properities to configure log subscription
- `ListAssets` — `GET /assets`: Returns a collection of MediaPackage VOD Asset resources.
- `CreateAsset` — `POST /assets`: Creates a new MediaPackage VOD Asset resource.
- `ListPackagingConfigurations` — `GET /packaging_configurations`: Returns a collection of MediaPackage VOD PackagingConfiguration resources.
- `CreatePackagingConfiguration` — `POST /packaging_configurations`: Creates a new MediaPackage VOD PackagingConfiguration resource.
- `ListPackagingGroups` — `GET /packaging_groups`: Returns a collection of MediaPackage VOD PackagingGroup resources.
- `CreatePackagingGroup` — `POST /packaging_groups`: Creates a new MediaPackage VOD PackagingGroup resource.
- `DescribeAsset` — `GET /assets/{id}`: Returns a description of a MediaPackage VOD Asset resource.
- `DeleteAsset` — `DELETE /assets/{id}`: Deletes an existing MediaPackage VOD Asset resource.
- `DescribePackagingConfiguration` — `GET /packaging_configurations/{id}`: Returns a description of a MediaPackage VOD PackagingConfiguration resource.
- `DeletePackagingConfiguration` — `DELETE /packaging_configurations/{id}`: Deletes a MediaPackage VOD PackagingConfiguration resource.
- `DescribePackagingGroup` — `GET /packaging_groups/{id}`: Returns a description of a MediaPackage VOD PackagingGroup resource.
- `UpdatePackagingGroup` — `PUT /packaging_groups/{id}`: Updates a specific packaging group.
- `DeletePackagingGroup` — `DELETE /packaging_groups/{id}`: Deletes a MediaPackage VOD PackagingGroup resource.
- `ListTagsForResource` — `GET /tags/{resource-arn}`: Returns a list of the tags assigned to the specified resource.
- `TagResource` — `POST /tags/{resource-arn}`: Adds tags to the specified resource.
- `UntagResource` — `DELETE /tags/{resource-arn}#tagKeys`: Removes tags from the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-mediapackage-vod-2018-11-07-openapi/`.
