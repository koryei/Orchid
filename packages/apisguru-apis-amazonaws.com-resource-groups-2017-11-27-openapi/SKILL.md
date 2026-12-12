---
name: apisguru-apis-amazonaws-com-resource-groups-2017-11-27-openapi
description: Call the AWS Resource Groups API (version 2017-11-27, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-resource-groups-2017-11-27-openapi. Use when a task mentions AWS Resource Groups or operations such as CreateGroup, DeleteGroup, GetAccountSettings.
---

# AWS Resource Groups

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Resource Groups API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-resource-groups-2017-11-27-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-resource-groups-2017-11-27-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://resource-groups.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (18)

- `CreateGroup` — `POST /groups`: Creates a resource group with the specified name and description.
- `DeleteGroup` — `POST /delete-group`: Deletes the specified resource group.
- `GetAccountSettings` — `POST /get-account-settings`: Retrieves the current status of optional features in Resource Groups.
- `GetGroup` — `POST /get-group`: Returns information about a specified resource group.
- `GetGroupConfiguration` — `POST /get-group-configuration`: Retrieves the service configuration associated with the specified resource group.
- `GetGroupQuery` — `POST /get-group-query`: Retrieves the resource query associated with the specified resource group.
- `GetTags` — `GET /resources/{Arn}/tags`: Returns a list of tags that are associated with a resource group, specified by an ARN.
- `Tag` — `PUT /resources/{Arn}/tags`: Adds tags to a resource group with the specified ARN.
- `Untag` — `PATCH /resources/{Arn}/tags`: Deletes tags from a specified resource group.
- `GroupResources` — `POST /group-resources`: Adds the specified resources to the specified group.
- `ListGroupResources` — `POST /list-group-resources`: Returns a list of ARNs of the resources that are members of a specified resource group.
- `ListGroups` — `POST /groups-list`: Returns a list of existing Resource Groups in your account.
- `PutGroupConfiguration` — `POST /put-group-configuration`: Attaches a service configuration to the specified group.
- `SearchResources` — `POST /resources/search`: Returns a list of Amazon Web Services resource identifiers that matches the specified query.
- `UngroupResources` — `POST /ungroup-resources`: Removes the specified resources from the specified group.
- `UpdateAccountSettings` — `POST /update-account-settings`: Turns on or turns off optional features in Resource Groups.
- `UpdateGroup` — `POST /update-group`: Updates the description for an existing group.
- `UpdateGroupQuery` — `POST /update-group-query`: Updates the resource query of a group.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-resource-groups-2017-11-27-openapi/`.
