---
name: apisguru-apis-googleapis-com-deploymentmanager-v2beta-openapi
description: Call the Cloud Deployment Manager V2 API API (version v2beta, 32 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-deploymentmanager-v2beta-openapi. Use when a task mentions Cloud Deployment Manager V2 API or operations such as deploymentmanager.compositeTypes.list, deploymentmanager.compositeTypes.insert, deploymentmanager.compositeTypes.get.
---

# Cloud Deployment Manager V2 API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Deployment Manager V2 API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-deploymentmanager-v2beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-deploymentmanager-v2beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://deploymentmanager.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 32 shown)

- `deploymentmanager.compositeTypes.list` — `GET /deploymentmanager/v2beta/projects/{project}/global/compositeTypes`: Lists all composite types for Deployment Manager.
- `deploymentmanager.compositeTypes.insert` — `POST /deploymentmanager/v2beta/projects/{project}/global/compositeTypes`: Creates a composite type.
- `deploymentmanager.compositeTypes.get` — `GET /deploymentmanager/v2beta/projects/{project}/global/compositeTypes/{compositeType}`: Gets information about a specific composite type.
- `deploymentmanager.compositeTypes.update` — `PUT /deploymentmanager/v2beta/projects/{project}/global/compositeTypes/{compositeType}`: Updates a composite type.
- `deploymentmanager.compositeTypes.delete` — `DELETE /deploymentmanager/v2beta/projects/{project}/global/compositeTypes/{compositeType}`: Deletes a composite type.
- `deploymentmanager.compositeTypes.patch` — `PATCH /deploymentmanager/v2beta/projects/{project}/global/compositeTypes/{compositeType}`: Patches a composite type.
- `deploymentmanager.deployments.list` — `GET /deploymentmanager/v2beta/projects/{project}/global/deployments`: Lists all deployments for a given project.
- `deploymentmanager.deployments.insert` — `POST /deploymentmanager/v2beta/projects/{project}/global/deployments`: Creates a deployment and all of the resources described by the deployment manifest.
- `deploymentmanager.deployments.get` — `GET /deploymentmanager/v2beta/projects/{project}/global/deployments/{deployment}`: Gets information about a specific deployment.
- `deploymentmanager.deployments.update` — `PUT /deploymentmanager/v2beta/projects/{project}/global/deployments/{deployment}`: Updates a deployment and all of the resources described by the deployment manifest.
- `deploymentmanager.deployments.delete` — `DELETE /deploymentmanager/v2beta/projects/{project}/global/deployments/{deployment}`: Deletes a deployment and all of the resources in the deployment.
- `deploymentmanager.deployments.patch` — `PATCH /deploymentmanager/v2beta/projects/{project}/global/deployments/{deployment}`: Patches a deployment and all of the resources described by the deployment manifest.
- `deploymentmanager.deployments.cancelPreview` — `POST /deploymentmanager/v2beta/projects/{project}/global/deployments/{deployment}/cancelPreview`: Cancels and removes the preview currently associated with the deployment.
- `deploymentmanager.manifests.list` — `GET /deploymentmanager/v2beta/projects/{project}/global/deployments/{deployment}/manifests`: Lists all manifests for a given deployment.
- `deploymentmanager.manifests.get` — `GET /deploymentmanager/v2beta/projects/{project}/global/deployments/{deployment}/manifests/{manifest}`: Gets information about a specific manifest.
- `deploymentmanager.resources.list` — `GET /deploymentmanager/v2beta/projects/{project}/global/deployments/{deployment}/resources`: Lists all resources in a given deployment.
- `deploymentmanager.resources.get` — `GET /deploymentmanager/v2beta/projects/{project}/global/deployments/{deployment}/resources/{resource}`: Gets information about a single resource.
- `deploymentmanager.deployments.stop` — `POST /deploymentmanager/v2beta/projects/{project}/global/deployments/{deployment}/stop`: Stops an ongoing operation.
- `deploymentmanager.deployments.getIamPolicy` — `GET /deploymentmanager/v2beta/projects/{project}/global/deployments/{resource}/getIamPolicy`: Gets the access control policy for a resource.
- `deploymentmanager.deployments.setIamPolicy` — `POST /deploymentmanager/v2beta/projects/{project}/global/deployments/{resource}/setIamPolicy`: Sets the access control policy on the specified resource.
- `deploymentmanager.deployments.testIamPermissions` — `POST /deploymentmanager/v2beta/projects/{project}/global/deployments/{resource}/testIamPermissions`: Returns permissions that a caller has on the specified resource.
- `deploymentmanager.operations.list` — `GET /deploymentmanager/v2beta/projects/{project}/global/operations`: Lists all operations for a project.
- `deploymentmanager.operations.get` — `GET /deploymentmanager/v2beta/projects/{project}/global/operations/{operation}`: Gets information about a specific operation.
- `deploymentmanager.typeProviders.list` — `GET /deploymentmanager/v2beta/projects/{project}/global/typeProviders`: Lists all resource type providers for Deployment Manager.
- `deploymentmanager.typeProviders.insert` — `POST /deploymentmanager/v2beta/projects/{project}/global/typeProviders`: Creates a type provider.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-deploymentmanager-v2beta-openapi/`.
