---
name: apisguru-apis-googleapis-com-bigqueryconnection-v1beta1-openapi
description: Call the BigQuery Connection API API (version v1beta1, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-bigqueryconnection-v1beta1-openapi. Use when a task mentions BigQuery Connection API or operations such as bigqueryconnection.projects.locations.connections.get, bigqueryconnection.projects.locations.connections.delete, bigqueryconnection.projects.locations.connections.updateCredential.
---

# BigQuery Connection API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BigQuery Connection API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-bigqueryconnection-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-bigqueryconnection-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://bigqueryconnection.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (8)

- `bigqueryconnection.projects.locations.connections.get` — `GET /v1beta1/{name}`: Returns specified connection.
- `bigqueryconnection.projects.locations.connections.delete` — `DELETE /v1beta1/{name}`: Deletes connection and associated credential.
- `bigqueryconnection.projects.locations.connections.updateCredential` — `PATCH /v1beta1/{name}`: Sets the credential for the specified connection.
- `bigqueryconnection.projects.locations.connections.list` — `GET /v1beta1/{parent}/connections`: Returns a list of connections in the given project.
- `bigqueryconnection.projects.locations.connections.create` — `POST /v1beta1/{parent}/connections`: Creates a new connection.
- `bigqueryconnection.projects.locations.connections.getIamPolicy` — `POST /v1beta1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `bigqueryconnection.projects.locations.connections.setIamPolicy` — `POST /v1beta1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `bigqueryconnection.projects.locations.connections.testIamPermissions` — `POST /v1beta1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-bigqueryconnection-v1beta1-openapi/`.
