---
name: apisguru-apis-amazonaws-com-s3control-2018-08-20-openapi
description: Call the AWS S3 Control API (version 2018-08-20, 64 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-s3control-2018-08-20-openapi. Use when a task mentions AWS S3 Control or operations such as GetAccessPoint, CreateAccessPoint, DeleteAccessPoint.
---

# AWS S3 Control

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS S3 Control API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-s3control-2018-08-20-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-s3control-2018-08-20-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://s3-control.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 64 shown)

- `GetAccessPoint` — `GET /v20180820/accesspoint/{name}#x-amz-account-id`: Returns configuration information about the specified access point.
- `CreateAccessPoint` — `PUT /v20180820/accesspoint/{name}#x-amz-account-id`: Creates an access point and associates it with the specified bucket.
- `DeleteAccessPoint` — `DELETE /v20180820/accesspoint/{name}#x-amz-account-id`: Deletes the specified access point.
- `GetAccessPointForObjectLambda` — `GET /v20180820/accesspointforobjectlambda/{name}#x-amz-account-id`: Returns configuration information about the specified Object Lambda Access Point The following…
- `CreateAccessPointForObjectLambda` — `PUT /v20180820/accesspointforobjectlambda/{name}#x-amz-account-id`: Creates an Object Lambda Access Point.
- `DeleteAccessPointForObjectLambda` — `DELETE /v20180820/accesspointforobjectlambda/{name}#x-amz-account-id`: Deletes the specified Object Lambda Access Point.
- `CreateBucket` — `PUT /v20180820/bucket/{name}`: This action creates an Amazon S3 on Outposts bucket.
- `ListJobs` — `GET /v20180820/jobs#x-amz-account-id`: Lists current S3 Batch Operations jobs and jobs that have ended within the last 30 days for the…
- `CreateJob` — `POST /v20180820/jobs#x-amz-account-id`: You can use S3 Batch Operations to perform large-scale batch actions on Amazon S3 objects.
- `CreateMultiRegionAccessPoint` — `POST /v20180820/async-requests/mrap/create#x-amz-account-id`: Creates a Multi-Region Access Point and associates it with the specified buckets.
- `GetAccessPointPolicy` — `GET /v20180820/accesspoint/{name}/policy#x-amz-account-id`: Returns the access point policy associated with the specified access point.
- `PutAccessPointPolicy` — `PUT /v20180820/accesspoint/{name}/policy#x-amz-account-id`: Associates an access policy with the specified access point.
- `DeleteAccessPointPolicy` — `DELETE /v20180820/accesspoint/{name}/policy#x-amz-account-id`: Deletes the access point policy for the specified access point.
- `GetAccessPointPolicyForObjectLambda` — `GET /v20180820/accesspointforobjectlambda/{name}/policy#x-amz-account-id`: Returns the resource policy for an Object Lambda Access Point.
- `PutAccessPointPolicyForObjectLambda` — `PUT /v20180820/accesspointforobjectlambda/{name}/policy#x-amz-account-id`: Creates or replaces resource policy for an Object Lambda Access Point.
- `DeleteAccessPointPolicyForObjectLambda` — `DELETE /v20180820/accesspointforobjectlambda/{name}/policy#x-amz-account-id`: Removes the resource policy for an Object Lambda Access Point.
- `GetBucket` — `GET /v20180820/bucket/{name}#x-amz-account-id`: Gets an Amazon S3 on Outposts bucket.
- `DeleteBucket` — `DELETE /v20180820/bucket/{name}#x-amz-account-id`: This action deletes an Amazon S3 on Outposts bucket.
- `GetBucketLifecycleConfiguration` — `GET /v20180820/bucket/{name}/lifecycleconfiguration#x-amz-account-id`: This action gets an Amazon S3 on Outposts bucket's lifecycle configuration.
- `PutBucketLifecycleConfiguration` — `PUT /v20180820/bucket/{name}/lifecycleconfiguration#x-amz-account-id`: This action puts a lifecycle configuration to an Amazon S3 on Outposts bucket.
- `DeleteBucketLifecycleConfiguration` — `DELETE /v20180820/bucket/{name}/lifecycleconfiguration#x-amz-account-id`: This action deletes an Amazon S3 on Outposts bucket's lifecycle configuration.
- `GetBucketPolicy` — `GET /v20180820/bucket/{name}/policy#x-amz-account-id`: This action gets a bucket policy for an Amazon S3 on Outposts bucket.
- `PutBucketPolicy` — `PUT /v20180820/bucket/{name}/policy#x-amz-account-id`: This action puts a bucket policy to an Amazon S3 on Outposts bucket.
- `DeleteBucketPolicy` — `DELETE /v20180820/bucket/{name}/policy#x-amz-account-id`: This action deletes an Amazon S3 on Outposts bucket policy.
- `GetBucketReplication` — `GET /v20180820/bucket/{name}/replication#x-amz-account-id`: This operation gets an Amazon S3 on Outposts bucket's replication configuration.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-s3control-2018-08-20-openapi/`.
