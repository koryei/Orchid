---
name: apisguru-apis-microcks-local-1-7-0-openapi
description: Call the Microcks API v1.7 API (version 1.7.0, 44 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-microcks.local-1.7.0-openapi. Use when a task mentions Microcks API v1.7 or operations such as uploadArtifact, exportSnapshot, GetFeaturesConfiguration.
---

# Microcks API v1.7

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Microcks API v1.7 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-microcks.local-1.7.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-microcks.local-1.7.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://microcks.local`.
4. Authentication: OAuth 2.0 (`jwt-bearer`).

## Operations (25 of 44 shown)

- `uploadArtifact` — `POST /artifact/upload`: Upload an artifact
- `exportSnapshot` — `GET /export`: Export a snapshot
- `GetFeaturesConfiguration` — `GET /features/config`: Get features configuration
- `importSnapshot` — `POST /import`: Import a snapshot
- `GetImportJobs` — `GET /jobs`: Get ImportJobs
- `CreateImportJob` — `POST /jobs`: Create ImportJob
- `GetImportJobCounter` — `GET /jobs/count`: Get the ImportJobs counter
- `GET /jobs/{id}`: Get ImportJob
- `POST /jobs/{id}`: Update ImportJob
- `DeleteImportJob` — `DELETE /jobs/{id}`: Delete ImportJob
- `ActivateImportJob` — `PUT /jobs/{id}/activate`: Activate an ImportJob
- `StartImportJob` — `PUT /jobs/{id}/start`: Start an ImportJob
- `StopImportJob` — `PUT /jobs/{id}/stop`: Stop an ImportJob
- `GetKeycloakConfig` — `GET /keycloak/config`: Get authentification configuration
- `GetConformanceMetricsAggregation` — `GET /metrics/conformance/aggregate`: Get aggregation of conformance metrics
- `GetServiceTestConformanceMetric` — `GET /metrics/conformance/service/{serviceId}`: Get conformance metrics for a Service
- `GetAggregatedInvocationsStats` — `GET /metrics/invocations/global`: Get aggregated invocation statistics for a day
- `GetLatestAggregatedInvocationsStats` — `GET /metrics/invocations/global/latest`: Get aggregated invocations statistics for latest days
- `GetTopIvnocationsStatsByDay` — `GET /metrics/invocations/top`: Get top invocation statistics for a day
- `GetInvocationStatsByService` — `GET /metrics/invocations/{serviceName}/{serviceVersion}`: Get invocation statistics for Service
- `GetLatestTestResults` — `GET /metrics/tests/latest`: Get latest tests results
- `GetResourcesByService` — `GET /resources/service/{serviceId}`: Get Resources by Service
- `GetResource` — `GET /resources/{name}`: Get Resource
- `GetSecrets` — `GET /secrets`: Get Secrets
- `CreateSecret` — `POST /secrets`: Create a new Secret

## Verify

Run `bun test` inside `packages/apisguru-apis-microcks.local-1.7.0-openapi/`.
