---
name: apisguru-apis-googleapis-com-apphub-v1alpha-openapi
description: Call the App Hub API API (version v1alpha, 23 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-apphub-v1alpha-openapi. Use when a task mentions App Hub API or operations such as apphub.projects.locations.serviceProjectAttachments.get, apphub.projects.locations.serviceProjectAttachments.delete, apphub.projects.locations.applications.workloads.patch.
---

# App Hub API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the App Hub API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-apphub-v1alpha-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-apphub-v1alpha-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apphub.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (23)

- `apphub.projects.locations.serviceProjectAttachments.get` — `GET /v1alpha/{name}`: Gets a service project attached to the host project.
- `apphub.projects.locations.serviceProjectAttachments.delete` — `DELETE /v1alpha/{name}`: Deletes a service project attached to the host project.
- `apphub.projects.locations.applications.workloads.patch` — `PATCH /v1alpha/{name}`: Updates a Workload in an Application.
- `apphub.projects.locations.list` — `GET /v1alpha/{name}/locations`: Lists information about the supported locations for this service.
- `apphub.projects.locations.operations.list` — `GET /v1alpha/{name}/operations`: Lists operations that match the specified filter in the request.
- `apphub.projects.locations.operations.cancel` — `POST /v1alpha/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `apphub.projects.locations.detachServiceProjectAttachment` — `POST /v1alpha/{name}:detachServiceProjectAttachment`: Detaches a service project from a host project.
- `apphub.projects.locations.lookupServiceProjectAttachment` — `GET /v1alpha/{name}:lookupServiceProjectAttachment`: Looks up a service project attachment.
- `apphub.projects.locations.applications.list` — `GET /v1alpha/{parent}/applications`: Lists Applications in a host project and location.
- `apphub.projects.locations.applications.create` — `POST /v1alpha/{parent}/applications`: Creates an Application in a host project and location.
- `apphub.projects.locations.discoveredServices.list` — `GET /v1alpha/{parent}/discoveredServices`: Lists discovered services that can be added to an application in a host project and location.
- `apphub.projects.locations.discoveredServices.findUnregistered` — `GET /v1alpha/{parent}/discoveredServices:findUnregistered`: Finds unregistered services in a host project and location.
- `apphub.projects.locations.discoveredWorkloads.list` — `GET /v1alpha/{parent}/discoveredWorkloads`: Lists discovered workloads that can be added to an application in a host project and location.
- `apphub.projects.locations.discoveredWorkloads.findUnregistered` — `GET /v1alpha/{parent}/discoveredWorkloads:findUnregistered`: Finds unregistered workloads in a host project and location.
- `apphub.projects.locations.serviceProjectAttachments.list` — `GET /v1alpha/{parent}/serviceProjectAttachments`: List service projects attached to the host project.
- `apphub.projects.locations.serviceProjectAttachments.create` — `POST /v1alpha/{parent}/serviceProjectAttachments`: Attaches a service project to the host project.
- `apphub.projects.locations.applications.services.list` — `GET /v1alpha/{parent}/services`: List Services in an Application.
- `apphub.projects.locations.applications.services.create` — `POST /v1alpha/{parent}/services`: Creates a Service in an Application.
- `apphub.projects.locations.applications.workloads.list` — `GET /v1alpha/{parent}/workloads`: Lists Workloads in an Application.
- `apphub.projects.locations.applications.workloads.create` — `POST /v1alpha/{parent}/workloads`: Creates a Workload in an Application.
- `apphub.projects.locations.applications.getIamPolicy` — `GET /v1alpha/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `apphub.projects.locations.applications.setIamPolicy` — `POST /v1alpha/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `apphub.projects.locations.applications.testIamPermissions` — `POST /v1alpha/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-apphub-v1alpha-openapi/`.
