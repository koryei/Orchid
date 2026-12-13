---
name: apisguru-apis-googleapis-com-gkehub-v1beta-openapi
description: Call the GKE Hub API API (version v1beta, 25 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-gkehub-v1beta-openapi. Use when a task mentions GKE Hub API or operations such as gkehub.projects.locations.scopes.rbacrolebindings.get, gkehub.projects.locations.scopes.rbacrolebindings.delete, gkehub.projects.locations.scopes.rbacrolebindings.patch.
---

# GKE Hub API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the GKE Hub API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-gkehub-v1beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-gkehub-v1beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://gkehub.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25)

- `gkehub.projects.locations.scopes.rbacrolebindings.get` — `GET /v1beta/{name}`: Returns the details of a Scope RBACRoleBinding.
- `gkehub.projects.locations.scopes.rbacrolebindings.delete` — `DELETE /v1beta/{name}`: Deletes a Scope RBACRoleBinding.
- `gkehub.projects.locations.scopes.rbacrolebindings.patch` — `PATCH /v1beta/{name}`: Updates a Scope RBACRoleBinding.
- `gkehub.projects.locations.list` — `GET /v1beta/{name}/locations`: Lists information about the supported locations for this service.
- `gkehub.projects.locations.operations.list` — `GET /v1beta/{name}/operations`: Lists operations that match the specified filter in the request.
- `gkehub.projects.locations.operations.cancel` — `POST /v1beta/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `gkehub.projects.locations.memberships.generateConnectManifest` — `GET /v1beta/{name}:generateConnectManifest`: Generates the manifest for deployment of the GKE connect agent.
- `gkehub.projects.locations.memberships.bindings.list` — `GET /v1beta/{parent}/bindings`: Lists MembershipBindings.
- `gkehub.projects.locations.memberships.bindings.create` — `POST /v1beta/{parent}/bindings`: Creates a MembershipBinding.
- `gkehub.projects.locations.features.list` — `GET /v1beta/{parent}/features`: Lists Features in a given project and location.
- `gkehub.projects.locations.features.create` — `POST /v1beta/{parent}/features`: Adds a new Feature.
- `gkehub.projects.locations.fleets.list` — `GET /v1beta/{parent}/fleets`: Returns all fleets within an organization or a project that the caller has access to.
- `gkehub.projects.locations.fleets.create` — `POST /v1beta/{parent}/fleets`: Creates a fleet.
- `gkehub.projects.locations.memberships.list` — `GET /v1beta/{parent}/memberships`: Lists Memberships in a given project and location.
- `gkehub.projects.locations.memberships.create` — `POST /v1beta/{parent}/memberships`: Creates a new Membership.
- `gkehub.projects.locations.scopes.namespaces.list` — `GET /v1beta/{parent}/namespaces`: Lists fleet namespaces.
- `gkehub.projects.locations.scopes.namespaces.create` — `POST /v1beta/{parent}/namespaces`: Creates a fleet namespace.
- `gkehub.projects.locations.scopes.rbacrolebindings.list` — `GET /v1beta/{parent}/rbacrolebindings`: Lists all Scope RBACRoleBindings.
- `gkehub.projects.locations.scopes.rbacrolebindings.create` — `POST /v1beta/{parent}/rbacrolebindings`: Creates a Scope RBACRoleBinding.
- `gkehub.projects.locations.memberships.rbacrolebindings.generateMembershipRBACRoleBindingYAML` — `POST /v1beta/{parent}/rbacrolebindings:generateMembershipRBACRoleBindingYAML`: Generates a YAML of the RBAC policies for the specified RoleBinding and its associated…
- `gkehub.projects.locations.scopes.list` — `GET /v1beta/{parent}/scopes`: Lists Scopes.
- `gkehub.projects.locations.scopes.create` — `POST /v1beta/{parent}/scopes`: Creates a Scope.
- `gkehub.projects.locations.scopes.getIamPolicy` — `GET /v1beta/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `gkehub.projects.locations.scopes.setIamPolicy` — `POST /v1beta/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `gkehub.projects.locations.scopes.testIamPermissions` — `POST /v1beta/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-gkehub-v1beta-openapi/`.
