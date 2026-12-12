---
name: apisguru-apis-googleapis-com-cloudresourcemanager-v1-openapi
description: Call the Cloud Resource Manager API API (version v1, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudresourcemanager-v1-openapi. Use when a task mentions Cloud Resource Manager API or operations such as cloudresourcemanager.liens.list, cloudresourcemanager.liens.create, cloudresourcemanager.organizations.search.
---

# Cloud Resource Manager API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Resource Manager API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudresourcemanager-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudresourcemanager-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudresourcemanager.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (24)

- `cloudresourcemanager.liens.list` — `GET /v1/liens`: List all Liens applied to the parent resource.
- `cloudresourcemanager.liens.create` — `POST /v1/liens`: Create a Lien which applies to the resource denoted by the parent field.
- `cloudresourcemanager.organizations.search` — `POST /v1/organizations:search`: Searches Organization resources that are visible to the user and satisfy the specified filter.
- `cloudresourcemanager.projects.list` — `GET /v1/projects`: Lists Projects that the caller has the resourcemanager.projects.get permission on and satisfy the…
- `cloudresourcemanager.projects.create` — `POST /v1/projects`: Request that a new Project be created.
- `cloudresourcemanager.projects.get` — `GET /v1/projects/{projectId}`: Retrieves the Project identified by the specified projectid (for example, my-project-123).
- `cloudresourcemanager.projects.update` — `PUT /v1/projects/{projectId}`: Updates the attributes of the Project identified by the specified projectid (for example…
- `cloudresourcemanager.projects.delete` — `DELETE /v1/projects/{projectId}`: Marks the Project identified by the specified projectid (for example, my-project-123) for deletion.
- `cloudresourcemanager.projects.getAncestry` — `POST /v1/projects/{projectId}:getAncestry`: Gets a list of ancestors in the resource hierarchy for the Project identified by the specified…
- `cloudresourcemanager.projects.undelete` — `POST /v1/projects/{projectId}:undelete`: Restores the Project identified by the specified projectid (for example, my-project-123).
- `cloudresourcemanager.projects.getIamPolicy` — `POST /v1/projects/{resource}:getIamPolicy`: Returns the IAM access control policy for the specified Project.
- `cloudresourcemanager.projects.setIamPolicy` — `POST /v1/projects/{resource}:setIamPolicy`: Sets the IAM access control policy for the specified Project.
- `cloudresourcemanager.projects.testIamPermissions` — `POST /v1/projects/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified Project.
- `cloudresourcemanager.organizations.get` — `GET /v1/{name}`: Fetches an Organization resource identified by the specified resource name.
- `cloudresourcemanager.liens.delete` — `DELETE /v1/{name}`: Delete a Lien by name.
- `cloudresourcemanager.projects.clearOrgPolicy` — `POST /v1/{resource}:clearOrgPolicy`: Clears a Policy from a resource.
- `cloudresourcemanager.projects.getEffectiveOrgPolicy` — `POST /v1/{resource}:getEffectiveOrgPolicy`: Gets the effective Policy on a resource.
- `cloudresourcemanager.organizations.getIamPolicy` — `POST /v1/{resource}:getIamPolicy`: Gets the access control policy for an Organization resource.
- `cloudresourcemanager.projects.getOrgPolicy` — `POST /v1/{resource}:getOrgPolicy`: Gets a Policy on a resource.
- `cloudresourcemanager.projects.listAvailableOrgPolicyConstraints` — `POST /v1/{resource}:listAvailableOrgPolicyConstraints`: Lists Constraints that could be applied on the specified resource.
- `cloudresourcemanager.projects.listOrgPolicies` — `POST /v1/{resource}:listOrgPolicies`: Lists all the Policies set for a particular resource.
- `cloudresourcemanager.organizations.setIamPolicy` — `POST /v1/{resource}:setIamPolicy`: Sets the access control policy on an Organization resource.
- `cloudresourcemanager.projects.setOrgPolicy` — `POST /v1/{resource}:setOrgPolicy`: Updates the specified Policy on the resource.
- `cloudresourcemanager.organizations.testIamPermissions` — `POST /v1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified Organization.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudresourcemanager-v1-openapi/`.
