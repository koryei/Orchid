---
name: apisguru-apis-amazonaws-com-appstream-2016-12-01-openapi
description: Call the Amazon AppStream API (version 2016-12-01, 75 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-appstream-2016-12-01-openapi. Use when a task mentions Amazon AppStream or operations such as AssociateAppBlockBuilderAppBlock, AssociateApplicationFleet, AssociateApplicationToEntitlement.
---

# Amazon AppStream

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon AppStream API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-appstream-2016-12-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-appstream-2016-12-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://appstream2.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 75 shown)

- `AssociateAppBlockBuilderAppBlock` — `POST /#X-Amz-Target=PhotonAdminProxyService.AssociateAppBlockBuilderAppBlock`: Associates the specified app block builder with the specified app block.
- `AssociateApplicationFleet` — `POST /#X-Amz-Target=PhotonAdminProxyService.AssociateApplicationFleet`: Associates the specified application with the specified fleet.
- `AssociateApplicationToEntitlement` — `POST /#X-Amz-Target=PhotonAdminProxyService.AssociateApplicationToEntitlement`: Associates an application to entitle.
- `AssociateFleet` — `POST /#X-Amz-Target=PhotonAdminProxyService.AssociateFleet`: Associates the specified fleet with the specified stack.
- `BatchAssociateUserStack` — `POST /#X-Amz-Target=PhotonAdminProxyService.BatchAssociateUserStack`: Associates the specified users with the specified stacks.
- `BatchDisassociateUserStack` — `POST /#X-Amz-Target=PhotonAdminProxyService.BatchDisassociateUserStack`: Disassociates the specified users from the specified stacks.
- `CopyImage` — `POST /#X-Amz-Target=PhotonAdminProxyService.CopyImage`: Copies the image within the same region or to a new region within the same AWS account.
- `CreateAppBlock` — `POST /#X-Amz-Target=PhotonAdminProxyService.CreateAppBlock`: Creates an app block.
- `CreateAppBlockBuilder` — `POST /#X-Amz-Target=PhotonAdminProxyService.CreateAppBlockBuilder`: Creates an app block builder.
- `CreateAppBlockBuilderStreamingURL` — `POST /#X-Amz-Target=PhotonAdminProxyService.CreateAppBlockBuilderStreamingURL`: Creates a URL to start a create app block builder streaming session.
- `CreateApplication` — `POST /#X-Amz-Target=PhotonAdminProxyService.CreateApplication`: Creates an application.
- `CreateDirectoryConfig` — `POST /#X-Amz-Target=PhotonAdminProxyService.CreateDirectoryConfig`: Creates a Directory Config object in AppStream 2.0.
- `CreateEntitlement` — `POST /#X-Amz-Target=PhotonAdminProxyService.CreateEntitlement`: Creates a new entitlement.
- `CreateFleet` — `POST /#X-Amz-Target=PhotonAdminProxyService.CreateFleet`: Creates a fleet.
- `CreateImageBuilder` — `POST /#X-Amz-Target=PhotonAdminProxyService.CreateImageBuilder`: Creates an image builder.
- `CreateImageBuilderStreamingURL` — `POST /#X-Amz-Target=PhotonAdminProxyService.CreateImageBuilderStreamingURL`: Creates a URL to start an image builder streaming session.
- `CreateStack` — `POST /#X-Amz-Target=PhotonAdminProxyService.CreateStack`: Creates a stack to start streaming applications to users.
- `CreateStreamingURL` — `POST /#X-Amz-Target=PhotonAdminProxyService.CreateStreamingURL`: Creates a temporary URL to start an AppStream 2.0 streaming session for the specified user.
- `CreateUpdatedImage` — `POST /#X-Amz-Target=PhotonAdminProxyService.CreateUpdatedImage`: Creates a new image with the latest Windows operating system updates, driver updates, and…
- `CreateUsageReportSubscription` — `POST /#X-Amz-Target=PhotonAdminProxyService.CreateUsageReportSubscription`: Creates a usage report subscription.
- `CreateUser` — `POST /#X-Amz-Target=PhotonAdminProxyService.CreateUser`: Creates a new user in the user pool.
- `DeleteAppBlock` — `POST /#X-Amz-Target=PhotonAdminProxyService.DeleteAppBlock`: Deletes an app block.
- `DeleteAppBlockBuilder` — `POST /#X-Amz-Target=PhotonAdminProxyService.DeleteAppBlockBuilder`: Deletes an app block builder.
- `DeleteApplication` — `POST /#X-Amz-Target=PhotonAdminProxyService.DeleteApplication`: Deletes an application.
- `DeleteDirectoryConfig` — `POST /#X-Amz-Target=PhotonAdminProxyService.DeleteDirectoryConfig`: Deletes the specified Directory Config object from AppStream 2.0.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-appstream-2016-12-01-openapi/`.
