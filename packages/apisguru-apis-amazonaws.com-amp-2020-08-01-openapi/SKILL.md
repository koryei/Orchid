---
name: apisguru-apis-amazonaws-com-amp-2020-08-01-openapi
description: Call the Amazon Prometheus Service API (version 2020-08-01, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-amp-2020-08-01-openapi. Use when a task mentions Amazon Prometheus Service or operations such as DescribeAlertManagerDefinition, PutAlertManagerDefinition, CreateAlertManagerDefinition.
---

# Amazon Prometheus Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Prometheus Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-amp-2020-08-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-amp-2020-08-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://aps.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (21)

- `DescribeAlertManagerDefinition` — `GET /workspaces/{workspaceId}/alertmanager/definition`: Describes an alert manager definition.
- `PutAlertManagerDefinition` — `PUT /workspaces/{workspaceId}/alertmanager/definition`: Update an alert manager definition.
- `CreateAlertManagerDefinition` — `POST /workspaces/{workspaceId}/alertmanager/definition`: Create an alert manager definition.
- `DeleteAlertManagerDefinition` — `DELETE /workspaces/{workspaceId}/alertmanager/definition`: Deletes an alert manager definition.
- `DescribeLoggingConfiguration` — `GET /workspaces/{workspaceId}/logging`: Describes logging configuration.
- `UpdateLoggingConfiguration` — `PUT /workspaces/{workspaceId}/logging`: Update logging configuration.
- `CreateLoggingConfiguration` — `POST /workspaces/{workspaceId}/logging`: Create logging configuration.
- `DeleteLoggingConfiguration` — `DELETE /workspaces/{workspaceId}/logging`: Delete logging configuration.
- `ListRuleGroupsNamespaces` — `GET /workspaces/{workspaceId}/rulegroupsnamespaces`: Lists rule groups namespaces.
- `CreateRuleGroupsNamespace` — `POST /workspaces/{workspaceId}/rulegroupsnamespaces`: Create a rule group namespace.
- `ListWorkspaces` — `GET /workspaces`: Lists all AMP workspaces, including workspaces being created or deleted.
- `CreateWorkspace` — `POST /workspaces`: Creates a new AMP workspace.
- `DescribeRuleGroupsNamespace` — `GET /workspaces/{workspaceId}/rulegroupsnamespaces/{name}`: Describe a rule groups namespace.
- `PutRuleGroupsNamespace` — `PUT /workspaces/{workspaceId}/rulegroupsnamespaces/{name}`: Update a rule groups namespace.
- `DeleteRuleGroupsNamespace` — `DELETE /workspaces/{workspaceId}/rulegroupsnamespaces/{name}`: Delete a rule groups namespace.
- `DescribeWorkspace` — `GET /workspaces/{workspaceId}`: Describes an existing AMP workspace.
- `DeleteWorkspace` — `DELETE /workspaces/{workspaceId}`: Deletes an AMP workspace.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Lists the tags you have assigned to the resource.
- `TagResource` — `POST /tags/{resourceArn}`: Creates tags for the specified resource.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Deletes tags from the specified resource.
- `UpdateWorkspaceAlias` — `POST /workspaces/{workspaceId}/alias`: Updates an AMP workspace alias.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-amp-2020-08-01-openapi/`.
