---
name: apisguru-apis-googleapis-com-cloudresourcemanager-v1beta1-9e1a6
description: Call the Cloud Resource Manager API API (version v1beta1, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudresourcemanager-v1beta1-openapi. Use when a task mentions Cloud Resource Manager API or operations such as cloudresourcemanager.organizations.list, cloudresourcemanager.projects.list, cloudresourcemanager.projects.create.
---

# Cloud Resource Manager API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Resource Manager API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudresourcemanager-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudresourcemanager-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudresourcemanager.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (16)

- `cloudresourcemanager.organizations.list` — `GET /v1beta1/organizations`: Lists Organization resources that are visible to the user and satisfy the specified filter.
- `cloudresourcemanager.projects.list` — `GET /v1beta1/projects`: Lists Projects that the caller has the resourcemanager.projects.get permission on and satisfy the…
- `cloudresourcemanager.projects.create` — `POST /v1beta1/projects`: Creates a Project resource.
- `cloudresourcemanager.projects.get` — `GET /v1beta1/projects/{projectId}`: Retrieves the Project identified by the specified projectid (for example, my-project-123).
- `cloudresourcemanager.projects.update` — `PUT /v1beta1/projects/{projectId}`: Updates the attributes of the Project identified by the specified projectid (for example…
- `cloudresourcemanager.projects.delete` — `DELETE /v1beta1/projects/{projectId}`: Marks the Project identified by the specified projectid (for example, my-project-123) for deletion.
- `cloudresourcemanager.projects.getAncestry` — `POST /v1beta1/projects/{projectId}:getAncestry`: Gets a list of ancestors in the resource hierarchy for the Project identified by the specified…
- `cloudresourcemanager.projects.undelete` — `POST /v1beta1/projects/{projectId}:undelete`: Restores the Project identified by the specified projectid (for example, my-project-123).
- `cloudresourcemanager.projects.getIamPolicy` — `POST /v1beta1/projects/{resource}:getIamPolicy`: Returns the IAM access control policy for the specified Project.
- `cloudresourcemanager.projects.setIamPolicy` — `POST /v1beta1/projects/{resource}:setIamPolicy`: Sets the IAM access control policy for the specified Project.
- `cloudresourcemanager.projects.testIamPermissions` — `POST /v1beta1/projects/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified Project.
- `cloudresourcemanager.organizations.get` — `GET /v1beta1/{name}`: Fetches an Organization resource identified by the specified resource name.
- `cloudresourcemanager.organizations.update` — `PUT /v1beta1/{name}`: Updates an Organization resource identified by the specified resource name.
- `cloudresourcemanager.organizations.getIamPolicy` — `POST /v1beta1/{resource}:getIamPolicy`: Gets the access control policy for an Organization resource.
- `cloudresourcemanager.organizations.setIamPolicy` — `POST /v1beta1/{resource}:setIamPolicy`: Sets the access control policy on an Organization resource.
- `cloudresourcemanager.organizations.testIamPermissions` — `POST /v1beta1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified Organization.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudresourcemanager-v1beta1-openapi/`.
