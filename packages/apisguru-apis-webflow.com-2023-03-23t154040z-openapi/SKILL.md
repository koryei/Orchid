---
name: apisguru-apis-webflow-com-2023-03-23t154040z-openapi
description: Call the Lucidtech API API (version 2023-03-23T15:40:40Z, 119 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-webflow.com-2023-03-23t154040z-openapi. Use when a task mentions Lucidtech API or operations such as GET /appClients, POST /appClients, OPTIONS /appClients.
---

# Lucidtech API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Lucidtech API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-webflow.com-2023-03-23t154040z-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-webflow.com-2023-03-23t154040z-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.lucidtech.ai/{basePath}`.
4. Authentication: OAuth 2.0 (`OAuth2`).

## Operations (25 of 119 shown)

- `GET /appClients`
- `POST /appClients`
- `OPTIONS /appClients`
- `DELETE /appClients/{appClientId}`
- `PATCH /appClients/{appClientId}`
- `OPTIONS /appClients/{appClientId}`
- `GET /assets`
- `POST /assets`
- `OPTIONS /assets`
- `GET /assets/{assetId}`
- `DELETE /assets/{assetId}`
- `PATCH /assets/{assetId}`
- `OPTIONS /assets/{assetId}`
- `GET /datasets`
- `POST /datasets`
- `OPTIONS /datasets`
- `GET /datasets/{datasetId}`
- `DELETE /datasets/{datasetId}`
- `PATCH /datasets/{datasetId}`
- `OPTIONS /datasets/{datasetId}`
- `GET /deploymentEnvironments`
- `OPTIONS /deploymentEnvironments`
- `GET /deploymentEnvironments/{deploymentEnvironmentId}`
- `OPTIONS /deploymentEnvironments/{deploymentEnvironmentId}`
- `GET /documents`

## Verify

Run `bun test` inside `packages/apisguru-apis-webflow.com-2023-03-23t154040z-openapi/`.
