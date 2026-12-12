---
name: apisguru-apis-googleapis-com-serviceconsumermanagement-v1b-a24ac
description: Call the Service Consumer Management API API (version v1beta1, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-serviceconsumermanagement-v1beta1-openapi. Use when a task mentions Service Consumer Management API or operations such as serviceconsumermanagement.services.consumerQuotaMetrics.limits.get, serviceconsumermanagement.services.consumerQuotaMetrics.limits.producerOverrides.delete, serviceconsumermanagement.services.consumerQuotaMetrics.limits.producerOverrides.patch.
---

# Service Consumer Management API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Service Consumer Management API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-serviceconsumermanagement-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-serviceconsumermanagement-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://serviceconsumermanagement.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (7)

- `serviceconsumermanagement.services.consumerQuotaMetrics.limits.get` — `GET /v1beta1/{name}`: Retrieves a summary of quota information for a specific quota limit.
- `serviceconsumermanagement.services.consumerQuotaMetrics.limits.producerOverrides.delete` — `DELETE /v1beta1/{name}`: Deletes a producer override.
- `serviceconsumermanagement.services.consumerQuotaMetrics.limits.producerOverrides.patch` — `PATCH /v1beta1/{name}`: Updates a producer override.
- `serviceconsumermanagement.services.consumerQuotaMetrics.list` — `GET /v1beta1/{parent}/consumerQuotaMetrics`: Retrieves a summary of all quota information about this consumer that is visible to the service…
- `serviceconsumermanagement.services.consumerQuotaMetrics.importProducerOverrides` — `POST /v1beta1/{parent}/consumerQuotaMetrics:importProducerOverrides`: Create or update multiple producer overrides atomically, all on the same consumer, but on many…
- `serviceconsumermanagement.services.consumerQuotaMetrics.limits.producerOverrides.list` — `GET /v1beta1/{parent}/producerOverrides`: Lists all producer overrides on this limit.
- `serviceconsumermanagement.services.consumerQuotaMetrics.limits.producerOverrides.create` — `POST /v1beta1/{parent}/producerOverrides`: Creates a producer override.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-serviceconsumermanagement-v1beta1-openapi/`.
