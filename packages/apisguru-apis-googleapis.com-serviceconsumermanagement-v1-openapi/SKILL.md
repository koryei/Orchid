---
name: apisguru-apis-googleapis-com-serviceconsumermanagement-v1-9c770
description: Call the Service Consumer Management API API (version v1, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-serviceconsumermanagement-v1-openapi. Use when a task mentions Service Consumer Management API or operations such as serviceconsumermanagement.operations.list, serviceconsumermanagement.services.tenancyUnits.delete, serviceconsumermanagement.services.tenancyUnits.applyProjectConfig.
---

# Service Consumer Management API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Service Consumer Management API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-serviceconsumermanagement-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-serviceconsumermanagement-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://serviceconsumermanagement.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (12)

- `serviceconsumermanagement.operations.list` — `GET /v1/{name}`: Lists operations that match the specified filter in the request.
- `serviceconsumermanagement.services.tenancyUnits.delete` — `DELETE /v1/{name}`: Delete a tenancy unit.
- `serviceconsumermanagement.services.tenancyUnits.applyProjectConfig` — `POST /v1/{name}:applyProjectConfig`: Apply a configuration to an existing tenant project.
- `serviceconsumermanagement.services.tenancyUnits.attachProject` — `POST /v1/{name}:attachProject`: Attach an existing project to the tenancy unit as a new tenant resource.
- `serviceconsumermanagement.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `serviceconsumermanagement.services.tenancyUnits.deleteProject` — `POST /v1/{name}:deleteProject`: Deletes the specified project resource identified by a tenant resource tag.
- `serviceconsumermanagement.services.tenancyUnits.removeProject` — `POST /v1/{name}:removeProject`: Removes the specified project resource identified by a tenant resource tag.
- `serviceconsumermanagement.services.tenancyUnits.undeleteProject` — `POST /v1/{name}:undeleteProject`: Attempts to undelete a previously deleted tenant project.
- `serviceconsumermanagement.services.tenancyUnits.list` — `GET /v1/{parent}/tenancyUnits`: Find the tenancy unit for a managed service and service consumer.
- `serviceconsumermanagement.services.tenancyUnits.create` — `POST /v1/{parent}/tenancyUnits`: Creates a tenancy unit with no tenant resources.
- `serviceconsumermanagement.services.tenancyUnits.addProject` — `POST /v1/{parent}:addProject`: Add a new tenant project to the tenancy unit.
- `serviceconsumermanagement.services.search` — `GET /v1/{parent}:search`: Search tenancy units for a managed service.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-serviceconsumermanagement-v1-openapi/`.
