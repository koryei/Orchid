---
name: apisguru-apis-amazonaws-com-grafana-2020-08-18-openapi
description: Call the Amazon Managed Grafana API (version 2020-08-18, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-grafana-2020-08-18-openapi. Use when a task mentions Amazon Managed Grafana or operations such as AssociateLicense, DisassociateLicense, ListWorkspaces.
---

# Amazon Managed Grafana

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Managed Grafana API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-grafana-2020-08-18-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-grafana-2020-08-18-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://grafana.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (19)

- `AssociateLicense` — `POST /workspaces/{workspaceId}/licenses/{licenseType}`: Assigns a Grafana Enterprise license to a workspace.
- `DisassociateLicense` — `DELETE /workspaces/{workspaceId}/licenses/{licenseType}`: Removes the Grafana Enterprise license from a workspace.
- `ListWorkspaces` — `GET /workspaces`: Returns a list of Amazon Managed Grafana workspaces in the account, with some information about…
- `CreateWorkspace` — `POST /workspaces`: Creates a workspace .
- `CreateWorkspaceApiKey` — `POST /workspaces/{workspaceId}/apikeys`: Creates a Grafana API key for the workspace.
- `DescribeWorkspace` — `GET /workspaces/{workspaceId}`: Displays information about one Amazon Managed Grafana workspace.
- `UpdateWorkspace` — `PUT /workspaces/{workspaceId}`: Modifies an existing Amazon Managed Grafana workspace.
- `DeleteWorkspace` — `DELETE /workspaces/{workspaceId}`: Deletes an Amazon Managed Grafana workspace.
- `DeleteWorkspaceApiKey` — `DELETE /workspaces/{workspaceId}/apikeys/{keyName}`: Deletes a Grafana API key for the workspace.
- `DescribeWorkspaceAuthentication` — `GET /workspaces/{workspaceId}/authentication`: Displays information about the authentication methods used in one Amazon Managed Grafana workspace.
- `UpdateWorkspaceAuthentication` — `POST /workspaces/{workspaceId}/authentication`: Use this operation to define the identity provider (IdP) that this workspace authenticates users…
- `DescribeWorkspaceConfiguration` — `GET /workspaces/{workspaceId}/configuration`: Gets the current configuration string for the given workspace.
- `UpdateWorkspaceConfiguration` — `PUT /workspaces/{workspaceId}/configuration`: Updates the configuration string for the given workspace
- `ListPermissions` — `GET /workspaces/{workspaceId}/permissions`: Lists the users and groups who have the Grafana Admin and Editor roles in this workspace.
- `UpdatePermissions` — `PATCH /workspaces/{workspaceId}/permissions`: Updates which users in a workspace have the Grafana Admin or Editor roles.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: The ListTagsForResource operation returns the tags that are associated with the Amazon Managed…
- `TagResource` — `POST /tags/{resourceArn}`: The TagResource operation associates tags with an Amazon Managed Grafana resource.
- `ListVersions` — `GET /versions`: Lists available versions of Grafana.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: The UntagResource operation removes the association of the tag with the Amazon Managed Grafana…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-grafana-2020-08-18-openapi/`.
