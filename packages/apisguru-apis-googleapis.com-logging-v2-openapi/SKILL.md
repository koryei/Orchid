---
name: apisguru-apis-googleapis-com-logging-v2-openapi
description: Call the Cloud Logging API (version v2, 42 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package @factory/apisguru-apis-googleapis.com-logging-v2-openapi. Use when a task mentions Cloud Logging, writing or reading log entries, log buckets, sinks, exclusions, logs-based metrics, saved queries, CMEK settings or Log Router settings.
---

# Cloud Logging API

<!-- orchid-docs: polished -->

## When to use this

Use this package when a task needs to talk to Google Cloud Logging and you want a typed,
dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Concrete triggers, each drawn from a real operation in this API:

- "Write a log entry" or "send logs to Cloud Logging" - `writeEntries`
  (`POST /v2/entries:write`).
- "Read or search log entries", "list logs in a project" - `listEntries`
  (`POST /v2/entries:list`).
- "Stream logs live" or "follow log entries" - `tailEntries` (`POST /v2/entries:tail`).
- "Copy logs from a bucket to Cloud Storage" - `copyEntries` (`POST /v2/entries:copy`).
- "Delete a log" (all its entries in the _Default bucket) - `deleteLog` (`DELETE /v2/{logName}`).
- "Which logs exist?" - `listLogs` (`GET /v2/{parent}/logs`).
- "Create, get, update or delete a logs-based metric" - `createMetric`, `getMetric`,
  `updateMetric`, `deleteMetric` and `listMetrics`.
- "Create, list or delete a log bucket", "undelete a bucket", "update a bucket asynchronously" -
  `createBucket`, `createBucketAsync`, `listBuckets`, `undeleteBucket`, `updateBucketAsync`.
- "Create, list or update a view on a bucket" - `createView`, `listViews`, `updateView`.
- "Export logs somewhere" or "route logs to a destination" - `createSink`, `getSink`,
  `listSinks`, `patchSink`, `updateSink`, `deleteSink`.
- "Exclude noisy logs" - `listExclusions`, `createExclusion`.
- "Manage saved queries" - `listSavedQueries`, `createSavedQuery`, `deleteSavedQuery`.
  "What did I run recently?" - `listRecentQueries`.
- "Link a bucket to BigQuery" - `listLinks`, `createLink`.
- "Set the encryption key (CMEK) for the Log Router" - `getCmekSettings`, `updateCmekSettings`.
  "Change default settings such as storage location" - `getSettings`, `updateSettings`.
- "Check on a long-running operation" or "cancel an operation" - `getOperation`,
  `listOperations`, `cancelOperation`.
- "Which regions are supported?" - `listLocations`.
- "What resource types can I log?" - `listMonitoredResourceDescriptors`.

## How to use it

1. SDK: the client lives in
   `packages/apisguru-apis-googleapis.com-logging-v2-openapi/src/client.ts`. `SDK_ENDPOINTS`
   lists every operation (method, path, operation id).
2. MCP: the tools live in
   `packages/apisguru-apis-googleapis.com-logging-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one
   tool per operation with a strict Zod input schema, and `callMcpTool(name, args, client)`
   runs one by name.
3. Base URL: `https://logging.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`, `Oauth2c`). Pass a token as `token`, or supply a
   `getToken` function so a fresh token is fetched before every request.

```ts
import { LoggingClient } from "@factory/apisguru-apis-googleapis.com-logging-v2-openapi";

const client = new LoggingClient({ token: process.env.GOOGLE_ACCESS_TOKEN });
const buckets = await client.listBuckets("projects/my-project/locations/global");
```

## Operations

All 42 operations are listed with their SDK methods in the package
[`README.md`](README.md). The MCP tool names follow the same grouping, for example
`entries_write`, `entries_list`, `logs_list`, `buckets_create`, `sinks_list` and
`metrics_create`.

## Errors and retries

A failed call throws `LoggingApiError` with the HTTP `status` and the parsed response `body`.
Status 429, 500, 502, 503 and 504 are retried up to `maxRetries` times (default 2), honouring a
`Retry-After` header when present.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-logging-v2-openapi/`.
