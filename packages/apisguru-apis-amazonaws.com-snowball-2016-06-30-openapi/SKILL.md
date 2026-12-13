---
name: apisguru-apis-amazonaws-com-snowball-2016-06-30-openapi
description: Call the Amazon Import/Export Snowball API (version 2016-06-30, 27 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-snowball-2016-06-30-openapi. Use when a task mentions Amazon Import/Export Snowball or operations such as CancelCluster, CancelJob, CreateAddress.
---

# Amazon Import/Export Snowball

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Import/Export Snowball API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-snowball-2016-06-30-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-snowball-2016-06-30-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://snowball.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 27 shown)

- `CancelCluster` — `POST /#X-Amz-Target=AWSIESnowballJobManagementService.CancelCluster`: Cancels a cluster job.
- `CancelJob` — `POST /#X-Amz-Target=AWSIESnowballJobManagementService.CancelJob`: Cancels the specified job.
- `CreateAddress` — `POST /#X-Amz-Target=AWSIESnowballJobManagementService.CreateAddress`: Creates an address for a Snow device to be shipped to.
- `CreateCluster` — `POST /#X-Amz-Target=AWSIESnowballJobManagementService.CreateCluster`: Creates an empty cluster.
- `CreateJob` — `POST /#X-Amz-Target=AWSIESnowballJobManagementService.CreateJob`: Creates a job to import or export data between Amazon S3 and your on-premises data center.
- `CreateLongTermPricing` — `POST /#X-Amz-Target=AWSIESnowballJobManagementService.CreateLongTermPricing`: Creates a job with the long-term usage option for a device.
- `CreateReturnShippingLabel` — `POST /#X-Amz-Target=AWSIESnowballJobManagementService.CreateReturnShippingLabel`: Creates a shipping label that will be used to return the Snow device to Amazon Web Services.
- `DescribeAddress` — `POST /#X-Amz-Target=AWSIESnowballJobManagementService.DescribeAddress`: Takes an AddressId and returns specific details about that address in the form of an Address object.
- `DescribeAddresses` — `POST /#X-Amz-Target=AWSIESnowballJobManagementService.DescribeAddresses`: Returns a specified number of ADDRESS objects.
- `DescribeCluster` — `POST /#X-Amz-Target=AWSIESnowballJobManagementService.DescribeCluster`: Returns information about a specific cluster including shipping information, cluster status, and…
- `DescribeJob` — `POST /#X-Amz-Target=AWSIESnowballJobManagementService.DescribeJob`: Returns information about a specific job including shipping information, job status, and other…
- `DescribeReturnShippingLabel` — `POST /#X-Amz-Target=AWSIESnowballJobManagementService.DescribeReturnShippingLabel`: Information on the shipping label of a Snow device that is being returned to Amazon Web Services.
- `GetJobManifest` — `POST /#X-Amz-Target=AWSIESnowballJobManagementService.GetJobManifest`: Returns a link to an Amazon S3 presigned URL for the manifest file associated with the specified…
- `GetJobUnlockCode` — `POST /#X-Amz-Target=AWSIESnowballJobManagementService.GetJobUnlockCode`: Returns the UnlockCode code value for the specified job.
- `GetSnowballUsage` — `POST /#X-Amz-Target=AWSIESnowballJobManagementService.GetSnowballUsage`: Returns information about the Snow Family service limit for your account, and also the number of…
- `GetSoftwareUpdates` — `POST /#X-Amz-Target=AWSIESnowballJobManagementService.GetSoftwareUpdates`: Returns an Amazon S3 presigned URL for an update file associated with a specified JobId .
- `ListClusterJobs` — `POST /#X-Amz-Target=AWSIESnowballJobManagementService.ListClusterJobs`: Returns an array of JobListEntry objects of the specified length.
- `ListClusters` — `POST /#X-Amz-Target=AWSIESnowballJobManagementService.ListClusters`: Returns an array of ClusterListEntry objects of the specified length.
- `ListCompatibleImages` — `POST /#X-Amz-Target=AWSIESnowballJobManagementService.ListCompatibleImages`: This action returns a list of the different Amazon EC2-compatible Amazon Machine Images (AMIs)…
- `ListJobs` — `POST /#X-Amz-Target=AWSIESnowballJobManagementService.ListJobs`: Returns an array of JobListEntry objects of the specified length.
- `ListLongTermPricing` — `POST /#X-Amz-Target=AWSIESnowballJobManagementService.ListLongTermPricing`: Lists all long-term pricing types.
- `ListPickupLocations` — `POST /#X-Amz-Target=AWSIESnowballJobManagementService.ListPickupLocations`: A list of locations from which the customer can choose to pickup a device.
- `ListServiceVersions` — `POST /#X-Amz-Target=AWSIESnowballJobManagementService.ListServiceVersions`: Lists all supported versions for Snow on-device services.
- `UpdateCluster` — `POST /#X-Amz-Target=AWSIESnowballJobManagementService.UpdateCluster`: While a cluster's ClusterState value is in the AwaitingQuorum state, you can update some of the…
- `UpdateJob` — `POST /#X-Amz-Target=AWSIESnowballJobManagementService.UpdateJob`: While a job's JobState value is New , you can update some of the information associated with a job.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-snowball-2016-06-30-openapi/`.
