---
name: apisguru-apis-amazonaws-com-dataexchange-2017-07-25-openapi
description: Call the AWS Data Exchange API (version 2017-07-25, 29 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-dataexchange-2017-07-25-openapi. Use when a task mentions AWS Data Exchange or operations such as GetJob, CancelJob, StartJob.
---

# AWS Data Exchange

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Data Exchange API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-dataexchange-2017-07-25-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-dataexchange-2017-07-25-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://dataexchange.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 29 shown)

- `GetJob` — `GET /v1/jobs/{JobId}`: This operation returns information about a job.
- `CancelJob` — `DELETE /v1/jobs/{JobId}`: This operation cancels a job.
- `StartJob` — `PATCH /v1/jobs/{JobId}`: This operation starts a job.
- `ListDataSets` — `GET /v1/data-sets`: This operation lists your data sets.
- `CreateDataSet` — `POST /v1/data-sets`: This operation creates a data set.
- `ListEventActions` — `GET /v1/event-actions`: This operation lists your event actions.
- `CreateEventAction` — `POST /v1/event-actions`: This operation creates an event action.
- `ListJobs` — `GET /v1/jobs`: This operation lists your jobs sorted by CreatedAt in descending order.
- `CreateJob` — `POST /v1/jobs`: This operation creates a job.
- `ListDataSetRevisions` — `GET /v1/data-sets/{DataSetId}/revisions`: This operation lists a data set's revisions sorted by CreatedAt in descending order.
- `CreateRevision` — `POST /v1/data-sets/{DataSetId}/revisions`: This operation creates a revision for a data set.
- `GetAsset` — `GET /v1/data-sets/{DataSetId}/revisions/{RevisionId}/assets/{AssetId}`: This operation returns information about an asset.
- `DeleteAsset` — `DELETE /v1/data-sets/{DataSetId}/revisions/{RevisionId}/assets/{AssetId}`: This operation deletes an asset.
- `UpdateAsset` — `PATCH /v1/data-sets/{DataSetId}/revisions/{RevisionId}/assets/{AssetId}`: This operation updates an asset.
- `GetDataSet` — `GET /v1/data-sets/{DataSetId}`: This operation returns information about a data set.
- `DeleteDataSet` — `DELETE /v1/data-sets/{DataSetId}`: This operation deletes a data set.
- `UpdateDataSet` — `PATCH /v1/data-sets/{DataSetId}`: This operation updates a data set.
- `GetEventAction` — `GET /v1/event-actions/{EventActionId}`: This operation retrieves information about an event action.
- `DeleteEventAction` — `DELETE /v1/event-actions/{EventActionId}`: This operation deletes the event action.
- `UpdateEventAction` — `PATCH /v1/event-actions/{EventActionId}`: This operation updates the event action.
- `GetRevision` — `GET /v1/data-sets/{DataSetId}/revisions/{RevisionId}`: This operation returns information about a revision.
- `DeleteRevision` — `DELETE /v1/data-sets/{DataSetId}/revisions/{RevisionId}`: This operation deletes a revision.
- `UpdateRevision` — `PATCH /v1/data-sets/{DataSetId}/revisions/{RevisionId}`: This operation updates a revision.
- `ListRevisionAssets` — `GET /v1/data-sets/{DataSetId}/revisions/{RevisionId}/assets`: This operation lists a revision's assets sorted alphabetically in descending order.
- `ListTagsForResource` — `GET /tags/{ResourceArn}`: This operation lists the tags on the resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-dataexchange-2017-07-25-openapi/`.
