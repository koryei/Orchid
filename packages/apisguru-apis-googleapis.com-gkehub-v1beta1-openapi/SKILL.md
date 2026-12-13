---
name: apisguru-apis-googleapis-com-gkehub-v1beta1-openapi
description: Call the GKE Hub API API (version v1beta1, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-gkehub-v1beta1-openapi. Use when a task mentions GKE Hub API or operations such as gkehub.projects.locations.operations.get, gkehub.projects.locations.operations.delete, gkehub.projects.locations.memberships.patch.
---

# GKE Hub API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the GKE Hub API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-gkehub-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-gkehub-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://gkehub.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (14)

- `gkehub.projects.locations.operations.get` — `GET /v1beta1/{name}`: Gets the latest state of a long-running operation.
- `gkehub.projects.locations.operations.delete` — `DELETE /v1beta1/{name}`: Deletes a long-running operation.
- `gkehub.projects.locations.memberships.patch` — `PATCH /v1beta1/{name}`: Updates an existing Membership.
- `gkehub.projects.locations.list` — `GET /v1beta1/{name}/locations`: Lists information about the supported locations for this service.
- `gkehub.projects.locations.operations.list` — `GET /v1beta1/{name}/operations`: Lists operations that match the specified filter in the request.
- `gkehub.projects.locations.operations.cancel` — `POST /v1beta1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `gkehub.projects.locations.memberships.generateConnectManifest` — `GET /v1beta1/{name}:generateConnectManifest`: Generates the manifest for deployment of the GKE connect agent.
- `gkehub.projects.locations.memberships.generateExclusivityManifest` — `GET /v1beta1/{name}:generateExclusivityManifest`: GenerateExclusivityManifest generates the manifests to update the exclusivity artifacts in the…
- `gkehub.projects.locations.memberships.list` — `GET /v1beta1/{parent}/memberships`: Lists Memberships in a given project and location.
- `gkehub.projects.locations.memberships.create` — `POST /v1beta1/{parent}/memberships`: Creates a new Membership.
- `gkehub.projects.locations.memberships.validateExclusivity` — `GET /v1beta1/{parent}/memberships:validateExclusivity`: ValidateExclusivity validates the state of exclusivity in the cluster.
- `gkehub.projects.locations.memberships.getIamPolicy` — `GET /v1beta1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `gkehub.projects.locations.memberships.setIamPolicy` — `POST /v1beta1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `gkehub.projects.locations.memberships.testIamPermissions` — `POST /v1beta1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-gkehub-v1beta1-openapi/`.
