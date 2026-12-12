---
name: apisguru-apis-googleapis-com-monitoring-v1-openapi
description: Call the Cloud Monitoring API API (version v1, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-monitoring-v1-openapi. Use when a task mentions Cloud Monitoring API or operations such as monitoring.locations.global.metricsScopes.listMetricsScopesByMonitoredProject, monitoring.projects.dashboards.get, monitoring.projects.dashboards.delete.
---

# Cloud Monitoring API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Monitoring API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-monitoring-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-monitoring-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://monitoring.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (14)

- `monitoring.locations.global.metricsScopes.listMetricsScopesByMonitoredProject` — `GET /v1/locations/global/metricsScopes:listMetricsScopesByMonitoredProject`: Returns a list of every Metrics Scope that a specific MonitoredProject has been added to.
- `monitoring.projects.dashboards.get` — `GET /v1/{name}`: Fetches a specific dashboard.This method requires the monitoring.dashboards.get permission on the…
- `monitoring.projects.dashboards.delete` — `DELETE /v1/{name}`: Deletes an existing custom dashboard.This method requires the monitoring.dashboards.delete…
- `monitoring.projects.dashboards.patch` — `PATCH /v1/{name}`: Replaces an existing custom dashboard with a new definition.This method requires the…
- `monitoring.projects.location.prometheus.api.v1.label.values` — `GET /v1/{name}/location/{location}/prometheus/api/v1/label/{label}/values`: Lists possible values for a given label name.
- `monitoring.projects.location.prometheus.api.v1.labels` — `POST /v1/{name}/location/{location}/prometheus/api/v1/labels`: Lists labels for metrics.
- `monitoring.projects.location.prometheus.api.v1.metadata.list` — `GET /v1/{name}/location/{location}/prometheus/api/v1/metadata`: Lists metadata for metrics.
- `monitoring.projects.location.prometheus.api.v1.query` — `POST /v1/{name}/location/{location}/prometheus/api/v1/query`: Evaluate a PromQL query at a single point in time.
- `monitoring.projects.location.prometheus.api.v1.queryexemplars` — `POST /v1/{name}/location/{location}/prometheus/api/v1/query_exemplars`: Lists exemplars relevant to a given PromQL query,
- `monitoring.projects.location.prometheus.api.v1.queryrange` — `POST /v1/{name}/location/{location}/prometheus/api/v1/query_range`: Evaluate a PromQL query with start, end time range.
- `monitoring.projects.location.prometheus.api.v1.series` — `POST /v1/{name}/location/{location}/prometheus/api/v1/series`: Lists metadata for metrics.
- `monitoring.projects.dashboards.list` — `GET /v1/{parent}/dashboards`: Lists the existing dashboards.This method requires the monitoring.dashboards.list permission on…
- `monitoring.projects.dashboards.create` — `POST /v1/{parent}/dashboards`: Creates a new custom dashboard.
- `monitoring.locations.global.metricsScopes.projects.create` — `POST /v1/{parent}/projects`: Adds a MonitoredProject with the given project ID to the specified Metrics Scope.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-monitoring-v1-openapi/`.
