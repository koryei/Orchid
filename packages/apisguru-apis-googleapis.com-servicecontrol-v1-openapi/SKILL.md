---
name: apisguru-apis-googleapis-com-servicecontrol-v1-openapi
description: Call the Service Control API API (version v1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-servicecontrol-v1-openapi. Use when a task mentions Service Control API or operations such as servicecontrol.services.allocateQuota, servicecontrol.services.check, servicecontrol.services.report.
---

# Service Control API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Service Control API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-servicecontrol-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-servicecontrol-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://servicecontrol.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (3)

- `servicecontrol.services.allocateQuota` — `POST /v1/services/{serviceName}:allocateQuota`: Attempts to allocate quota for the specified consumer.
- `servicecontrol.services.check` — `POST /v1/services/{serviceName}:check`: Checks whether an operation on a service should be allowed to proceed based on the configuration…
- `servicecontrol.services.report` — `POST /v1/services/{serviceName}:report`: Reports operation results to Google Service Control, such as logs and metrics.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-servicecontrol-v1-openapi/`.
