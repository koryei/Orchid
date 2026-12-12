---
name: apisguru-apis-opendatasoft-com-2-1-0-swagger
description: Call the opendatasoft API (version 2.1.0, 36 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-opendatasoft.com-2.1.0-swagger. Use when a task mentions opendatasoft or operations such as getRoot, getPages, getPage.
---

# opendatasoft

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the opendatasoft API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-opendatasoft.com-2.1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-opendatasoft.com-2.1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://public.opendatasoft.com/api/v2`.
4. Authentication: API key (`apikey`), HTTP Basic (`basic`).

## Operations (25 of 36 shown)

- `getRoot` — `GET /`: API entry point Provides links for: catalog, your domain's list of datasets opendatasoft, all…
- `getPages` — `GET /pages`: List of all pages from this portal.
- `getPage` — `GET /pages/{slug}`: A single page's metadata from this portal
- `getSource` — `GET /{source}`: Source entry points Provides links for the source's datasets and metadata.
- `aggregateDatasets` — `GET /{source}/aggregates`: Deprecated, use /datasets instead.
- `getDatasets` — `GET /{source}/datasets`: List of available datasets, each with their endpoints, paginated.
- `getDataset` — `GET /{source}/datasets/{dataset_id}`: List of available endpoints for the specified dataset, with metadata and endpoints.
- `aggregateRecords` — `GET /{source}/datasets/{dataset_id}/aggregates`: Deprecated, use /records instead.
- `getDatasetAttachements` — `GET /{source}/datasets/{dataset_id}/attachments`: Get list of all available attachments
- `downloadDatasetAttachement` — `GET /{source}/datasets/{dataset_id}/attachments/{attachment_id}`: Download attachment
- `exportRecordsCSV` — `GET /{source}/datasets/{dataset_id}/exports/csv`: Export dataset in CSV format
- `exportRecordsGEOJSON` — `GET /{source}/datasets/{dataset_id}/exports/geojson`: Export dataset in GEOJSON format
- `exportRecordsICAL` — `GET /{source}/datasets/{dataset_id}/exports/ical`: Export dataset in ICAL format
- `exportRecordsJSON` — `GET /{source}/datasets/{dataset_id}/exports/json`: Export dataset in JSON format
- `exportRecordsOV2` — `GET /{source}/datasets/{dataset_id}/exports/ov2`: Export dataset in OV2 format
- `exportRecordsSHP` — `GET /{source}/datasets/{dataset_id}/exports/shp`: Export dataset in Esri shapefile (shp) format
- `exportRecordsXLS` — `GET /{source}/datasets/{dataset_id}/exports/xls`: Export dataset in XLS (Excel) format
- `getRecordsFacets` — `GET /{source}/datasets/{dataset_id}/facets`: Enumerate facets values for records and return a list of values for each facet.
- `sendDatasetFeedback` — `PUT /{source}/datasets/{dataset_id}/feedback`: Create new feedback entry.
- `getDatasetFile` — `GET /{source}/datasets/{dataset_id}/files/{file_id}`: Download file
- `getRecords` — `GET /{source}/datasets/{dataset_id}/records`: Search dataset's records.
- `getRecord` — `GET /{source}/datasets/{dataset_id}/records/{record_id}`: Retrieve a single record based on its ID.
- `getDatasetReuses` — `GET /{source}/datasets/{dataset_id}/reuses`: Get list of reuses
- `getDatasetReuse` — `GET /{source}/datasets/{dataset_id}/reuses/{reuse_id}`: Retrieve a single reuse based on its ID.
- `getDatasetSnapshots` — `GET /{source}/datasets/{dataset_id}/snapshots`: List of all snapshots for this dataset.

## Verify

Run `bun test` inside `packages/apisguru-apis-opendatasoft.com-2.1.0-swagger/`.
