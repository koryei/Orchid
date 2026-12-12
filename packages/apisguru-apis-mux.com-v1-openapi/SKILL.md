---
name: apisguru-apis-mux-com-v1-openapi
description: Call the Mux API API (version v1, 91 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mux.com-v1-openapi. Use when a task mentions Mux API or operations such as list-dimensions, list-dimension-values, list-errors.
---

# Mux API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Mux API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mux.com-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mux.com-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.mux.com`.
4. Authentication: HTTP Basic (`accessToken`).

## Operations (25 of 91 shown)

- `list-dimensions` — `GET /data/v1/dimensions`: List Dimensions
- `list-dimension-values` — `GET /data/v1/dimensions/{DIMENSION_ID}`: Lists the values for a specific dimension
- `list-errors` — `GET /data/v1/errors`: List Errors
- `list-exports` — `GET /data/v1/exports`: List property video view export links
- `list-exports-views` — `GET /data/v1/exports/views`: List available property view exports
- `list-filters` — `GET /data/v1/filters`: List Filters
- `list-filter-values` — `GET /data/v1/filters/{FILTER_ID}`: Lists values for a specific filter
- `list-incidents` — `GET /data/v1/incidents`: List Incidents
- `get-incident` — `GET /data/v1/incidents/{INCIDENT_ID}`: Get an Incident
- `list-related-incidents` — `GET /data/v1/incidents/{INCIDENT_ID}/related`: List Related Incidents
- `list-all-metric-values` — `GET /data/v1/metrics/comparison`: List all metric values
- `list-breakdown-values` — `GET /data/v1/metrics/{METRIC_ID}/breakdown`: List breakdown values
- `list-insights` — `GET /data/v1/metrics/{METRIC_ID}/insights`: List Insights
- `get-overall-values` — `GET /data/v1/metrics/{METRIC_ID}/overall`: Get Overall values
- `get-metric-timeseries-data` — `GET /data/v1/metrics/{METRIC_ID}/timeseries`: Get metric timeseries data
- `list-monitoring-dimensions` — `GET /data/v1/monitoring/dimensions`: List Monitoring Dimensions
- `list-monitoring-metrics` — `GET /data/v1/monitoring/metrics`: List Monitoring Metrics
- `get-monitoring-histogram-timeseries` — `GET /data/v1/monitoring/metrics/{MONITORING_HISTOGRAM_METRIC_ID}/histogram-timeseries`: Get Monitoring Histogram Timeseries
- `get-monitoring-breakdown` — `GET /data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/breakdown`: Get Monitoring Breakdown
- `get-monitoring-breakdown-timeseries` — `GET /data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/breakdown-timeseries`: Get Monitoring Breakdown Timeseries
- `get-monitoring-timeseries` — `GET /data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/timeseries`: Get Monitoring Timeseries
- `list-realtime-dimensions` — `GET /data/v1/realtime/dimensions`: List Real-Time Dimensions
- `list-realtime-metrics` — `GET /data/v1/realtime/metrics`: List Real-Time Metrics
- `get-realtime-histogram-timeseries` — `GET /data/v1/realtime/metrics/{REALTIME_HISTOGRAM_METRIC_ID}/histogram-timeseries`: Get Real-Time Histogram Timeseries
- `get-realtime-breakdown` — `GET /data/v1/realtime/metrics/{REALTIME_METRIC_ID}/breakdown`: Get Real-Time Breakdown

## Verify

Run `bun test` inside `packages/apisguru-apis-mux.com-v1-openapi/`.
