---
name: apisguru-apis-googleapis-com-drivelabels-v2beta-openapi
description: Call the Drive Labels API API (version v2beta, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-drivelabels-v2beta-openapi. Use when a task mentions Drive Labels API or operations such as drivelabels.labels.list, drivelabels.labels.create, drivelabels.limits.getLabel.
---

# Drive Labels API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Drive Labels API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-drivelabels-v2beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-drivelabels-v2beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://drivelabels.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (16)

- `drivelabels.labels.list` — `GET /v2beta/labels`: List labels.
- `drivelabels.labels.create` — `POST /v2beta/labels`: Creates a new Label.
- `drivelabels.limits.getLabel` — `GET /v2beta/limits/label`: Get the constraints on the structure of a Label; such as, the maximum number of Fields allowed and…
- `drivelabels.users.getCapabilities` — `GET /v2beta/{name}`: Gets the user capabilities.
- `drivelabels.labels.revisions.permissions.delete` — `DELETE /v2beta/{name}`: Deletes a Label's permission.
- `drivelabels.labels.delta` — `POST /v2beta/{name}:delta`: Updates a single Label by applying a set of update requests resulting in a new draft revision.
- `drivelabels.labels.disable` — `POST /v2beta/{name}:disable`: Disable a published Label.
- `drivelabels.labels.enable` — `POST /v2beta/{name}:enable`: Enable a disabled Label and restore it to its published state.
- `drivelabels.labels.publish` — `POST /v2beta/{name}:publish`: Publish all draft changes to the Label.
- `drivelabels.labels.updateLabelCopyMode` — `POST /v2beta/{name}:updateLabelCopyMode`: Updates a Label's CopyMode.
- `drivelabels.labels.revisions.locks.list` — `GET /v2beta/{parent}/locks`: Lists the LabelLocks on a Label.
- `drivelabels.labels.revisions.permissions.list` — `GET /v2beta/{parent}/permissions`: Lists a Label's permissions.
- `drivelabels.labels.revisions.permissions.create` — `POST /v2beta/{parent}/permissions`: Updates a Label's permissions.
- `drivelabels.labels.revisions.updatePermissions` — `PATCH /v2beta/{parent}/permissions`: Updates a Label's permissions.
- `drivelabels.labels.revisions.permissions.batchDelete` — `POST /v2beta/{parent}/permissions:batchDelete`: Deletes Label permissions.
- `drivelabels.labels.revisions.permissions.batchUpdate` — `POST /v2beta/{parent}/permissions:batchUpdate`: Updates Label permissions.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-drivelabels-v2beta-openapi/`.
