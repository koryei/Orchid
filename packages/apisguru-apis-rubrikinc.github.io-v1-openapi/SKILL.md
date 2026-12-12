---
name: apisguru-apis-rubrikinc-github-io-v1-openapi
description: Call the Rubrik REST API API (version v1, 454 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-rubrikinc.github.io-v1-openapi. Use when a task mentions Rubrik REST API or operations such as getAwsAccountId, disableArchivalLocation, enableArchivalLocation.
---

# Rubrik REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Rubrik REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-rubrikinc.github.io-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-rubrikinc.github.io-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/api/v1`.
4. Authentication: HTTP Basic (`BasicAuth`), API key (`Bearer`).

## Operations (25 of 454 shown)

- `getAwsAccountId` — `GET /archive/aws/s3/{id}/account_id`: Get the AWS account ID of an AWS S3 archival location
- `disableArchivalLocation` — `POST /archive/location/{id}/owner/disable`: Disable location for archival and modification operations
- `enableArchivalLocation` — `POST /archive/location/{id}/owner/enable`: Enable archival location for archival and modification operations
- `refreshArchivalLocationDataSources` — `POST /archive/location/{location_id}/reader/refresh/data_sources`: Refresh archive information for a list of data sources
- `deleteAuthzCache` — `DELETE /authorization/cache`: Clear cached authorization information
- `createBackupRemediationAsyncTask` — `POST /backup/retry`: Reschedule unsuccessful backup tasks
- `getBackupRemediationAsyncTaskStatus` — `GET /backup/retry/{id}`: Get status of reschedule attempt
- `verifySnapshot` — `POST /backup/verify`: Trigger a job for snapshot verification
- `getBackupVerificationAsyncRequestStatus` — `GET /backup/verify/{id}`: Get asynchronous request details for Backup Verification
- `getBlackoutWindowStatus` — `GET /blackout_window`: Get current status of global blackout window
- `toggleBlackoutWindow` — `PATCH /blackout_window`: Starts or stops the global blackout window in local Rubrik cluster
- `queryCertificates` — `GET /certificate`: Get all certificates
- `importCertificate` — `POST /certificate`: Import a certificate
- `queryAgentSecondaryCertificate` — `GET /certificate/agent`: Get all potential agent secondary cluster certificates
- `markAgentSecondaryCertificate` — `POST /certificate/agent`: Mark a certificate to be added to agents
- `unmarkAgentSecondaryCertificate` — `DELETE /certificate/agent/{id}`: Unmark a certificate that was previously marked
- `exportCertificate` — `GET /certificate/{id}`: Get a certificate summary to export
- `deleteCertificate` — `DELETE /certificate/{id}`: Delete imported certificate object
- `updateCertificate` — `PATCH /certificate/{id}`: Update a certificate entry
- `doCloudOutForecast` — `POST /cloud_utilization/cloud_out_forecast`: Forecast of the cloud utilization for CloudOut
- `monitorEvents` — `GET /cluster/me/upgrade/monitor_events`: Get event notifications
- `getPublicClusterInfo` — `GET /cluster/{id}`: Get cluster details
- `updateCluster` — `PATCH /cluster/{id}`: Change Rubrik cluster properties
- `getClusterApiVersion` — `GET /cluster/{id}/api_version`: Get cluster REST API version
- `getClusterCertificate` — `GET /cluster/{id}/certificate`: Get the cluster certificate

## Verify

Run `bun test` inside `packages/apisguru-apis-rubrikinc.github.io-v1-openapi/`.
