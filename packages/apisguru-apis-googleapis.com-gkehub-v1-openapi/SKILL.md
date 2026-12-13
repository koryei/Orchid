---
name: apisguru-apis-googleapis-com-gkehub-v1-openapi
description: Call the GKE Hub API API (version v1, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-gkehub-v1-openapi. Use when a task mentions GKE Hub API or operations such as gkehub.projects.locations.scopes.rbacrolebindings.get, gkehub.projects.locations.scopes.rbacrolebindings.delete, gkehub.projects.locations.scopes.rbacrolebindings.patch.
---

# GKE Hub API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the GKE Hub API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-gkehub-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-gkehub-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://gkehub.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (24)

- `gkehub.projects.locations.scopes.rbacrolebindings.get` — `GET /v1/{name}`: Returns the details of a Scope RBACRoleBinding.
- `gkehub.projects.locations.scopes.rbacrolebindings.delete` — `DELETE /v1/{name}`: Deletes a Scope RBACRoleBinding.
- `gkehub.projects.locations.scopes.rbacrolebindings.patch` — `PATCH /v1/{name}`: Updates a Scope RBACRoleBinding.
- `gkehub.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `gkehub.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `gkehub.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `gkehub.projects.locations.memberships.generateConnectManifest` — `GET /v1/{name}:generateConnectManifest`: Generates the manifest for deployment of the GKE connect agent.
- `gkehub.projects.locations.memberships.bindings.list` — `GET /v1/{parent}/bindings`: Lists MembershipBindings.
- `gkehub.projects.locations.memberships.bindings.create` — `POST /v1/{parent}/bindings`: Creates a MembershipBinding.
- `gkehub.projects.locations.features.list` — `GET /v1/{parent}/features`: Lists Features in a given project and location.
- `gkehub.projects.locations.features.create` — `POST /v1/{parent}/features`: Adds a new Feature.
- `gkehub.projects.locations.fleets.list` — `GET /v1/{parent}/fleets`: Returns all fleets within an organization or a project that the caller has access to.
- `gkehub.projects.locations.fleets.create` — `POST /v1/{parent}/fleets`: Creates a fleet.
- `gkehub.projects.locations.memberships.list` — `GET /v1/{parent}/memberships`: Lists Memberships in a given project and location.
- `gkehub.projects.locations.memberships.create` — `POST /v1/{parent}/memberships`: Creates a new Membership.
- `gkehub.projects.locations.scopes.namespaces.list` — `GET /v1/{parent}/namespaces`: Lists fleet namespaces.
- `gkehub.projects.locations.scopes.namespaces.create` — `POST /v1/{parent}/namespaces`: Creates a fleet namespace.
- `gkehub.projects.locations.scopes.rbacrolebindings.list` — `GET /v1/{parent}/rbacrolebindings`: Lists all Scope RBACRoleBindings.
- `gkehub.projects.locations.scopes.rbacrolebindings.create` — `POST /v1/{parent}/rbacrolebindings`: Creates a Scope RBACRoleBinding.
- `gkehub.projects.locations.scopes.list` — `GET /v1/{parent}/scopes`: Lists Scopes.
- `gkehub.projects.locations.scopes.create` — `POST /v1/{parent}/scopes`: Creates a Scope.
- `gkehub.projects.locations.scopes.getIamPolicy` — `GET /v1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `gkehub.projects.locations.scopes.setIamPolicy` — `POST /v1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `gkehub.projects.locations.scopes.testIamPermissions` — `POST /v1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-gkehub-v1-openapi/`.
