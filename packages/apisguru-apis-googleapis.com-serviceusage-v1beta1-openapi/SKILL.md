---
name: apisguru-apis-googleapis-com-serviceusage-v1beta1-openapi
description: Call the Service Usage API API (version v1beta1, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-serviceusage-v1beta1-openapi. Use when a task mentions Service Usage API or operations such as serviceusage.operations.list, serviceusage.services.consumerQuotaMetrics.limits.get, serviceusage.services.consumerQuotaMetrics.limits.consumerOverrides.delete.
---

# Service Usage API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Service Usage API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-serviceusage-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-serviceusage-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://serviceusage.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (16)

- `serviceusage.operations.list` — `GET /v1beta1/operations`: Lists operations that match the specified filter in the request.
- `serviceusage.services.consumerQuotaMetrics.limits.get` — `GET /v1beta1/{name}`: Retrieves a summary of quota information for a specific quota limit.
- `serviceusage.services.consumerQuotaMetrics.limits.consumerOverrides.delete` — `DELETE /v1beta1/{name}`: Deletes a consumer override.
- `serviceusage.services.consumerQuotaMetrics.limits.consumerOverrides.patch` — `PATCH /v1beta1/{name}`: Updates a consumer override.
- `serviceusage.services.disable` — `POST /v1beta1/{name}:disable`: Disables a service so that it can no longer be used with a project.
- `serviceusage.services.enable` — `POST /v1beta1/{name}:enable`: Enables a service so that it can be used with a project.
- `serviceusage.services.consumerQuotaMetrics.limits.adminOverrides.list` — `GET /v1beta1/{parent}/adminOverrides`: Lists all admin overrides on this limit.
- `serviceusage.services.consumerQuotaMetrics.limits.adminOverrides.create` — `POST /v1beta1/{parent}/adminOverrides`: Creates an admin override.
- `serviceusage.services.consumerQuotaMetrics.limits.consumerOverrides.list` — `GET /v1beta1/{parent}/consumerOverrides`: Lists all consumer overrides on this limit.
- `serviceusage.services.consumerQuotaMetrics.limits.consumerOverrides.create` — `POST /v1beta1/{parent}/consumerOverrides`: Creates a consumer override.
- `serviceusage.services.consumerQuotaMetrics.list` — `GET /v1beta1/{parent}/consumerQuotaMetrics`: Retrieves a summary of all quota information visible to the service consumer, organized by service…
- `serviceusage.services.consumerQuotaMetrics.importAdminOverrides` — `POST /v1beta1/{parent}/consumerQuotaMetrics:importAdminOverrides`: Creates or updates multiple admin overrides atomically, all on the same consumer, but on many…
- `serviceusage.services.consumerQuotaMetrics.importConsumerOverrides` — `POST /v1beta1/{parent}/consumerQuotaMetrics:importConsumerOverrides`: Creates or updates multiple consumer overrides atomically, all on the same consumer, but on many…
- `serviceusage.services.list` — `GET /v1beta1/{parent}/services`: Lists all services available to the specified project, and the current state of those services…
- `serviceusage.services.batchEnable` — `POST /v1beta1/{parent}/services:batchEnable`: Enables multiple services on a project.
- `serviceusage.services.generateServiceIdentity` — `POST /v1beta1/{parent}:generateServiceIdentity`: Generates service identity for service.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-serviceusage-v1beta1-openapi/`.
