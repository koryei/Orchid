---
name: apisguru-apis-vercel-com-0-0-1-openapi
description: Call the Vercel API API (version 0.0.1, 113 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vercel.com-0.0.1-openapi. Use when a task mentions Vercel API or operations such as emailLogin, verifyToken, getAllChecks.
---

# Vercel API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Vercel API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vercel.com-0.0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vercel.com-0.0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.vercel.com`.
4. Authentication: HTTP Bearer (`bearerToken`), OAuth 2.0 (`oauth2`).

## Operations (25 of 113 shown)

- `emailLogin` — `POST /registration`: Login with email
- `verifyToken` — `GET /registration/verify`: Verify a login request to get an authentication token
- `getAllChecks` — `GET /v1/deployments/{deploymentId}/checks`: Retrieve a list of all checks
- `createCheck` — `POST /v1/deployments/{deploymentId}/checks`: Creates a new Check
- `getCheck` — `GET /v1/deployments/{deploymentId}/checks/{checkId}`: Get a single check
- `updateCheck` — `PATCH /v1/deployments/{deploymentId}/checks/{checkId}`: Update a check
- `rerequestCheck` — `POST /v1/deployments/{deploymentId}/checks/{checkId}/rerequest`: Rerequest a check
- `updateRecord` — `PATCH /v1/domains/records/{recordId}`: Update an existing DNS record
- `getEdgeConfigs` — `GET /v1/edge-config`: Get Edge Configs
- `createEdgeConfig` — `POST /v1/edge-config`: Create an Edge Config
- `getEdgeConfig` — `GET /v1/edge-config/{edgeConfigId}`: Get an Edge Config
- `updateEdgeConfig` — `PUT /v1/edge-config/{edgeConfigId}`: Update an Edge Config
- `deleteEdgeConfig` — `DELETE /v1/edge-config/{edgeConfigId}`: Delete an Edge Config
- `getEdgeConfigItem` — `GET /v1/edge-config/{edgeConfigId}/item/{edgeConfigItemKey}`: Get an Edge Config item
- `getEdgeConfigItems` — `GET /v1/edge-config/{edgeConfigId}/items`: Get Edge Config items
- `patchtEdgeConfigItems` — `PATCH /v1/edge-config/{edgeConfigId}/items`: Update Edge Config items in batch
- `createEdgeConfigToken` — `POST /v1/edge-config/{edgeConfigId}/token`: Create an Edge Config token
- `getEdgeConfigToken` — `GET /v1/edge-config/{edgeConfigId}/token/{token}`: Get Edge Config token meta data
- `getEdgeConfigTokens` — `GET /v1/edge-config/{edgeConfigId}/tokens`: Get all tokens of an Edge Config
- `deleteEdgeConfigTokens` — `DELETE /v1/edge-config/{edgeConfigId}/tokens`: Delete one or more Edge Config tokens
- `getConfiguration` — `GET /v1/integrations/configuration/{id}`: Retrieve an integration configuration
- `deleteConfiguration` — `DELETE /v1/integrations/configuration/{id}`: Delete an integration configuration
- `getConfigurations` — `GET /v1/integrations/configurations`: Get configurations for the authenticated user or team
- `gitNamespaces` — `GET /v1/integrations/git-namespaces`: List git namespaces by provider
- `deleteIntegrationLogDrain` — `DELETE /v1/integrations/log-drains/{id}`: Deletes the Integration log drain with the provided id

## Verify

Run `bun test` inside `packages/apisguru-apis-vercel.com-0.0.1-openapi/`.
