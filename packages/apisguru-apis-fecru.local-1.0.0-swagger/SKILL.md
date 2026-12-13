---
name: apisguru-apis-fecru-local-1-0-0-swagger
description: Call the Fisheye Crucible API (version 1.0.0, 113 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-fecru.local-1.0.0-swagger. Use when a task mentions Fisheye Crucible or operations such as GET /rest-service-fecru/admin/groups/, POST /rest-service-fecru/admin/groups/, GET /rest-service-fecru/admin/groups/{name}.
---

# Fisheye Crucible

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Fisheye Crucible API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-fecru.local-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-fecru.local-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://fecru.local/context`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 113 shown)

- `GET /rest-service-fecru/admin/groups/`: Retrieve a page of groups.
- `POST /rest-service-fecru/admin/groups/`: Creates a new user group.
- `GET /rest-service-fecru/admin/groups/{name}`: Retrieve a group by name.
- `PUT /rest-service-fecru/admin/groups/{name}`: Updates an existing group.
- `DELETE /rest-service-fecru/admin/groups/{name}`: Deletes a group by name
- `listGroupUsers` — `GET /rest-service-fecru/admin/groups/{name}/users`: Lists group's user names
- `PUT /rest-service-fecru/admin/groups/{name}/users`: Adds user to group
- `DELETE /rest-service-fecru/admin/groups/{name}/users`: Removes user from group
- `GET /rest-service-fecru/admin/permission-schemes`: Retrieve a page of permission schemes.
- `POST /rest-service-fecru/admin/permission-schemes`: Creates a new permission scheme.
- `GET /rest-service-fecru/admin/permission-schemes/{name}`: Retrieve a permission scheme by name
- `PUT /rest-service-fecru/admin/permission-schemes/{name}`: Updates an existing permission scheme.
- `DELETE /rest-service-fecru/admin/permission-schemes/{name}`: Deletes a permission scheme by name
- `listAnonymousUsersPrincipalAssociation` — `GET /rest-service-fecru/admin/permission-schemes/{name}/anonymous-users`: Retrieve a page of anonymous users permissions action name for given permission scheme.
- `addPermissionSchemeAnonymousUsers` — `PUT /rest-service-fecru/admin/permission-schemes/{name}/anonymous-users`: Add anonymous-user permission action name to given permission scheme List of available action names:
- `deletePermissionSchemeAnonymousUsers` — `DELETE /rest-service-fecru/admin/permission-schemes/{name}/anonymous-users`: Removes anonymous-user permission action name from given permission scheme
- `listGroupPrincipalAssociation` — `GET /rest-service-fecru/admin/permission-schemes/{name}/groups`: Retrieve a page of group permissions group name, action name for given permission scheme.
- `addPermissionSchemeGroup` — `PUT /rest-service-fecru/admin/permission-schemes/{name}/groups`: Add group permission group name, action name to given permission scheme List of available action…
- `deletePermissionSchemeGroup` — `DELETE /rest-service-fecru/admin/permission-schemes/{name}/groups`: Removes group permission group name, action name from given permission scheme
- `listLoggedUsersPrincipalAssociation` — `GET /rest-service-fecru/admin/permission-schemes/{name}/logged-in-users`: Retrieve a page of logged in users permissions action name for given permission scheme.
- `addPermissionSchemeLoggedUsers` — `PUT /rest-service-fecru/admin/permission-schemes/{name}/logged-in-users`: Add logged-in-users permission action name to given permission scheme List of available action…
- `deletePermissionSchemeLoggedUsers` — `DELETE /rest-service-fecru/admin/permission-schemes/{name}/logged-in-users`: Removes logged-in-users permission action name from given permission scheme
- `listProjects` — `GET /rest-service-fecru/admin/permission-schemes/{name}/projects`: Retrieve a page of projects for given permission scheme.
- `listRolesPrincipalAssociation` — `GET /rest-service-fecru/admin/permission-schemes/{name}/review-roles`: Retrieve a page of review-roles permissions role name, action name for given permission scheme.
- `addPermissionSchemeReviewRole` — `PUT /rest-service-fecru/admin/permission-schemes/{name}/review-roles`: Add review-role permission role name, action name to given permission scheme List of available…

## Verify

Run `bun test` inside `packages/apisguru-apis-fecru.local-1.0.0-swagger/`.
