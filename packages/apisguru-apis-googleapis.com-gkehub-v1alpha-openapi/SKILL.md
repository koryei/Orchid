---
name: apisguru-apis-googleapis-com-gkehub-v1alpha-openapi
description: Call the GKE Hub API API (version v1alpha, 29 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-gkehub-v1alpha-openapi. Use when a task mentions GKE Hub API or operations such as gkehub.projects.locations.scopes.rbacrolebindings.get, gkehub.projects.locations.scopes.rbacrolebindings.delete, gkehub.projects.locations.scopes.rbacrolebindings.patch.
---

# GKE Hub API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the GKE Hub API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-gkehub-v1alpha-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-gkehub-v1alpha-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://gkehub.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 29 shown)

- `gkehub.projects.locations.scopes.rbacrolebindings.get` — `GET /v1alpha/{name}`: Returns the details of a Scope RBACRoleBinding.
- `gkehub.projects.locations.scopes.rbacrolebindings.delete` — `DELETE /v1alpha/{name}`: Deletes a Scope RBACRoleBinding.
- `gkehub.projects.locations.scopes.rbacrolebindings.patch` — `PATCH /v1alpha/{name}`: Updates a Scope RBACRoleBinding.
- `gkehub.projects.locations.list` — `GET /v1alpha/{name}/locations`: Lists information about the supported locations for this service.
- `gkehub.projects.locations.operations.list` — `GET /v1alpha/{name}/operations`: Lists operations that match the specified filter in the request.
- `gkehub.projects.locations.operations.cancel` — `POST /v1alpha/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `gkehub.projects.locations.memberships.generateConnectManifest` — `GET /v1alpha/{name}:generateConnectManifest`: Generates the manifest for deployment of the GKE connect agent.
- `gkehub.projects.locations.memberships.bindings.list` — `GET /v1alpha/{parent}/bindings`: Lists MembershipBindings.
- `gkehub.projects.locations.memberships.bindings.create` — `POST /v1alpha/{parent}/bindings`: Creates a MembershipBinding.
- `gkehub.projects.locations.features.list` — `GET /v1alpha/{parent}/features`: Lists Features in a given project and location.
- `gkehub.projects.locations.features.create` — `POST /v1alpha/{parent}/features`: Adds a new Feature.
- `gkehub.projects.locations.fleets.list` — `GET /v1alpha/{parent}/fleets`: Returns all fleets within an organization or a project that the caller has access to.
- `gkehub.projects.locations.fleets.create` — `POST /v1alpha/{parent}/fleets`: Creates a fleet.
- `gkehub.projects.locations.memberships.list` — `GET /v1alpha/{parent}/memberships`: Lists Memberships in a given project and location.
- `gkehub.projects.locations.memberships.create` — `POST /v1alpha/{parent}/memberships`: Creates a new Membership.
- `gkehub.projects.locations.memberships.listAdmin` — `GET /v1alpha/{parent}/memberships:listAdmin`: Lists Memberships of admin clusters in a given project and location.
- `gkehub.projects.locations.memberships.validateCreate` — `POST /v1alpha/{parent}/memberships:validateCreate`: ValidateCreateMembership is a preflight check for CreateMembership.
- `gkehub.projects.locations.scopes.namespaces.list` — `GET /v1alpha/{parent}/namespaces`: Lists fleet namespaces.
- `gkehub.projects.locations.scopes.namespaces.create` — `POST /v1alpha/{parent}/namespaces`: Creates a fleet namespace.
- `gkehub.projects.locations.scopes.rbacrolebindings.list` — `GET /v1alpha/{parent}/rbacrolebindings`: Lists all Scope RBACRoleBindings.
- `gkehub.projects.locations.scopes.rbacrolebindings.create` — `POST /v1alpha/{parent}/rbacrolebindings`: Creates a Scope RBACRoleBinding.
- `gkehub.projects.locations.memberships.rbacrolebindings.generateMembershipRBACRoleBindingYAML` — `POST /v1alpha/{parent}/rbacrolebindings:generateMembershipRBACRoleBindingYAML`: Generates a YAML of the RBAC policies for the specified RoleBinding and its associated…
- `gkehub.projects.locations.scopes.list` — `GET /v1alpha/{parent}/scopes`: Lists Scopes.
- `gkehub.projects.locations.scopes.create` — `POST /v1alpha/{parent}/scopes`: Creates a Scope.
- `gkehub.projects.locations.scopes.listPermitted` — `GET /v1alpha/{parent}/scopes:listPermitted`: Lists permitted Scopes.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-gkehub-v1alpha-openapi/`.
