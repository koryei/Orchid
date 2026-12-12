---
name: apisguru-apis-googleapis-com-logging-v2-openapi
description: Call the Cloud Logging API API (version v2, 42 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-logging-v2-openapi. Use when a task mentions Cloud Logging API or operations such as logging.entries.copy, logging.entries.list, logging.entries.tail.
---

# Cloud Logging API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Logging API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-logging-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-logging-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://logging.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 42 shown)

- `logging.entries.copy` — `POST /v2/entries:copy`: Copies a set of log entries from a log bucket to a Cloud Storage bucket.
- `logging.entries.list` — `POST /v2/entries:list`: Lists log entries.
- `logging.entries.tail` — `POST /v2/entries:tail`: Streaming read of log entries as they are received.
- `logging.entries.write` — `POST /v2/entries:write`: Writes log entries to Logging.
- `logging.monitoredResourceDescriptors.list` — `GET /v2/monitoredResourceDescriptors`: Lists the descriptors for monitored resource types used by Logging.
- `logging.projects.logs.delete` — `DELETE /v2/{logName}`: Deletes all the log entries in a log for the Default Log Bucket.
- `logging.projects.metrics.get` — `GET /v2/{metricName}`: Gets a logs-based metric.
- `logging.projects.metrics.update` — `PUT /v2/{metricName}`: Creates or updates a logs-based metric.
- `logging.projects.metrics.delete` — `DELETE /v2/{metricName}`: Deletes a logs-based metric.
- `logging.projects.locations.operations.get` — `GET /v2/{name}`: Gets the latest state of a long-running operation.
- `logging.projects.locations.savedQueries.delete` — `DELETE /v2/{name}`: Deletes an existing SavedQuery that was created by the user making the request.
- `logging.projects.locations.buckets.views.patch` — `PATCH /v2/{name}`: Updates a view on a log bucket.
- `logging.getCmekSettings` — `GET /v2/{name}/cmekSettings`: Gets the Logging CMEK settings for the given resource.Note: CMEK for the Log Router can be…
- `logging.updateCmekSettings` — `PATCH /v2/{name}/cmekSettings`: Updates the Log Router CMEK settings for the given resource.Note: CMEK for the Log Router can…
- `logging.projects.locations.list` — `GET /v2/{name}/locations`: Lists information about the supported locations for this service.
- `logging.projects.locations.operations.list` — `GET /v2/{name}/operations`: Lists operations that match the specified filter in the request.
- `logging.getSettings` — `GET /v2/{name}/settings`: Gets the settings for the given resource.Note: Settings can be retrieved for Google Cloud…
- `logging.updateSettings` — `PATCH /v2/{name}/settings`: Updates the settings for the given resource.
- `logging.projects.locations.operations.cancel` — `POST /v2/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `logging.projects.locations.buckets.undelete` — `POST /v2/{name}:undelete`: Undeletes a log bucket.
- `logging.projects.locations.buckets.updateAsync` — `POST /v2/{name}:updateAsync`: Updates a log bucket asynchronously.If the bucket has a lifecyclestate of DELETEREQUESTED, then…
- `logging.projects.locations.buckets.list` — `GET /v2/{parent}/buckets`: Lists log buckets.
- `logging.projects.locations.buckets.create` — `POST /v2/{parent}/buckets`: Creates a log bucket that can be used to store log entries.
- `logging.projects.locations.buckets.createAsync` — `POST /v2/{parent}/buckets:createAsync`: Creates a log bucket asynchronously that can be used to store log entries.After a bucket has been…
- `logging.projects.exclusions.list` — `GET /v2/{parent}/exclusions`: Lists all the exclusions on the Default sink in a parent resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-logging-v2-openapi/`.
