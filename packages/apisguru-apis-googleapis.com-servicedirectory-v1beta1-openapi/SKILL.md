---
name: apisguru-apis-googleapis-com-servicedirectory-v1beta1-openapi
description: Call the Service Directory API API (version v1beta1, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-servicedirectory-v1beta1-openapi. Use when a task mentions Service Directory API or operations such as servicedirectory.projects.locations.namespaces.services.endpoints.get, servicedirectory.projects.locations.namespaces.services.endpoints.delete, servicedirectory.projects.locations.namespaces.services.endpoints.patch.
---

# Service Directory API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Service Directory API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-servicedirectory-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-servicedirectory-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://servicedirectory.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (14)

- `servicedirectory.projects.locations.namespaces.services.endpoints.get` — `GET /v1beta1/{name}`: Gets an endpoint.
- `servicedirectory.projects.locations.namespaces.services.endpoints.delete` — `DELETE /v1beta1/{name}`: Deletes an endpoint.
- `servicedirectory.projects.locations.namespaces.services.endpoints.patch` — `PATCH /v1beta1/{name}`: Updates an endpoint.
- `servicedirectory.projects.locations.list` — `GET /v1beta1/{name}/locations`: Lists information about the supported locations for this service.
- `servicedirectory.projects.locations.namespaces.services.resolve` — `POST /v1beta1/{name}:resolve`: Returns a service and its associated endpoints.
- `servicedirectory.projects.locations.namespaces.services.endpoints.list` — `GET /v1beta1/{parent}/endpoints`: Lists all endpoints.
- `servicedirectory.projects.locations.namespaces.services.endpoints.create` — `POST /v1beta1/{parent}/endpoints`: Creates an endpoint, and returns the new endpoint.
- `servicedirectory.projects.locations.namespaces.list` — `GET /v1beta1/{parent}/namespaces`: Lists all namespaces.
- `servicedirectory.projects.locations.namespaces.create` — `POST /v1beta1/{parent}/namespaces`: Creates a namespace, and returns the new namespace.
- `servicedirectory.projects.locations.namespaces.services.list` — `GET /v1beta1/{parent}/services`: Lists all services belonging to a namespace.
- `servicedirectory.projects.locations.namespaces.services.create` — `POST /v1beta1/{parent}/services`: Creates a service, and returns the new service.
- `servicedirectory.projects.locations.namespaces.workloads.getIamPolicy` — `POST /v1beta1/{resource}:getIamPolicy`: Gets the IAM Policy for a resource
- `servicedirectory.projects.locations.namespaces.workloads.setIamPolicy` — `POST /v1beta1/{resource}:setIamPolicy`: Sets the IAM Policy for a resource
- `servicedirectory.projects.locations.namespaces.workloads.testIamPermissions` — `POST /v1beta1/{resource}:testIamPermissions`: Tests IAM permissions for a resource (namespace, service or service workload only).

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-servicedirectory-v1beta1-openapi/`.
