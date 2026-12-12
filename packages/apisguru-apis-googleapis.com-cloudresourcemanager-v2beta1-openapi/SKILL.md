---
name: apisguru-apis-googleapis-com-cloudresourcemanager-v2beta1-986af
description: Call the Cloud Resource Manager API API (version v2beta1, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudresourcemanager-v2beta1-openapi. Use when a task mentions Cloud Resource Manager API or operations such as cloudresourcemanager.operations.get, cloudresourcemanager.folders.list, cloudresourcemanager.folders.create.
---

# Cloud Resource Manager API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Resource Manager API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudresourcemanager-v2beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudresourcemanager-v2beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudresourcemanager.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (12)

- `cloudresourcemanager.operations.get` — `GET /v1/{name}`: Gets the latest state of a long-running operation.
- `cloudresourcemanager.folders.list` — `GET /v2/folders`: Lists the Folders that are direct descendants of supplied parent resource.
- `cloudresourcemanager.folders.create` — `POST /v2/folders`: Creates a Folder in the resource hierarchy.
- `cloudresourcemanager.folders.search` — `POST /v2/folders:search`: Search for folders that match specific filter criteria.
- `cloudresourcemanager.folders.get` — `GET /v2/{name}`: Retrieves a Folder identified by the supplied resource name.
- `cloudresourcemanager.folders.delete` — `DELETE /v2/{name}`: Requests deletion of a Folder.
- `cloudresourcemanager.folders.patch` — `PATCH /v2/{name}`: Updates a Folder, changing its displayname.
- `cloudresourcemanager.folders.move` — `POST /v2/{name}:move`: Moves a Folder under a new resource parent.
- `cloudresourcemanager.folders.undelete` — `POST /v2/{name}:undelete`: Cancels the deletion request for a Folder.
- `cloudresourcemanager.folders.getIamPolicy` — `POST /v2/{resource}:getIamPolicy`: Gets the access control policy for a Folder.
- `cloudresourcemanager.folders.setIamPolicy` — `POST /v2/{resource}:setIamPolicy`: Sets the access control policy on a Folder, replacing any existing policy.
- `cloudresourcemanager.folders.testIamPermissions` — `POST /v2/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified Folder.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudresourcemanager-v2beta1-openapi/`.
