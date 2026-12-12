---
name: apisguru-apis-azure-com-timeseriesinsights-2018-11-01-prev-25dd7
description: Call the TimeSeriesInsightsClient API (version 2018-11-01-preview, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-timeseriesinsights-2018-11-01-preview-swagger. Use when a task mentions TimeSeriesInsightsClient or operations such as QueryGetAvailability, QueryGetEventSchema, TimeSeriesHierarchiesGet.
---

# TimeSeriesInsightsClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the TimeSeriesInsightsClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-timeseriesinsights-2018-11-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-timeseriesinsights-2018-11-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (13)

- `QueryGetAvailability` — `GET /availability`: Returns the time range and distribution of event count over the event timestamp ($ts).
- `QueryGetEventSchema` — `POST /eventSchema`: Returns environment event schema for a given search span.
- `TimeSeriesHierarchiesGet` — `GET /timeseries/hierarchies`: Returns time series hierarchies definitions in pages.
- `TimeSeriesHierarchiesExecuteBatch` — `POST /timeseries/hierarchies/$batch`: Executes a batch get, create, update, delete operation on multiple time series hierarchy…
- `TimeSeriesInstancesGet` — `GET /timeseries/instances`: Gets time series instances in pages.
- `TimeSeriesInstancesExecuteBatch` — `POST /timeseries/instances/$batch`: Executes a batch get, create, update, delete operation on multiple time series instances.
- `TimeSeriesInstancesSearch` — `POST /timeseries/instances/search`: Partial list of hits on search for time series instances based on instance attributes.
- `TimeSeriesInstancesSuggest` — `POST /timeseries/instances/suggest`: Suggests keywords based on time series instance attributes to be later used in Search Instances.
- `ModelSettingsGet` — `GET /timeseries/modelSettings`: Returns the model settings which includes model display name, Time Series ID properties and…
- `ModelSettingsUpdate` — `PATCH /timeseries/modelSettings`: Updates time series model settings - either the model name or default type ID.
- `QueryExecute` — `POST /timeseries/query`: Executes Time Series Query in pages of results - Get Events, Get Series or Aggregate Series.
- `TimeSeriesTypesGet` — `GET /timeseries/types`: Gets time series types in pages.
- `TimeSeriesTypesExecuteBatch` — `POST /timeseries/types/$batch`: Executes a batch get, create, update, delete operation on multiple time series types.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-timeseriesinsights-2018-11-01-preview-swagger/`.
