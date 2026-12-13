---
name: apisguru-apis-apideck-com-connector-10-0-0-openapi
description: Call the Connector API API (version 10.0.0, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apideck.com-connector-10.0.0-openapi. Use when a task mentions Connector API or operations such as apisAll, apisOne, apiResourcesOne.
---

# Connector API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Connector API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apideck.com-connector-10.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apideck.com-connector-10.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://unify.apideck.com`.
4. Authentication: API key (`apiKey`).

## Operations (10)

- `apisAll` — `GET /connector/apis`: List APIs
- `apisOne` — `GET /connector/apis/{id}`: Get API
- `apiResourcesOne` — `GET /connector/apis/{id}/resources/{resource_id}`: Get API Resource
- `apiResourceCoverageOne` — `GET /connector/apis/{id}/resources/{resource_id}/coverage`: Get API Resource Coverage
- `connectorsAll` — `GET /connector/connectors`: List Connectors
- `connectorsOne` — `GET /connector/connectors/{id}`: Get Connector
- `connectorDocsOne` — `GET /connector/connectors/{id}/docs/{doc_id}`: Get Connector Doc content
- `connectorResourcesOne` — `GET /connector/connectors/{id}/resources/{resource_id}`: Get Connector Resource
- `connectorResourcesExample` — `GET /connector/connectors/{id}/resources/{resource_id}/unified_api/{api_id}/example`: Get Connector Resource Example
- `connectorResourcesSchema` — `GET /connector/connectors/{id}/resources/{resource_id}/unified_api/{api_id}/schema`: Get Connector Resource Schema

## Verify

Run `bun test` inside `packages/apisguru-apis-apideck.com-connector-10.0.0-openapi/`.
