---
name: apisguru-apis-amazonaws-com-workspaces-2015-04-08-openapi
description: Call the Amazon WorkSpaces API (version 2015-04-08, 65 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-workspaces-2015-04-08-openapi. Use when a task mentions Amazon WorkSpaces or operations such as AssociateConnectionAlias, AssociateIpGroups, AuthorizeIpRules.
---

# Amazon WorkSpaces

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon WorkSpaces API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-workspaces-2015-04-08-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-workspaces-2015-04-08-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://workspaces.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 65 shown)

- `AssociateConnectionAlias` — `POST /#X-Amz-Target=WorkspacesService.AssociateConnectionAlias`: Associates the specified connection alias with the specified directory to enable cross-Region…
- `AssociateIpGroups` — `POST /#X-Amz-Target=WorkspacesService.AssociateIpGroups`: Associates the specified IP access control group with the specified directory.
- `AuthorizeIpRules` — `POST /#X-Amz-Target=WorkspacesService.AuthorizeIpRules`: Adds one or more rules to the specified IP access control group.
- `CopyWorkspaceImage` — `POST /#X-Amz-Target=WorkspacesService.CopyWorkspaceImage`: Copies the specified image from the specified Region to the current Region.
- `CreateConnectClientAddIn` — `POST /#X-Amz-Target=WorkspacesService.CreateConnectClientAddIn`: Creates a client-add-in for Amazon Connect within a directory.
- `CreateConnectionAlias` — `POST /#X-Amz-Target=WorkspacesService.CreateConnectionAlias`: Creates the specified connection alias for use with cross-Region redirection.
- `CreateIpGroup` — `POST /#X-Amz-Target=WorkspacesService.CreateIpGroup`: Creates an IP access control group.
- `CreateStandbyWorkspaces` — `POST /#X-Amz-Target=WorkspacesService.CreateStandbyWorkspaces`: Creates a standby WorkSpace in a secondary Region.
- `CreateTags` — `POST /#X-Amz-Target=WorkspacesService.CreateTags`: Creates the specified tags for the specified WorkSpaces resource.
- `CreateUpdatedWorkspaceImage` — `POST /#X-Amz-Target=WorkspacesService.CreateUpdatedWorkspaceImage`: Creates a new updated WorkSpace image based on the specified source image.
- `CreateWorkspaceBundle` — `POST /#X-Amz-Target=WorkspacesService.CreateWorkspaceBundle`: Creates the specified WorkSpace bundle.
- `CreateWorkspaceImage` — `POST /#X-Amz-Target=WorkspacesService.CreateWorkspaceImage`: Creates a new WorkSpace image from an existing WorkSpace.
- `CreateWorkspaces` — `POST /#X-Amz-Target=WorkspacesService.CreateWorkspaces`: Creates one or more WorkSpaces.
- `DeleteClientBranding` — `POST /#X-Amz-Target=WorkspacesService.DeleteClientBranding`: Deletes customized client branding.
- `DeleteConnectClientAddIn` — `POST /#X-Amz-Target=WorkspacesService.DeleteConnectClientAddIn`: Deletes a client-add-in for Amazon Connect that is configured within a directory.
- `DeleteConnectionAlias` — `POST /#X-Amz-Target=WorkspacesService.DeleteConnectionAlias`: Deletes the specified connection alias.
- `DeleteIpGroup` — `POST /#X-Amz-Target=WorkspacesService.DeleteIpGroup`: Deletes the specified IP access control group.
- `DeleteTags` — `POST /#X-Amz-Target=WorkspacesService.DeleteTags`: Deletes the specified tags from the specified WorkSpaces resource.
- `DeleteWorkspaceBundle` — `POST /#X-Amz-Target=WorkspacesService.DeleteWorkspaceBundle`: Deletes the specified WorkSpace bundle.
- `DeleteWorkspaceImage` — `POST /#X-Amz-Target=WorkspacesService.DeleteWorkspaceImage`: Deletes the specified image from your account.
- `DeregisterWorkspaceDirectory` — `POST /#X-Amz-Target=WorkspacesService.DeregisterWorkspaceDirectory`: Deregisters the specified directory.
- `DescribeAccount` — `POST /#X-Amz-Target=WorkspacesService.DescribeAccount`: Retrieves a list that describes the configuration of Bring Your Own License (BYOL) for the…
- `DescribeAccountModifications` — `POST /#X-Amz-Target=WorkspacesService.DescribeAccountModifications`: Retrieves a list that describes modifications to the configuration of Bring Your Own License…
- `DescribeClientBranding` — `POST /#X-Amz-Target=WorkspacesService.DescribeClientBranding`: Describes the specified client branding.
- `DescribeClientProperties` — `POST /#X-Amz-Target=WorkspacesService.DescribeClientProperties`: Retrieves a list that describes one or more specified Amazon WorkSpaces clients.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-workspaces-2015-04-08-openapi/`.
