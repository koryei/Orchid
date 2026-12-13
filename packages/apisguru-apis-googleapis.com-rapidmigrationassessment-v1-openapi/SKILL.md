---
name: apisguru-apis-googleapis-com-rapidmigrationassessment-v1-openapi
description: Call the Rapid Migration Assessment API API (version v1, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-rapidmigrationassessment-v1-openapi. Use when a task mentions Rapid Migration Assessment API or operations such as rapidmigrationassessment.projects.locations.operations.get, rapidmigrationassessment.projects.locations.operations.delete, rapidmigrationassessment.projects.locations.collectors.patch.
---

# Rapid Migration Assessment API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Rapid Migration Assessment API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-rapidmigrationassessment-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-rapidmigrationassessment-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://rapidmigrationassessment.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (12)

- `rapidmigrationassessment.projects.locations.operations.get` — `GET /v1/{name}`: Gets the latest state of a long-running operation.
- `rapidmigrationassessment.projects.locations.operations.delete` — `DELETE /v1/{name}`: Deletes a long-running operation.
- `rapidmigrationassessment.projects.locations.collectors.patch` — `PATCH /v1/{name}`: Updates the parameters of a single Collector.
- `rapidmigrationassessment.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `rapidmigrationassessment.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `rapidmigrationassessment.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `rapidmigrationassessment.projects.locations.collectors.pause` — `POST /v1/{name}:pause`: Pauses the given collector.
- `rapidmigrationassessment.projects.locations.collectors.register` — `POST /v1/{name}:register`: Registers the given collector.
- `rapidmigrationassessment.projects.locations.collectors.resume` — `POST /v1/{name}:resume`: Resumes the given collector.
- `rapidmigrationassessment.projects.locations.annotations.create` — `POST /v1/{parent}/annotations`: Creates an Annotation
- `rapidmigrationassessment.projects.locations.collectors.list` — `GET /v1/{parent}/collectors`: Lists Collectors in a given project and location.
- `rapidmigrationassessment.projects.locations.collectors.create` — `POST /v1/{parent}/collectors`: Create a Collector to manage the on-prem appliance which collects information about Customer assets.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-rapidmigrationassessment-v1-openapi/`.
