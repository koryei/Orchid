---
name: apisguru-apis-amazonaws-com-sagemaker-geospatial-2020-05-2-eabcc
description: Call the Amazon SageMaker geospatial capabilities API (version 2020-05-27, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-sagemaker-geospatial-2020-05-27-openapi. Use when a task mentions Amazon SageMaker geospatial capabilities or operations such as GetEarthObservationJob, DeleteEarthObservationJob, GetVectorEnrichmentJob.
---

# Amazon SageMaker geospatial capabilities

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon SageMaker geospatial capabilities API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-sagemaker-geospatial-2020-05-27-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-sagemaker-geospatial-2020-05-27-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://sagemaker-geospatial.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (19)

- `GetEarthObservationJob` — `GET /earth-observation-jobs/{Arn}`: Get the details for a previously initiated Earth Observation job.
- `DeleteEarthObservationJob` — `DELETE /earth-observation-jobs/{Arn}`: Use this operation to delete an Earth Observation job.
- `GetVectorEnrichmentJob` — `GET /vector-enrichment-jobs/{Arn}`: Retrieves details of a Vector Enrichment Job for a given job Amazon Resource Name (ARN).
- `DeleteVectorEnrichmentJob` — `DELETE /vector-enrichment-jobs/{Arn}`: Use this operation to delete a Vector Enrichment job.
- `ExportEarthObservationJob` — `POST /export-earth-observation-job`: Use this operation to export results of an Earth Observation job and optionally source images used…
- `ExportVectorEnrichmentJob` — `POST /export-vector-enrichment-jobs`: Use this operation to copy results of a Vector Enrichment job to an Amazon S3 location.
- `GetRasterDataCollection` — `GET /raster-data-collection/{Arn}`: Use this operation to get details of a specific raster data collection.
- `GetTile` — `GET /tile/{z}/{x}/{y}#Arn&ImageAssets&Target`: Gets a web mercator tile for the given Earth Observation job.
- `ListEarthObservationJobs` — `POST /list-earth-observation-jobs`: Use this operation to get a list of the Earth Observation jobs associated with the calling Amazon…
- `ListRasterDataCollections` — `GET /raster-data-collections`: Use this operation to get raster data collections.
- `ListTagsForResource` — `GET /tags/{ResourceArn}`: Lists the tags attached to the resource.
- `TagResource` — `PUT /tags/{ResourceArn}`: The resource you want to tag.
- `ListVectorEnrichmentJobs` — `POST /list-vector-enrichment-jobs`: Retrieves a list of vector enrichment jobs.
- `SearchRasterDataCollection` — `POST /search-raster-data-collection`: Allows you run image query on a specific raster data collection to get a list of the satellite…
- `StartEarthObservationJob` — `POST /earth-observation-jobs`: Use this operation to create an Earth observation job.
- `StartVectorEnrichmentJob` — `POST /vector-enrichment-jobs`: Creates a Vector Enrichment job for the supplied job type.
- `StopEarthObservationJob` — `POST /earth-observation-jobs/stop`: Use this operation to stop an existing earth observation job.
- `StopVectorEnrichmentJob` — `POST /vector-enrichment-jobs/stop`: Stops the Vector Enrichment job for a given job ARN.
- `UntagResource` — `DELETE /tags/{ResourceArn}#tagKeys`: The resource you want to untag.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-sagemaker-geospatial-2020-05-27-openapi/`.
