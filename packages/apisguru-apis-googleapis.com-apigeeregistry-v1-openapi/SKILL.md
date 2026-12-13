---
name: apisguru-apis-googleapis-com-apigeeregistry-v1-openapi
description: Call the Apigee Registry API API (version v1, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-apigeeregistry-v1-openapi. Use when a task mentions Apigee Registry API or operations such as apigeeregistry.projects.locations.operations.get, apigeeregistry.projects.locations.artifacts.replaceArtifact, apigeeregistry.projects.locations.operations.delete.
---

# Apigee Registry API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Apigee Registry API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-apigeeregistry-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-apigeeregistry-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apigeeregistry.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 26 shown)

- `apigeeregistry.projects.locations.operations.get` — `GET /v1/{name}`: Gets the latest state of a long-running operation.
- `apigeeregistry.projects.locations.artifacts.replaceArtifact` — `PUT /v1/{name}`: Used to replace a specified artifact.
- `apigeeregistry.projects.locations.operations.delete` — `DELETE /v1/{name}`: Deletes a long-running operation.
- `apigeeregistry.projects.locations.apis.versions.specs.patch` — `PATCH /v1/{name}`: Used to modify a specified spec.
- `apigeeregistry.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `apigeeregistry.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `apigeeregistry.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `apigeeregistry.projects.locations.apis.versions.specs.deleteRevision` — `DELETE /v1/{name}:deleteRevision`: Deletes a revision of a spec.
- `apigeeregistry.projects.locations.artifacts.getContents` — `GET /v1/{name}:getContents`: Returns the contents of a specified artifact.
- `apigeeregistry.projects.locations.apis.versions.specs.listRevisions` — `GET /v1/{name}:listRevisions`: Lists all revisions of a spec.
- `apigeeregistry.projects.locations.apis.versions.specs.rollback` — `POST /v1/{name}:rollback`: Sets the current revision to a specified prior revision.
- `apigeeregistry.projects.locations.apis.versions.specs.tagRevision` — `POST /v1/{name}:tagRevision`: Adds a tag to a specified revision of a spec.
- `apigeeregistry.projects.locations.apis.list` — `GET /v1/{parent}/apis`: Returns matching APIs.
- `apigeeregistry.projects.locations.apis.create` — `POST /v1/{parent}/apis`: Creates a specified API.
- `apigeeregistry.projects.locations.artifacts.list` — `GET /v1/{parent}/artifacts`: Returns matching artifacts.
- `apigeeregistry.projects.locations.artifacts.create` — `POST /v1/{parent}/artifacts`: Creates a specified artifact.
- `apigeeregistry.projects.locations.apis.deployments.list` — `GET /v1/{parent}/deployments`: Returns matching deployments.
- `apigeeregistry.projects.locations.apis.deployments.create` — `POST /v1/{parent}/deployments`: Creates a specified deployment.
- `apigeeregistry.projects.locations.instances.create` — `POST /v1/{parent}/instances`: Provisions instance resources for the Registry.
- `apigeeregistry.projects.locations.apis.versions.specs.list` — `GET /v1/{parent}/specs`: Returns matching specs.
- `apigeeregistry.projects.locations.apis.versions.specs.create` — `POST /v1/{parent}/specs`: Creates a specified spec.
- `apigeeregistry.projects.locations.apis.versions.list` — `GET /v1/{parent}/versions`: Returns matching versions.
- `apigeeregistry.projects.locations.apis.versions.create` — `POST /v1/{parent}/versions`: Creates a specified version.
- `apigeeregistry.projects.locations.runtime.getIamPolicy` — `GET /v1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `apigeeregistry.projects.locations.runtime.setIamPolicy` — `POST /v1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-apigeeregistry-v1-openapi/`.
