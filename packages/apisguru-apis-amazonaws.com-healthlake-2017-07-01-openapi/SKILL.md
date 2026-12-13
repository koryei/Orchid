---
name: apisguru-apis-amazonaws-com-healthlake-2017-07-01-openapi
description: Call the Amazon HealthLake API (version 2017-07-01, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-healthlake-2017-07-01-openapi. Use when a task mentions Amazon HealthLake or operations such as CreateFHIRDatastore, DeleteFHIRDatastore, DescribeFHIRDatastore.
---

# Amazon HealthLake

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon HealthLake API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-healthlake-2017-07-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-healthlake-2017-07-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://healthlake.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (13)

- `CreateFHIRDatastore` — `POST /#X-Amz-Target=HealthLake.CreateFHIRDatastore`: Creates a data store that can ingest and export FHIR formatted data.
- `DeleteFHIRDatastore` — `POST /#X-Amz-Target=HealthLake.DeleteFHIRDatastore`: Deletes a data store.
- `DescribeFHIRDatastore` — `POST /#X-Amz-Target=HealthLake.DescribeFHIRDatastore`: Gets the properties associated with the FHIR data store, including the data store ID, data store…
- `DescribeFHIRExportJob` — `POST /#X-Amz-Target=HealthLake.DescribeFHIRExportJob`: Displays the properties of a FHIR export job, including the ID, ARN, name, and the status of the…
- `DescribeFHIRImportJob` — `POST /#X-Amz-Target=HealthLake.DescribeFHIRImportJob`: Displays the properties of a FHIR import job, including the ID, ARN, name, and the status of the…
- `ListFHIRDatastores` — `POST /#X-Amz-Target=HealthLake.ListFHIRDatastores`: Lists all FHIR data stores that are in the user’s account, regardless of data store status.
- `ListFHIRExportJobs` — `POST /#X-Amz-Target=HealthLake.ListFHIRExportJobs`: Lists all FHIR export jobs associated with an account and their statuses.
- `ListFHIRImportJobs` — `POST /#X-Amz-Target=HealthLake.ListFHIRImportJobs`: Lists all FHIR import jobs associated with an account and their statuses.
- `ListTagsForResource` — `POST /#X-Amz-Target=HealthLake.ListTagsForResource`: Returns a list of all existing tags associated with a data store.
- `StartFHIRExportJob` — `POST /#X-Amz-Target=HealthLake.StartFHIRExportJob`: Begins a FHIR export job.
- `StartFHIRImportJob` — `POST /#X-Amz-Target=HealthLake.StartFHIRImportJob`: Begins a FHIR Import job.
- `TagResource` — `POST /#X-Amz-Target=HealthLake.TagResource`: Adds a user specified key and value tag to a data store.
- `UntagResource` — `POST /#X-Amz-Target=HealthLake.UntagResource`: Removes tags from a data store.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-healthlake-2017-07-01-openapi/`.
