---
name: apisguru-apis-apigee-local-registry-0-0-1-openapi
description: Call the Registry API API (version 0.0.1, 35 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apigee.local-registry-0.0.1-openapi. Use when a task mentions Registry API or operations such as RegistryListApis, RegistryCreateApi, RegistryGetApi.
---

# Registry API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Registry API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apigee.local-registry-0.0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apigee.local-registry-0.0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://apigee.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 35 shown)

- `RegistryListApis` — `GET /v1/projects/{project}/locations/{location}/apis`: ListApis returns matching APIs.
- `RegistryCreateApi` — `POST /v1/projects/{project}/locations/{location}/apis`: CreateApi creates a specified API.
- `RegistryGetApi` — `GET /v1/projects/{project}/locations/{location}/apis/{api}`: GetApi returns a specified API.
- `RegistryDeleteApi` — `DELETE /v1/projects/{project}/locations/{location}/apis/{api}`: DeleteApi removes a specified API and all of the resources that it owns.
- `RegistryUpdateApi` — `PATCH /v1/projects/{project}/locations/{location}/apis/{api}`: UpdateApi can be used to modify a specified API.
- `RegistryListApiDeployments` — `GET /v1/projects/{project}/locations/{location}/apis/{api}/deployments`: ListApiDeployments returns matching deployments.
- `RegistryCreateApiDeployment` — `POST /v1/projects/{project}/locations/{location}/apis/{api}/deployments`: CreateApiDeployment creates a specified deployment.
- `RegistryGetApiDeployment` — `GET /v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}`: GetApiDeployment returns a specified deployment.
- `RegistryDeleteApiDeployment` — `DELETE /v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}`: DeleteApiDeployment removes a specified deployment, all revisions, and all child resources (e.g.
- `RegistryUpdateApiDeployment` — `PATCH /v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}`: UpdateApiDeployment can be used to modify a specified deployment.
- `RegistryDeleteApiDeploymentRevision` — `DELETE /v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}:deleteRevision`: DeleteApiDeploymentRevision deletes a revision of a deployment.
- `RegistryListApiDeploymentRevisions` — `GET /v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}:listRevisions`: ListApiDeploymentRevisions lists all revisions of a deployment.
- `RegistryRollbackApiDeployment` — `POST /v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}:rollback`: RollbackApiDeployment sets the current revision to a specified prior revision.
- `RegistryTagApiDeploymentRevision` — `POST /v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}:tagRevision`: TagApiDeploymentRevision adds a tag to a specified revision of a deployment.
- `RegistryListApiVersions` — `GET /v1/projects/{project}/locations/{location}/apis/{api}/versions`: ListApiVersions returns matching versions.
- `RegistryCreateApiVersion` — `POST /v1/projects/{project}/locations/{location}/apis/{api}/versions`: CreateApiVersion creates a specified version.
- `RegistryGetApiVersion` — `GET /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}`: GetApiVersion returns a specified version.
- `RegistryDeleteApiVersion` — `DELETE /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}`: DeleteApiVersion removes a specified version and all of the resources that it owns.
- `RegistryUpdateApiVersion` — `PATCH /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}`: UpdateApiVersion can be used to modify a specified version.
- `RegistryListApiSpecs` — `GET /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs`: ListApiSpecs returns matching specs.
- `RegistryCreateApiSpec` — `POST /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs`: CreateApiSpec creates a specified spec.
- `RegistryGetApiSpec` — `GET /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}`: GetApiSpec returns a specified spec.
- `RegistryDeleteApiSpec` — `DELETE /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}`: DeleteApiSpec removes a specified spec, all revisions, and all child resources (e.g.
- `RegistryUpdateApiSpec` — `PATCH /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}`: UpdateApiSpec can be used to modify a specified spec.
- `RegistryDeleteApiSpecRevision` — `DELETE /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}:deleteRevision`: DeleteApiSpecRevision deletes a revision of a spec.

## Verify

Run `bun test` inside `packages/apisguru-apis-apigee.local-registry-0.0.1-openapi/`.
