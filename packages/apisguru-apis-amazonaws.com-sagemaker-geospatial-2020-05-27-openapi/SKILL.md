---
name: apisguru-apis-amazonaws-com-sagemaker-geospatial-2020-05-2-eabcc
description: Call the Amazon SageMaker geospatial capabilities API (version 2020-05-27, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-sagemaker-geospatial-2020-05-27-openapi. Use when a task mentions Amazon SageMaker geospatial capabilities or operations such as GetEarthObservationJob, DeleteEarthObservationJob, GetVectorEnrichmentJob.
---

# Amazon SageMaker geospatial capabilities

## When to use this

Use it when you need to talk to the Amazon SageMaker geospatial capabilities
API and want a typed, dependency-free client or ready-made MCP tools instead of
writing HTTP calls by hand.

### Trigger phrases

Reach for this package when a request sounds like one of these:

- "Start an Earth Observation job on this raster data collection."
  (`StartEarthObservationJob`)
- "Is my Earth Observation job finished? What is its status?"
  (`GetEarthObservationJob`)
- "Stop that Earth Observation job." (`StopEarthObservationJob`)
- "Search this data collection for images from last June with low cloud
  cover." (`SearchRasterDataCollection`)
- "Which raster data collections can I query?" (`ListRasterDataCollections`,
  `GetRasterDataCollection`)
- "List my Earth Observation jobs." / "List my Vector Enrichment jobs."
  (`ListEarthObservationJobs`, `ListVectorEnrichmentJobs`)
- "Run reverse geocoding or map matching on this CSV in S3."
  (`StartVectorEnrichmentJob`)
- "Export the job results to an S3 bucket." (`ExportEarthObservationJob`,
  `ExportVectorEnrichmentJob`)
- "Give me a map tile for this job." (`GetTile`)
- "Tag this resource." / "Show its tags." / "Remove those tags."
  (`TagResource`, `ListTagsForResource`, `UntagResource`)
- "Delete the job when you are done." (`DeleteEarthObservationJob`,
  `DeleteVectorEnrichmentJob`)

Three words come up a lot:

- **ARN**: Amazon Resource Name, the ID string AWS gives to each resource.
- **Earth Observation job**: a job that processes satellite imagery.
- **Raster data collection**: a catalogue of satellite imagery you can query.

## How to use it

1. SDK: the client is in
   `packages/apisguru-apis-amazonaws.com-sagemaker-geospatial-2020-05-27-openapi/src/client.ts`.
   Import `createClient` or `SageMakerGeospatialClient`. `SDK_ENDPOINTS` lists
   every operation (method, path, operation id).
2. MCP: the tools are in `src/mcp.ts`. `MCP_TOOLS` has one tool per operation
   with a strict Zod input schema; `callTool(name, input, client)` validates
   and runs one.
3. Base URL: `https://sagemaker-geospatial.us-east-1.amazonaws.com` by
   default. Pass `region` or `baseUrl` to the client to change it.
4. Authentication: AWS Signature Version 4 (`Authorization` header). Send your
   own signed headers through the client's `headers` option.
5. Errors: a non-2xx response throws `SageMakerGeospatialApiError` with
   `status` and `body`. `429`, `500`, `502`, `503` and `504` are retried.

## Operations (19)

- `GetEarthObservationJob` — `GET /earth-observation-jobs/{Arn}`: Get one Earth Observation job.
- `DeleteEarthObservationJob` — `DELETE /earth-observation-jobs/{Arn}`: Delete an Earth Observation job.
- `GetVectorEnrichmentJob` — `GET /vector-enrichment-jobs/{Arn}`: Get one Vector Enrichment job.
- `DeleteVectorEnrichmentJob` — `DELETE /vector-enrichment-jobs/{Arn}`: Delete a Vector Enrichment job.
- `ExportEarthObservationJob` — `POST /export-earth-observation-job`: Export a job's results, and optionally its source images, to Amazon S3.
- `ExportVectorEnrichmentJob` — `POST /export-vector-enrichment-jobs`: Copy a Vector Enrichment job's results to Amazon S3.
- `GetRasterDataCollection` — `GET /raster-data-collection/{Arn}`: Get one raster data collection.
- `GetTile` — `GET /tile/{z}/{x}/{y}#Arn&ImageAssets&Target`: Get a web mercator tile of an Earth Observation job.
- `ListEarthObservationJobs` — `POST /list-earth-observation-jobs`: List the Earth Observation jobs of the calling account.
- `ListRasterDataCollections` — `GET /raster-data-collections`: List raster data collections.
- `ListTagsForResource` — `GET /tags/{ResourceArn}`: List the tags on a resource.
- `TagResource` — `PUT /tags/{ResourceArn}`: Add tags to a resource.
- `ListVectorEnrichmentJobs` — `POST /list-vector-enrichment-jobs`: List Vector Enrichment jobs.
- `SearchRasterDataCollection` — `POST /search-raster-data-collection`: Search a collection for matching satellite imagery.
- `StartEarthObservationJob` — `POST /earth-observation-jobs`: Start an Earth Observation job.
- `StartVectorEnrichmentJob` — `POST /vector-enrichment-jobs`: Start a Vector Enrichment job.
- `StopEarthObservationJob` — `POST /earth-observation-jobs/stop`: Stop an Earth Observation job.
- `StopVectorEnrichmentJob` — `POST /vector-enrichment-jobs/stop`: Stop a Vector Enrichment job.
- `UntagResource` — `DELETE /tags/{ResourceArn}#tagKeys`: Remove tag keys from a resource.

## Verify

Run `bun test` inside
`packages/apisguru-apis-amazonaws.com-sagemaker-geospatial-2020-05-27-openapi/`.
