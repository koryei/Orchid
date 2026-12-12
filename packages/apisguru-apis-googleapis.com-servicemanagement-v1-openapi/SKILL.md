---
name: apisguru-apis-googleapis-com-servicemanagement-v1-openapi
description: Call the Service Management API API (version v1, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-servicemanagement-v1-openapi. Use when a task mentions Service Management API or operations such as servicemanagement.operations.list, servicemanagement.services.list, servicemanagement.services.create.
---

# Service Management API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Service Management API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-servicemanagement-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-servicemanagement-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://servicemanagement.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (19)

- `servicemanagement.operations.list` — `GET /v1/operations`: Lists service operations that match the specified filter in the request.
- `servicemanagement.services.list` — `GET /v1/services`: Lists managed services.
- `servicemanagement.services.create` — `POST /v1/services`: Creates a new managed service.
- `servicemanagement.services.get` — `GET /v1/services/{serviceName}`: Gets a managed service.
- `servicemanagement.services.delete` — `DELETE /v1/services/{serviceName}`: Deletes a managed service.
- `servicemanagement.services.getConfig` — `GET /v1/services/{serviceName}/config`: Gets a service configuration (version) for a managed service.
- `servicemanagement.services.configs.list` — `GET /v1/services/{serviceName}/configs`: Lists the history of the service configuration for a managed service, from the newest to the oldest.
- `servicemanagement.services.configs.create` — `POST /v1/services/{serviceName}/configs`: Creates a new service configuration (version) for a managed service.
- `servicemanagement.services.configs.get` — `GET /v1/services/{serviceName}/configs/{configId}`: Gets a service configuration (version) for a managed service.
- `servicemanagement.services.configs.submit` — `POST /v1/services/{serviceName}/configs:submit`: Creates a new service configuration (version) for a managed service based on user-supplied…
- `servicemanagement.services.rollouts.list` — `GET /v1/services/{serviceName}/rollouts`: Lists the history of the service configuration rollouts for a managed service, from the newest to…
- `servicemanagement.services.rollouts.create` — `POST /v1/services/{serviceName}/rollouts`: Creates a new service configuration rollout.
- `servicemanagement.services.rollouts.get` — `GET /v1/services/{serviceName}/rollouts/{rolloutId}`: Gets a service configuration rollout.
- `servicemanagement.services.undelete` — `POST /v1/services/{serviceName}:undelete`: Revives a previously deleted managed service.
- `servicemanagement.services.generateConfigReport` — `POST /v1/services:generateConfigReport`: Generates and returns a report (errors, warnings and changes from existing configurations)…
- `servicemanagement.operations.get` — `GET /v1/{name}`: Gets the latest state of a long-running operation.
- `servicemanagement.services.consumers.getIamPolicy` — `POST /v1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `servicemanagement.services.consumers.setIamPolicy` — `POST /v1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `servicemanagement.services.consumers.testIamPermissions` — `POST /v1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-servicemanagement-v1-openapi/`.
