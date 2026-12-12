---
name: apisguru-apis-windows-net-graphrbac-1-6-openapi
description: Call the GraphRbacManagementClient API (version 1.6, 56 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-windows.net-graphrbac-1.6-openapi. Use when a task mentions GraphRbacManagementClient or operations such as ApplicationsList, ApplicationsCreate, ApplicationsGet.
---

# GraphRbacManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the GraphRbacManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-windows.net-graphrbac-1.6-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-windows.net-graphrbac-1.6-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://graph.windows.net`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 56 shown)

- `ApplicationsList` — `GET /{tenantID}/applications`: Lists applications by filter parameters.
- `ApplicationsCreate` — `POST /{tenantID}/applications`: Create a new application.
- `ApplicationsGet` — `GET /{tenantID}/applications/{applicationObjectId}`: Get an application by object ID.
- `ApplicationsDelete` — `DELETE /{tenantID}/applications/{applicationObjectId}`: Delete an application.
- `ApplicationsPatch` — `PATCH /{tenantID}/applications/{applicationObjectId}`: Update an existing application.
- `ApplicationsAddOwner` — `POST /{tenantID}/applications/{applicationObjectId}/$links/owners`: Add an owner to an application.
- `ApplicationsRemoveOwner` — `DELETE /{tenantID}/applications/{applicationObjectId}/$links/owners/{ownerObjectId}`: Remove a member from owners.
- `ApplicationsListKeyCredentials` — `GET /{tenantID}/applications/{applicationObjectId}/keyCredentials`: Get the keyCredentials associated with an application.
- `ApplicationsUpdateKeyCredentials` — `PATCH /{tenantID}/applications/{applicationObjectId}/keyCredentials`: Update the keyCredentials associated with an application.
- `ApplicationsListOwners` — `GET /{tenantID}/applications/{applicationObjectId}/owners`: Directory objects that are owners of the application.
- `ApplicationsListPasswordCredentials` — `GET /{tenantID}/applications/{applicationObjectId}/passwordCredentials`: Get the passwordCredentials associated with an application.
- `ApplicationsUpdatePasswordCredentials` — `PATCH /{tenantID}/applications/{applicationObjectId}/passwordCredentials`: Update passwordCredentials associated with an application.
- `DeletedApplicationsList` — `GET /{tenantID}/deletedApplications`: Gets a list of deleted applications in the directory.
- `DeletedApplicationsHardDelete` — `DELETE /{tenantID}/deletedApplications/{applicationObjectId}`: Hard-delete an application.
- `DeletedApplicationsRestore` — `POST /{tenantID}/deletedApplications/{objectId}/restore`: Restores the deleted application in the directory.
- `DomainsList` — `GET /{tenantID}/domains`: Gets a list of domains for the current tenant.
- `DomainsGet` — `GET /{tenantID}/domains/{domainName}`: Gets a specific domain in the current tenant.
- `ObjectsGetObjectsByObjectIds` — `POST /{tenantID}/getObjectsByObjectIds`: Gets the directory objects specified in a list of object IDs.
- `GroupsList` — `GET /{tenantID}/groups`: Gets list of groups for the current tenant.
- `GroupsCreate` — `POST /{tenantID}/groups`: Create a group in the directory.
- `GroupsAddMember` — `POST /{tenantID}/groups/{groupObjectId}/$links/members`: Add a member to a group.
- `GroupsRemoveMember` — `DELETE /{tenantID}/groups/{groupObjectId}/$links/members/{memberObjectId}`: Remove a member from a group.
- `GroupsGet` — `GET /{tenantID}/groups/{objectId}`: Gets group information from the directory.
- `GroupsDelete` — `DELETE /{tenantID}/groups/{objectId}`: Delete a group from the directory.
- `GroupsAddOwner` — `POST /{tenantID}/groups/{objectId}/$links/owners`: Add an owner to a group.

## Verify

Run `bun test` inside `packages/apisguru-apis-windows.net-graphrbac-1.6-openapi/`.
