---
name: apisguru-apis-amazonaws-com-synthetics-2017-10-11-openapi
description: Call the Synthetics API (version 2017-10-11, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-synthetics-2017-10-11-openapi. Use when a task mentions Synthetics or operations such as AssociateResource, CreateCanary, CreateGroup.
---

# Synthetics

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Synthetics API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-synthetics-2017-10-11-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-synthetics-2017-10-11-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://synthetics.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (21)

- `AssociateResource` — `PATCH /group/{groupIdentifier}/associate`: Associates a canary with a group.
- `CreateCanary` — `POST /canary`: Creates a canary.
- `CreateGroup` — `POST /group`: Creates a group which you can use to associate canaries with each other, including cross-Region…
- `GetCanary` — `GET /canary/{name}`: Retrieves complete information about one canary.
- `DeleteCanary` — `DELETE /canary/{name}`: Permanently deletes the specified canary.
- `UpdateCanary` — `PATCH /canary/{name}`: Updates the configuration of a canary that has already been created.
- `GetGroup` — `GET /group/{groupIdentifier}`: Returns information about one group.
- `DeleteGroup` — `DELETE /group/{groupIdentifier}`: Deletes a group.
- `DescribeCanaries` — `POST /canaries`: This operation returns a list of the canaries in your account, along with full details about each…
- `DescribeCanariesLastRun` — `POST /canaries/last-run`: Use this operation to see information from the most recent run of each canary that you have created.
- `DescribeRuntimeVersions` — `POST /runtime-versions`: Returns a list of Synthetics canary runtime versions.
- `DisassociateResource` — `PATCH /group/{groupIdentifier}/disassociate`: Removes a canary from a group.
- `GetCanaryRuns` — `POST /canary/{name}/runs`: Retrieves a list of runs for a specified canary.
- `ListAssociatedGroups` — `POST /resource/{resourceArn}/groups`: Returns a list of the groups that the specified canary is associated with.
- `ListGroupResources` — `POST /group/{groupIdentifier}/resources`: This operation returns a list of the ARNs of the canaries that are associated with the specified…
- `ListGroups` — `POST /groups`: Returns a list of all groups in the account, displaying their names, unique IDs, and ARNs.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Displays the tags associated with a canary or group.
- `TagResource` — `POST /tags/{resourceArn}`: Assigns one or more tags (key-value pairs) to the specified canary or group.
- `StartCanary` — `POST /canary/{name}/start`: Use this operation to run a canary that has already been created.
- `StopCanary` — `POST /canary/{name}/stop`: Stops the canary to prevent all future runs.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Removes one or more tags from the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-synthetics-2017-10-11-openapi/`.
