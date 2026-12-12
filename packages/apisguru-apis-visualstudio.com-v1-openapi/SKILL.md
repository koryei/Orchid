---
name: apisguru-apis-visualstudio-com-v1-openapi
description: Call the VSOnline API (version v1, 142 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-visualstudio.com-v1-openapi. Use when a task mentions VSOnline or operations such as POST /api/v1/AgentTelemetry, POST /api/v1/AgentTelemetry/standalone, GET /api/v1/Agents/{family}.
---

# VSOnline

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the VSOnline API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-visualstudio.com-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-visualstudio.com-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://online.visualstudio.com`.
4. Authentication: HTTP Bearer (`Bearer`).

## Operations (25 of 142 shown)

- `POST /api/v1/AgentTelemetry`
- `POST /api/v1/AgentTelemetry/standalone`
- `GET /api/v1/Agents/{family}`
- `GET /api/v1/Environments`
- `POST /api/v1/Environments`
- `GetEnvironmentRoute` — `GET /api/v1/Environments/{environmentId}`
- `DELETE /api/v1/Environments/{environmentId}`
- `PATCH /api/v1/Environments/{environmentId}`
- `UpdateEnvironmentRoute` — `POST /api/v1/Environments/{environmentId}/_callback`
- `GET /api/v1/Environments/{environmentId}/archive`
- `POST /api/v1/Environments/{environmentId}/archive`
- `POST /api/v1/Environments/{environmentId}/export`
- `PATCH /api/v1/Environments/{environmentId}/folder`
- `GET /api/v1/Environments/{environmentId}/heartbeattoken`
- `POST /api/v1/Environments/{environmentId}/notify`
- `PUT /api/v1/Environments/{environmentId}/ports/{port}`
- `DELETE /api/v1/Environments/{environmentId}/ports/{port}`
- `PATCH /api/v1/Environments/{environmentId}/restore`
- `PUT /api/v1/Environments/{environmentId}/secrets`
- `POST /api/v1/Environments/{environmentId}/shutdown`
- `POST /api/v1/Environments/{environmentId}/start`
- `GET /api/v1/Environments/{environmentId}/state`
- `GET /api/v1/Environments/{environmentId}/updates`
- `POST /api/v1/GenevaActions/Billing/resend`
- `GET /api/v1/GenevaActions/Billing/{environmentId}`

## Verify

Run `bun test` inside `packages/apisguru-apis-visualstudio.com-v1-openapi/`.
