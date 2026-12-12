---
name: apisguru-apis-googleapis-com-vpcaccess-v1beta1-openapi
description: Call the Serverless VPC Access API API (version v1beta1, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-vpcaccess-v1beta1-openapi. Use when a task mentions Serverless VPC Access API or operations such as vpcaccess.projects.locations.operations.get, vpcaccess.projects.locations.connectors.delete, vpcaccess.projects.locations.connectors.patch.
---

# Serverless VPC Access API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Serverless VPC Access API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-vpcaccess-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-vpcaccess-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vpcaccess.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (7)

- `vpcaccess.projects.locations.operations.get` — `GET /v1beta1/{name}`: Gets the latest state of a long-running operation.
- `vpcaccess.projects.locations.connectors.delete` — `DELETE /v1beta1/{name}`: Deletes a Serverless VPC Access connector.
- `vpcaccess.projects.locations.connectors.patch` — `PATCH /v1beta1/{name}`: Updates a Serverless VPC Access connector, returns an operation.
- `vpcaccess.projects.locations.list` — `GET /v1beta1/{name}/locations`: Lists information about the supported locations for this service.
- `vpcaccess.projects.locations.operations.list` — `GET /v1beta1/{name}/operations`: Lists operations that match the specified filter in the request.
- `vpcaccess.projects.locations.connectors.list` — `GET /v1beta1/{parent}/connectors`: Lists Serverless VPC Access connectors.
- `vpcaccess.projects.locations.connectors.create` — `POST /v1beta1/{parent}/connectors`: Creates a Serverless VPC Access connector, returns an operation.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-vpcaccess-v1beta1-openapi/`.
